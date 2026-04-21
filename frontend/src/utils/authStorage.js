export const AUTH_TOKEN_KEY = "static_host_token";
export const AUTH_USER_KEY = "static_host_user";

const tokenKeys = [AUTH_TOKEN_KEY, "auth_token", "token", "jwt"];

export function getStoredToken() {
  return tokenKeys.map((key) => localStorage.getItem(key)).find(Boolean) || null;
}

export function setStoredAuth(token, user) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
}

export function clearStoredAuth() {
  tokenKeys.forEach((key) => localStorage.removeItem(key));
  localStorage.removeItem(AUTH_USER_KEY);
}

export function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_USER_KEY) || "null");
  } catch {
    return null;
  }
}
