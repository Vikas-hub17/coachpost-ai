// /api/auth.js — Vercel Serverless Function
// ALL Google Sheets operations happen here, server-side.
// The Sheets URL, admin password, and all user data
// never appear in the client JavaScript bundle.

const SHEETS_URL    = process.env.SHEETS_URL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

export default async function handler(req, res) {
  // CORS — allow your Vercel domain only in production
  res.setHeader("Access-Control-Allow-Origin", process.env.ALLOWED_ORIGIN || "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  if (!SHEETS_URL) return res.status(500).json({ status: "error", message: "Server not configured" });

  const { action, email, password, name, planExpiry, adminToken } = req.body || {};

  // ── PUBLIC ACTION: login ───────────────────────────
  if (action === "login") {
    if (!email || !password) return res.status(400).json({ status: "error", message: "Missing fields" });
    try {
      const data = await sheetsGet({ action: "login", email: email.toLowerCase().trim(), password });
      return res.status(200).json(data);
    } catch (e) {
      return res.status(500).json({ status: "error", message: "Server error" });
    }
  }

  // ── ADMIN ACTIONS — require server-side token check ──
  // Client sends a token, server checks it against env var.
  // Admin password NEVER leaves the server.
  if (!adminToken || adminToken !== process.env.ADMIN_TOKEN) {
    return res.status(403).json({ status: "unauthorized" });
  }

  if (action === "listUsers") {
    try {
      const data = await sheetsGet({ action: "listUsers", adminPassword: ADMIN_PASSWORD });
      return res.status(200).json(data);
    } catch { return res.status(500).json({ status: "error" }); }
  }

  if (action === "addUser") {
    if (!name || !email || !password || !planExpiry)
      return res.status(400).json({ status: "error", message: "Missing fields" });
    try {
      const data = await sheetsGet({ action: "addUser", adminPassword: ADMIN_PASSWORD, name, email: email.toLowerCase().trim(), password, planExpiry });
      return res.status(200).json(data);
    } catch { return res.status(500).json({ status: "error" }); }
  }

  if (action === "updateExpiry") {
    if (!email || !planExpiry)
      return res.status(400).json({ status: "error", message: "Missing fields" });
    try {
      const data = await sheetsGet({ action: "updateExpiry", adminPassword: ADMIN_PASSWORD, email: email.toLowerCase().trim(), planExpiry });
      return res.status(200).json(data);
    } catch { return res.status(500).json({ status: "error" }); }
  }

  if (action === "deleteUser") {
    if (!email) return res.status(400).json({ status: "error", message: "Missing email" });
    try {
      const data = await sheetsGet({ action: "deleteUser", adminPassword: ADMIN_PASSWORD, email: email.toLowerCase().trim() });
      return res.status(200).json(data);
    } catch { return res.status(500).json({ status: "error" }); }
  }

  return res.status(400).json({ status: "error", message: "Unknown action" });
}

// ── Internal helper: call Google Sheets Apps Script ──
async function sheetsGet(params) {
  const url = SHEETS_URL + "?" + new URLSearchParams(params);
  const res = await fetch(url, { method: "GET", redirect: "follow" });
  if (!res.ok) throw new Error("sheets_http_" + res.status);
  const text = await res.text();
  const stripped = text.replace(/^[a-zA-Z_]\w*\s*\(/, "").replace(/\)\s*;?\s*$/, "").trim();
  const match = stripped.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("sheets_no_json");
  return JSON.parse(match[0]);
}
