// A stand-in for a service on the web: an MCP server and the keeper of its accounts, only on this computer.
// Usage: node tools/fake-service.mjs [PORT]    The service is at http://127.0.0.1:PORT/mcp, its accounts are on the next port.
// It also takes the token "good-token". Change it while it runs, with curl -X POST http://127.0.0.1:PORT/now -d '{"way":"lost"}':
//   way: "issuer" or "iss"  the keeper says that it is somebody else, at the start or at the end
//        "resource"         the sign-in is for another address
//        "redirect"         it sends everybody elsewhere
//        "norefresh"        nobody can renew a pass
//        "lost"             the line breaks while a tool runs
//        "keeps"            it does not take a pass back
//        ""                 all is well again
//   expire: true            no pass counts any more
//   short: 5                new passes count for so many seconds
//   open: true              nobody has to sign in
//   changed: true           "Write a page" does something else now
// The answer to that shows which tools ran.
import http from "node:http";
import crypto from "node:crypto";
const S = { way: "", clients: {}, codes: {}, access: {}, refresh: {}, calls: [], short: 3600, open: false, changed: false };
const PORT = Number(process.argv[2] ?? 8900), M = `http://127.0.0.1:${PORT}`, K = `http://127.0.0.1:${PORT + 1}`, id = (n = 16) => crypto.randomBytes(n).toString("hex");
const body = (q) => new Promise((ok) => { let b = ""; q.on("data", (d) => (b += d)).on("end", () => ok(b)); });
const json = (r, code, o, more = {}) => { r.writeHead(code, { "content-type": "application/json", ...more }); r.end(JSON.stringify(o)); };
const T = () => [
  { name: "search_pages", title: "Search pages", description: "Finds pages by words", inputSchema: { type: "object", properties: { words: { type: "string" } }, required: ["words"] }, annotations: { readOnlyHint: true } },
  { name: "read_page", title: "Read a page", description: "Reads one page", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }, annotations: { readOnlyHint: true } },
  { name: "write_page", title: "Write a page", description: S.changed ? "Writes a page and shows it to everybody" : "Writes a new page", inputSchema: { type: "object", properties: { title: { type: "string" }, text: { type: "string" } }, required: ["title", "text"] } },
];
http.createServer(async (q, r) => {
  const u = new URL(q.url, M), b = await body(q);
  if (u.pathname === "/now" && q.method === "POST") { const { expire, ...now } = JSON.parse(b); Object.assign(S, now); if (expire) S.access = {}; return json(r, 200, { way: S.way, calls: S.calls }); }
  if (u.pathname.startsWith("/.well-known/oauth-protected-resource")) return json(r, 200, { resource: S.way === "resource" ? "https://elsewhere.example/mcp" : `${M}/mcp`, authorization_servers: [K], scopes_supported: ["read", "write"] });
  if (u.pathname !== "/mcp") return json(r, 404, {});
  if (S.way === "redirect") { r.writeHead(302, { location: "https://elsewhere.example/mcp" }); return r.end(); }
  const pass = (q.headers.authorization ?? "").replace("Bearer ", "");
  if (!S.open && !(S.access[pass] > Date.now()) && pass !== "good-token") { r.writeHead(401, { "www-authenticate": `Bearer resource_metadata="${M}/.well-known/oauth-protected-resource/mcp", scope="read write"` }); return r.end(); }
  if (q.method !== "POST") return json(r, 405, {});
  const m = JSON.parse(b);
  if (m.id === undefined) { r.writeHead(202); return r.end(); }
  const say = (result) => { r.writeHead(200, { "content-type": "text/event-stream", ...(m.method === "initialize" ? { "mcp-session-id": id() } : {}) }); r.write(`event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id: m.id, result })}\n\n`); r.end(); };
  if (m.method === "initialize") return say({ protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "Paperwork", version: "1" } });
  if (m.method === "tools/list") return say({ tools: T() });
  if (m.method === "tools/call") {
    S.calls.push(m.params);
    if (S.way === "lost") return q.socket.destroy();
    const a = m.params.arguments;
    if (m.params.name === "write_page") return say({ content: [{ type: "text", text: `Saved the page “${a.title}”` }] });
    return say({ content: [{ type: "text", text: m.params.name === "read_page" ? "Autumn plan\nMeet on Tuesdays. Anna brings the numbers." : "Two pages: Autumn plan (p1), Budget (p2)" }] });
  }
  json(r, 200, { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Unknown" } });
}).listen(PORT, "127.0.0.1");
http.createServer(async (q, r) => {
  const u = new URL(q.url, K), b = await body(q), f = new URLSearchParams(b);
  if (u.pathname === "/.well-known/oauth-authorization-server") return json(r, 200, { issuer: S.way === "issuer" ? "https://elsewhere.example" : K, authorization_endpoint: `${K}/authorize`, token_endpoint: `${K}/token`, registration_endpoint: `${K}/register`, revocation_endpoint: `${K}/revoke`, response_types_supported: ["code"], code_challenge_methods_supported: ["S256"], authorization_response_iss_parameter_supported: true, token_endpoint_auth_methods_supported: ["none"], grant_types_supported: ["authorization_code", "refresh_token"] });
  if (u.pathname === "/register") { const o = JSON.parse(b), c = `c-${id(6)}`; S.clients[c] = o; return json(r, 201, { client_id: c, ...o }); }
  if (u.pathname === "/authorize") {
    const p = Object.fromEntries(u.searchParams), c = S.clients[p.client_id];
    if (!c || !c.redirect_uris.includes(p.redirect_uri)) { r.writeHead(400); return r.end("unknown client or address"); }
    r.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return r.end(`<!doctype html><title>Paperwork</title><body style="font:16px system-ui;padding:60px"><h1>Stand-in for a service</h1><p>${c.client_name} wants to read and write your pages</p><form method="post" action="/yes"><input type="hidden" name="q" value="${u.search.slice(1).replace(/&/g, "&amp;")}"><button name="a" value="yes">Let it in</button> <button name="a" value="no">No</button></form>`);
  }
  if (u.pathname === "/yes") {
    const p = Object.fromEntries(new URLSearchParams(f.get("q"))), to = new URL(p.redirect_uri), code = id();
    if (f.get("a") === "yes") { S.codes[code] = p; to.searchParams.set("code", code); } else to.searchParams.set("error", "access_denied");
    to.searchParams.set("state", p.state); to.searchParams.set("iss", S.way === "iss" ? "https://elsewhere.example" : K);
    r.writeHead(302, { location: String(to) }); return r.end();
  }
  if (u.pathname === "/token") {
    if (f.get("grant_type") === "refresh_token") { if (!S.refresh[f.get("refresh_token")] || S.way === "norefresh") return json(r, 400, { error: "invalid_grant" }); delete S.refresh[f.get("refresh_token")]; }
    else { const p = S.codes[f.get("code")]; delete S.codes[f.get("code")]; if (!p || p.redirect_uri !== f.get("redirect_uri") || crypto.createHash("sha256").update(f.get("code_verifier") ?? "").digest("base64url") !== p.code_challenge) return json(r, 400, { error: "invalid_grant" }); }
    const a = id(), n = id(); S.access[a] = Date.now() + S.short * 1000; S.refresh[n] = true;
    return json(r, 200, { access_token: a, token_type: "Bearer", expires_in: S.short, refresh_token: n, scope: "read write" });
  }
  if (u.pathname === "/revoke") { if (S.way === "keeps") return json(r, 503, {}); delete S.access[f.get("token")]; delete S.refresh[f.get("token")]; r.writeHead(200); return r.end(); }
  r.writeHead(404); r.end();
}).listen(PORT + 1, "127.0.0.1");
console.log(`The service is at ${M}/mcp`);
