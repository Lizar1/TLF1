// The logged-in username is kept in the browser's localStorage.
// Reading and writing are wrapped because storage can be blocked, for example in private windows.

const USERNAME_KEY = "username"

export function getUsername() {
  try {
    return localStorage.getItem(USERNAME_KEY)
  } catch {
    return null
  }
}

export function saveUsername(username) {
  try {
    localStorage.setItem(USERNAME_KEY, username)
  } catch {
    // Storage is blocked. The user stays logged in until the page reloads.
  }
}

export function clearUsername() {
  try {
    localStorage.removeItem(USERNAME_KEY)
  } catch {
    // Storage is blocked, so there is nothing saved to remove.
  }
}
