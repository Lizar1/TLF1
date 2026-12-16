import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "dist");
const PORT = Number(process.env.PORT || 8000);
const DATA_DIR = process.env.DATA_DIR || path.join(os.tmpdir(), "sellingtime-data");
const SAVES_DIR = path.join(DATA_DIR, "saves");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const WISHLIST_FILE = path.join(DATA_DIR, "wishlist.json");

const MAX_AUTH_BODY_BYTES = 64 * 1024;
const MAX_SIM_BODY_BYTES = 5 * 1024 * 1024;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};

let diskWritable = true;
try {
  fs.mkdirSync(SAVES_DIR, { recursive: true });
} catch {
  // Fall back to in-memory storage if DATA_DIR is read-only.
  diskWritable = false;
}

const memoryUsers = new Map();
const memoryWishlist = new Set();
const memorySaves = new Map();

function readJsonFile(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath, data) {
  if (!diskWritable) return false;
  try {
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data), "utf-8");
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch {
    return false;
  }
}

function loadUsers() {
  const stored = readJsonFile(USERS_FILE, null);
  if (stored && typeof stored === "object" && !Array.isArray(stored)) {
    for (const [key, value] of Object.entries(stored)) {
      if (!memoryUsers.has(key)) memoryUsers.set(key, value);
    }
  }
  return memoryUsers;
}

function persistUsers(users) {
  writeJsonFile(USERS_FILE, Object.fromEntries(users.entries()));
}

function loadWishlist() {
  const stored = readJsonFile(WISHLIST_FILE, null);
  if (Array.isArray(stored)) {
    for (const entry of stored) {
      if (entry && typeof entry.email === "string") memoryWishlist.add(entry.email);
    }
  }
  return memoryWishlist;
}

function persistWishlist(emails) {
  writeJsonFile(
    WISHLIST_FILE,
    Array.from(emails, (email) => ({ email }))
  );
}

function saveFilePath(username) {
  const digest = crypto.createHash("sha256").update(username).digest("hex");
  return path.join(SAVES_DIR, `${digest}.json`);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof storedHash !== "string" || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function sendJson(res, statusCode, payload, method) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(method === "HEAD" ? undefined : body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on("data", (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        reject({ status: 413, detail: "Request body is too large." });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString("utf-8").trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject({ status: 400, detail: "Invalid JSON body." });
      }
    });

    req.on("error", () => {
      if (settled) return;
      settled = true;
      reject({ status: 400, detail: "Could not read request body." });
    });
  });
}

function sendFile(res, filePath, method) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const relPath = path.relative(DIST_DIR, filePath);
  const isHashedAsset = relPath.startsWith(`assets${path.sep}`);
  const cacheControl = isHashedAsset
    ? "public, max-age=31536000, immutable"
    : "no-cache";

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendJson(res, 404, { error: "Not found" }, method);
      return;
    }

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "Cache-Control": cacheControl,
    });

    if (method === "HEAD") {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) {
        sendJson(res, 500, { error: "Internal server error" }, method);
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  });
}

async function handleApi(req, res, pathname, method) {
  if (pathname === "/api/health" || pathname === "/health") {
    if (method !== "GET" && method !== "HEAD") {
      sendJson(res, 405, { detail: "Method not allowed" }, method);
      return true;
    }
    sendJson(res, 200, { status: "ok" }, method);
    return true;
  }

  if (!pathname.startsWith("/api/")) return false;

  if (pathname === "/api/register") {
    if (method !== "POST") {
      sendJson(res, 405, { detail: "Method not allowed" }, method);
      return true;
    }
    const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (username.length < 1 || username.length > 64) {
      sendJson(res, 400, { detail: "Username must be between 1 and 64 characters." }, method);
      return true;
    }
    if (password.length < 1) {
      sendJson(res, 400, { detail: "Password is required." }, method);
      return true;
    }

    const users = loadUsers();
    if (users.has(username)) {
      sendJson(res, 409, { detail: "That username is already taken." }, method);
      return true;
    }

    users.set(username, {
      username,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    });
    persistUsers(users);
    sendJson(res, 201, { username }, method);
    return true;
  }

  if (pathname === "/api/login") {
    if (method !== "POST") {
      sendJson(res, 405, { detail: "Method not allowed" }, method);
      return true;
    }
    const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    const users = loadUsers();
    const user = users.get(username);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      sendJson(res, 401, { detail: "Invalid username or password." }, method);
      return true;
    }

    sendJson(res, 200, { username: user.username }, method);
    return true;
  }

  if (pathname === "/api/wishlist") {
    if (method !== "POST") {
      sendJson(res, 405, { detail: "Method not allowed" }, method);
      return true;
    }
    const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      sendJson(res, 400, { detail: "Please enter a valid email address." }, method);
      return true;
    }

    const wishlist = loadWishlist();
    wishlist.add(email);
    persistWishlist(wishlist);
    sendJson(res, 201, { status: "ok" }, method);
    return true;
  }

  if (pathname.startsWith("/api/sim/")) {
    const username = pathname.slice("/api/sim/".length).trim();
    if (!username || username.includes("/") || username.length > 64) {
      sendJson(res, 400, { detail: "Invalid username." }, method);
      return true;
    }

    const filePath = saveFilePath(username);
    if (method === "GET") {
      const state = memorySaves.get(username) ?? readJsonFile(filePath, null);
      if (state) memorySaves.set(username, state);
      sendJson(res, 200, { state }, method);
      return true;
    }

    if (method === "PUT") {
      const body = await readJsonBody(req, MAX_SIM_BODY_BYTES);
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        sendJson(res, 400, { detail: "Invalid save state." }, method);
        return true;
      }
      memorySaves.set(username, body);
      writeJsonFile(filePath, body);
      sendJson(res, 200, { status: "ok" }, method);
      return true;
    }

    if (method === "DELETE") {
      memorySaves.delete(username);
      if (diskWritable) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // Ignore if no save file exists yet.
        }
      }
      sendJson(res, 200, { status: "ok" }, method);
      return true;
    }

    sendJson(res, 405, { detail: "Method not allowed" }, method);
    return true;
  }

  sendJson(res, 404, { error: "Not found", detail: "Not found" }, method);
  return true;
}

const server = http.createServer(async (req, res) => {
  const method = req.method || "GET";

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    sendJson(res, 400, { error: "Bad request" }, method);
    return;
  }

  try {
    if (await handleApi(req, res, pathname, method)) return;
  } catch (err) {
    const status = err?.status || 500;
    const detail = err?.detail || "Internal server error";
    sendJson(res, status, { detail }, method);
    return;
  }

  if (method !== "GET" && method !== "HEAD") {
    sendJson(res, 405, { error: "Method not allowed" }, method);
    return;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const candidatePath = path.resolve(DIST_DIR, relativePath);

  if (candidatePath !== DIST_DIR && !candidatePath.startsWith(DIST_DIR + path.sep)) {
    sendJson(res, 403, { error: "Forbidden" }, method);
    return;
  }

  fs.stat(candidatePath, (err, stats) => {
    if (!err && stats.isFile()) {
      sendFile(res, candidatePath, method);
      return;
    }

    // Fall back to index.html for client-side routes.
    sendFile(res, path.join(DIST_DIR, "index.html"), method);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
