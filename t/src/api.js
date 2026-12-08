// All calls go to the n8n Webhooks from the workflow file.
// The key is the value of the Header Auth credential (header name: X-Api-Key).
const BASE =
  (typeof window !== "undefined" && window.T365_CONFIG && window.T365_CONFIG.apiBase) ||
  import.meta.env.VITE_API_BASE ||
  "/webhook";
const KEY_STORE = "t365key";

export const getKey = () => sessionStorage.getItem(KEY_STORE) || "";
export const setKey = (k) => sessionStorage.setItem(KEY_STORE, k);
export const clearKey = () => sessionStorage.removeItem(KEY_STORE);

async function call(path, method = "GET", body) {
  const res = await fetch(`${BASE}/t365/${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Api-Key": getKey() },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 403) throw new Error("AUTH");
  if (!res.ok) throw new Error("HTTP " + res.status);
  const text = await res.text();
  return text ? JSON.parse(text) : [];
}

// n8n returns an array for many rows, a single object for one row, or {} for none.
const toList = (d) =>
  Array.isArray(d) ? d : d && Object.keys(d).length ? [d] : [];

export const listSites = async () => toList(await call("sites"));
export const addSite = (s) => call("sites", "POST", s);
export const toggleSite = (name, active) => call("toggle", "POST", { name, active });
export const getLog = async () => toList(await call("log"));
export const makeReport = async () => (await call("report", "POST", {})).report || "";
