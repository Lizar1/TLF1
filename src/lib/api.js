import { API_BASE } from "@/lib/config"

// FastAPI puts error text in "detail". It is a string for errors the backend raises itself,
// and a list of objects with a "msg" field when the request body fails validation.
function readDetail(detail) {
  if (typeof detail === "string") return detail
  if (Array.isArray(detail)) return detail.map((item) => item?.msg).filter(Boolean).join(". ")
  return ""
}

// Sends JSON to the backend and returns the JSON answer.
// Throws an Error with a message that is safe to show to the visitor.
export async function postJson(path, body) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error("Cannot reach the server. Please try again later.")
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(readDetail(data.detail) || `Something went wrong (error ${response.status}).`)
  }
  return data
}
