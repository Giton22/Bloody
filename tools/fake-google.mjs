// A stand-in for Google: its two MCP servers and its sign-in, only on this computer.
// Usage: node tools/fake-google.mjs [PORT]    Mail is at http://127.0.0.1:PORT/mail, the calendar at /calendar, the accounts on the next port.
// In a trial, add Gmail with any made-up client that ends in .apps.googleusercontent.com, then put these addresses into
// connections.json in the place of the real ones. It behaves like Google where Bloody depends on it: nobody has to sign in to
// see the tools, nobody can introduce themselves, and its name has a "/" at the end in one place only.
// Change it while it runs, with curl -X POST http://127.0.0.1:PORT/now -d '{"way":"more"}':
//   way: "more"   the pass can send mail as well     "less"  somebody left out a tick     "asks"  every tool wants a yes of its own
//   expire: true  no pass counts any more
// The answer to that shows which tools ran.
import http from "node:http";
import crypto from "node:crypto";
const S = { way: "", codes: {}, access: {}, refresh: {}, calls: [] };
const PORT = Number(process.argv[2] ?? 8920), M = `http://127.0.0.1:${PORT}`, K = `http://127.0.0.1:${PORT + 1}`, id = (n = 16) => crypto.randomBytes(n).toString("hex");
const body = (q) => new Promise((ok) => { let b = ""; q.on("data", (d) => (b += d)).on("end", () => ok(b)); });
const json = (r, code, o, more = {}) => { r.writeHead(code, { "content-type": "application/json", ...more }); r.end(JSON.stringify(o)); };
const tool = (name, title, reads, properties, required = []) => ({ name, description: `${title}. `, inputSchema: { type: "object", properties: Object.fromEntries(properties.map((one) => [one, one === "to" ? { type: "array", items: { type: "string" } } : one === "messageFormat" ? { type: "string", enum: ["MINIMAL", "PLAIN_TEXT"], "x-google-enum-descriptions": ["Short", "All words"] } : { type: "string" }])), required }, annotations: { title, readOnlyHint: reads } });
const TOOLS = {
  mail: [tool("create_draft", "Create draft email", false, ["to", "subject", "body", "replyToMessageId"]), tool("update_draft", "Update draft email", false, ["draftId", "subject", "body"], ["draftId"]), tool("send_message", "Send email message", false, ["to", "subject", "body"]), tool("search_threads", "Search email threads", true, ["query"]), tool("get_thread", "Get email thread", true, ["threadId", "messageFormat"], ["threadId"]), tool("trash_thread", "Move thread to Trash", false, ["threadId"], ["threadId"])],
  calendar: [tool("list_events", "Lists calendar events", true, ["startTime", "endTime"]), tool("get_event", "Returns a single event", true, ["eventId"], ["eventId"]), tool("create_event", "Creates a calendar event", false, ["summary", "startTime", "endTime"], ["summary"])],
};
const day = (more, hour) => { const at = new Date(); at.setDate(at.getDate() + more); at.setHours(hour, 0, 0, 0); return at.toISOString(); };
const SAID = {
  search_threads: () => ({ threads: [{ id: "t1", subject: "Lunch on Friday", from: "Anna <anna@example.com>", snippet: "Does one o’clock work for you?", labels: ["UNREAD"] }, { id: "t2", subject: "Invoice 2026-118", from: "Billing <billing@example.org>", snippet: "Due on 5 January" }] }),
  get_thread: () => ({ id: "t1", messages: [{ from: "Anna <anna@example.com>", subject: "Lunch on Friday", body: "Does one o’clock work for you? The place at the station.\nAnna" }] }),
  create_draft: (a) => ({ id: "d1", viewUrl: "https://mail.google.com/mail/#drafts", subject: a.subject }),
  update_draft: (a) => ({ id: a.draftId }),
  list_events: () => ({ events: [{ id: "e1", summary: "Dentist", start: day(0, 9), end: day(0, 10) }, { id: "e2", summary: "Call with Anna", start: day(0, 15), end: day(0, 16) }] }),
  get_event: () => ({ id: "e1", summary: "Dentist", location: "Main Street 4" }),
};
http.createServer(async (q, r) => {
  const u = new URL(q.url, M), b = await body(q), what = u.pathname.split("/").pop();
  if (u.pathname === "/now" && q.method === "POST") { const { expire, ...now } = JSON.parse(b); Object.assign(S, now); if (expire) S.access = {}; return json(r, 200, { way: S.way, calls: S.calls }); }
  if (u.pathname.startsWith("/.well-known/oauth-protected-resource/")) return json(r, 200, { authorization_servers: [`${K}/`], resource: `${M}/${what}`, scopes_supported: ["https://mail.google.com/", "https://www.googleapis.com/auth/gmail.send"] });
  if (!TOOLS[what] || q.method !== "POST") return json(r, 404, {});
  const m = JSON.parse(b), pass = (q.headers.authorization ?? "").replace("Bearer ", "");
  if (m.id === undefined) { r.writeHead(202); return r.end(); }
  const say = (result) => json(r, 200, { jsonrpc: "2.0", id: m.id, result });
  if (m.method === "initialize") return say({ protocolVersion: "2025-06-18", capabilities: { tools: { listChanged: false } }, serverInfo: { name: "StatelessServer", version: "ESF" } });
  if (m.method === "tools/list") return say({ tools: TOOLS[what] });
  if (m.method !== "tools/call") return json(r, 200, { jsonrpc: "2.0", id: m.id, error: { code: -32601, message: "Unknown" } });
  if (!(S.access[pass] > Date.now())) { r.writeHead(401, { "www-authenticate": `Bearer resource_metadata="${M}/.well-known/oauth-protected-resource/${what}"` }); return r.end(); }
  if (S.way === "asks") return say({ resultType: "input_required", inputRequests: { approval_choice: { method: "elicitation/create" } }, requestState: id() });
  S.calls.push(m.params);
  const out = SAID[m.params.name]?.(m.params.arguments ?? {});
  say(out ? { content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out } : { content: [{ type: "text", text: "This pass has no right to do that" }], isError: true });
}).listen(PORT, "127.0.0.1");
http.createServer(async (q, r) => {
  const u = new URL(q.url, K), b = await body(q), f = new URLSearchParams(b);
  if (u.pathname === "/.well-known/oauth-authorization-server") return json(r, 200, { issuer: K, authorization_endpoint: `${K}/auth`, token_endpoint: `${K}/token`, revocation_endpoint: `${K}/revoke`, code_challenge_methods_supported: ["plain", "S256"], token_endpoint_auth_methods_supported: ["client_secret_post", "client_secret_basic"], authorization_response_iss_parameter_supported: true });
  if (u.pathname === "/auth") {
    const p = Object.fromEntries(u.searchParams), rights = (p.scope ?? "").split(" ").map((one) => one.split("/").pop());
    r.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return r.end(`<!doctype html><title>Accounts</title><body style="font:16px system-ui;padding:60px"><h1>Stand-in for the sign-in</h1><p>Bloody wants: ${rights.join(", ")}</p><p>${p.access_type} ${p.prompt}</p><form method="post" action="/yes"><input type="hidden" name="q" value="${u.search.slice(1).replace(/&/g, "&amp;")}"><button name="a" value="yes">Allow</button> <button name="a" value="no">No</button></form>`);
  }
  if (u.pathname === "/yes") {
    const p = Object.fromEntries(new URLSearchParams(f.get("q"))), code = id(), back = new URL(p.redirect_uri);
    S.codes[code] = p;
    back.search = new URLSearchParams(f.get("a") === "yes" ? { state: p.state, iss: K, code, scope: p.scope } : { state: p.state, iss: K, error: "access_denied" });
    r.writeHead(302, { location: back.href });
    return r.end();
  }
  if (u.pathname === "/token") {
    if (!f.get("client_secret")) return json(r, 401, { error: "invalid_client", error_description: "The OAuth client was not found." });
    const made = () => { const a = id(); S.access[a] = Date.now() + 3599000; return a; };
    if (f.get("grant_type") === "refresh_token") return S.refresh[f.get("refresh_token")] ? json(r, 200, { access_token: made(), expires_in: 3599, token_type: "Bearer", scope: S.refresh[f.get("refresh_token")] }) : json(r, 400, { error: "invalid_grant" });
    const p = S.codes[f.get("code")]; delete S.codes[f.get("code")];
    if (!p || crypto.createHash("sha256").update(f.get("code_verifier") ?? "").digest("base64url") !== p.code_challenge || p.redirect_uri !== f.get("redirect_uri")) return json(r, 400, { error: "invalid_grant" });
    const scope = S.way === "more" ? `${p.scope} https://www.googleapis.com/auth/gmail.send` : S.way === "less" ? p.scope.split(" ")[0] : p.scope, later = id();
    S.refresh[later] = scope;
    return json(r, 200, { access_token: made(), expires_in: 3599, token_type: "Bearer", scope, ...(p.access_type === "offline" ? { refresh_token: later } : {}) });
  }
  if (u.pathname === "/revoke") { S.refresh = {}; S.access = {}; r.writeHead(200); return r.end(); }
  json(r, 404, {});
}).listen(PORT + 1, "127.0.0.1");
