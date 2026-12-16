import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, "dist");
const PORT = Number(process.env.PORT || 8000);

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

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, HEAD",
  "Access-Control-Allow-Headers": "Content-Type",
};

const MAX_AUTH_BODY_BYTES = 64 * 1024;
const MAX_SIM_BODY_BYTES = 8 * 1024 * 1024;

function resolveDataDir() {
  const candidates = process.env.DATA_DIR
    ? [path.resolve(process.env.DATA_DIR)]
    : ["/app/data", path.join(os.tmpdir(), "sellingtime-data")];

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable location.
    }
  }
  return path.join(os.tmpdir(), "sellingtime-data");
}

const DATA_DIR = resolveDataDir();
const USERS_FILE = path.join(DATA_DIR, "users.json");
const WISHLIST_FILE = path.join(DATA_DIR, "wishlist.json");
const SIM_DIR = path.join(DATA_DIR, "sims");

function sendJson(res, statusCode, payload, method = "GET") {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...CORS_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(method === "HEAD" ? undefined : body);
}

function readJsonFile(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch (err) {
    if (err && err.code === "ENOENT") return fallback;
    throw err;
  }
}

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tempPath, JSON.stringify(data), "utf8");
  fs.renameSync(tempPath, filePath);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentLength = Number(req.headers["content-length"]);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      reject({ status: 413, detail: "Request body too large." });
      return;
    }

    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on("data", (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        settled = true;
        reject({ status: 413, detail: "Request body too large." });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed = raw ? JSON.parse(raw) : {};
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          reject({ status: 400, detail: "Invalid JSON request body." });
          return;
        }
        resolve(parsed);
      } catch {
        reject({ status: 400, detail: "Invalid JSON request body." });
      }
    });

    req.on("error", () => {
      if (settled) return;
      settled = true;
      reject({ status: 400, detail: "Failed to read request body." });
    });
  });
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHex) {
  if (typeof salt !== "string" || typeof expectedHex !== "string") return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function validateUsername(raw) {
  if (typeof raw !== "string") return { error: "Username is required." };
  const username = raw.trim();
  if (!username) return { error: "Username is required." };
  if (username.length > 64) return { error: "Username must be 64 characters or fewer." };
  for (let i = 0; i < username.length; i += 1) {
    const code = username.charCodeAt(i);
    if (code < 32 || code === 127) {
      return { error: "Username contains invalid characters." };
    }
  }
  return { username };
}

function simFilePath(username) {
  const digest = crypto.createHash("sha256").update(username.trim().toLowerCase()).digest("hex");
  return path.join(SIM_DIR, `${digest}.json`);
}

async function handleRegister(req, res, method) {
  if (method !== "POST") {
    sendJson(res, 405, { detail: "Method not allowed." }, method);
    return;
  }

  const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
  const { username, error } = validateUsername(body.username);
  if (error) {
    sendJson(res, 400, { detail: error }, method);
    return;
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    sendJson(res, 400, { detail: "Password is required." }, method);
    return;
  }
  if (password.length > 256) {
    sendJson(res, 400, { detail: "Password must be 256 characters or fewer." }, method);
    return;
  }

  const store = readJsonFile(USERS_FILE, { users: {} });
  if (!store.users || typeof store.users !== "object") store.users = {};
  const key = username.toLowerCase();

  if (Object.hasOwn(store.users, key)) {
    sendJson(res, 409, { detail: "Username is already taken." }, method);
    return;
  }

  const { salt, hash } = hashPassword(password);
  store.users[key] = {
    username,
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  writeJsonAtomic(USERS_FILE, store);

  sendJson(res, 201, { ok: true, username }, method);
}

async function handleLogin(req, res, method) {
  if (method !== "POST") {
    sendJson(res, 405, { detail: "Method not allowed." }, method);
    return;
  }

  const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
  const { username, error } = validateUsername(body.username);
  if (error) {
    sendJson(res, 400, { detail: error }, method);
    return;
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    sendJson(res, 400, { detail: "Password is required." }, method);
    return;
  }

  const store = readJsonFile(USERS_FILE, { users: {} });
  const key = username.toLowerCase();
  const user = store.users && Object.hasOwn(store.users, key) ? store.users[key] : null;

  if (!user || !verifyPassword(password, user.salt, user.hash)) {
    sendJson(res, 401, { detail: "Invalid username or password." }, method);
    return;
  }

  sendJson(res, 200, { ok: true, username: user.username }, method);
}

async function handleWishlist(req, res, method) {
  if (method !== "POST") {
    sendJson(res, 405, { detail: "Method not allowed." }, method);
    return;
  }

  const body = await readJsonBody(req, MAX_AUTH_BODY_BYTES);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    sendJson(res, 400, { detail: "Please enter a valid email address." }, method);
    return;
  }

  const store = readJsonFile(WISHLIST_FILE, { emails: [] });
  if (!Array.isArray(store.emails)) store.emails = [];
  const lower = email.toLowerCase();
  if (!store.emails.some((entry) => entry.email?.toLowerCase() === lower)) {
    store.emails.push({ email, createdAt: new Date().toISOString() });
    writeJsonAtomic(WISHLIST_FILE, store);
  }

  sendJson(res, 201, { ok: true }, method);
}

async function handleSim(req, res, method, pathname) {
  const rawName = pathname.slice("/api/sim/".length);
  if (!rawName || rawName.includes("/")) {
    sendJson(res, 404, { detail: "Not found." }, method);
    return;
  }

  let decodedName;
  try {
    decodedName = decodeURIComponent(rawName);
  } catch {
    sendJson(res, 400, { detail: "Invalid username." }, method);
    return;
  }

  const { username, error } = validateUsername(decodedName);
  if (error) {
    sendJson(res, 400, { detail: error }, method);
    return;
  }

  const filePath = simFilePath(username);

  if (method === "GET" || method === "HEAD") {
    const state = readJsonFile(filePath, null);
    if (!state) {
      sendJson(res, 404, { detail: "No saved game found." }, method);
      return;
    }
    sendJson(res, 200, { state }, method);
    return;
  }

  if (method === "PUT") {
    const body = await readJsonBody(req, MAX_SIM_BODY_BYTES);
    const state = body.state && typeof body.state === "object" ? body.state : body;
    writeJsonAtomic(filePath, state);
    sendJson(res, 200, { ok: true }, method);
    return;
  }

  if (method === "DELETE") {
    try {
      fs.unlinkSync(filePath);
    } catch (err) {
      if (!err || err.code !== "ENOENT") throw err;
    }
    sendJson(res, 200, { ok: true }, method);
    return;
  }

  sendJson(res, 405, { detail: "Method not allowed." }, method);
}

async function handleApi(req, res, method, pathname) {
  if (pathname === "/api/health" || pathname === "/health") {
    if (method !== "GET" && method !== "HEAD") {
      sendJson(res, 405, { detail: "Method not allowed." }, method);
      return;
    }
    sendJson(res, 200, { status: "ok" }, method);
    return;
  }

  if (pathname === "/api/register") {
    await handleRegister(req, res, method);
    return;
  }

  if (pathname === "/api/login") {
    await handleLogin(req, res, method);
    return;
  }

  if (pathname === "/api/wishlist") {
    await handleWishlist(req, res, method);
    return;
  }

  if (pathname.startsWith("/api/sim/")) {
    await handleSim(req, res, method, pathname);
    return;
  }

  sendJson(res, 404, { detail: "Not found." }, method);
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

const server = http.createServer(async (req, res) => {
  const method = req.method || "GET";
  if (method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url || "/", "http://localhost").pathname);
  } catch {
    sendJson(res, 400, { detail: "Bad request" }, method);
    return;
  }

  if (pathname === "/health" || pathname.startsWith("/api/")) {
    try {
      await handleApi(req, res, method, pathname);
    } catch (err) {
      if (err && typeof err.status === "number") {
        sendJson(res, err.status, { detail: err.detail || "Request failed." }, method);
      } else {
        sendJson(res, 500, { detail: "Internal server error." }, method);
      }
    }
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
