// Runs the built gateway against the fake model, in throwaway folders.
// Usage: node tools/smoke.mjs dist/bloody-gateway.exe
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const [program] = process.argv.slice(2).map((p) => resolve(p));
const root = resolve(import.meta.dirname, "..");
const home = mkdtempSync(join(tmpdir(), "bloody-home-"));
const work = mkdtempSync(join(tmpdir(), "bloody-work-"));
const port = 20000 + Math.floor(Math.random() * 20000);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
writeFileSync(join(home, "config.json"), JSON.stringify({ model: "fake", base_url: `http://127.0.0.1:${port + 1}/v1`, port }));

const model = spawn(process.execPath, [join(root, "tools/fake-model.mjs"), String(port + 1)], { stdio: "ignore" });
const gateway = spawn(program, [], { cwd: work, env: { ...process.env, BLOODY_HOME: home, BLOODY_WEB: join(root, "web") } });
let printed = "";
gateway.stdout.on("data", (d) => (printed += d));
gateway.stderr.on("data", (d) => (printed += d));

async function until(what, check) {
  for (const end = Date.now() + 15000; Date.now() < end; await pause(50)) {
    const value = await check();
    if (value) return value;
  }
  throw new Error(`Timed out: ${what}\n${printed}`);
}

try {
  const token = await until("the gateway starts", () => /#(\S+)/.exec(printed)?.[1]);
  const call = (path, body, key = token) => fetch(`http://127.0.0.1:${port}${path}`, {
    method: body ? "POST" : "GET", headers: { authorization: `Bearer ${key}` }, body: body && JSON.stringify(body),
  });
  const api = async (path, body) => { const r = await call(`/api/sessions${path}`, body); const t = await r.text(); assert(r.ok, `${path}: ${r.status} ${t}`); return t ? JSON.parse(t) : null; };
  const idle = (id) => until("the turn ends", async () => { const p = await api(`/${id}`); return !p.live.busy && p; });
  const asked = (id) => until("an approval", async () => (await api(`/${id}`)).live.approval);

  const page = await call("/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
  for (const file of ["/app.js", "/style.css"]) assert.equal((await call(file)).status, 200);
  assert.equal((await call("/api/sessions", undefined, "wrong")).status, 401);
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/sessions`)).status, 401);
  console.log("ok  pages and token");

  const { id } = await api("", { text: "hello there" });
  const first = await idle(id);
  assert.deepEqual(first.entries.map((e) => [e.speaker, e.text]), [["User", "hello there"], ["Agent", "You said: hello there"]]);
  console.log("ok  a streamed answer is saved");

  await api(`/${id}/messages`, { text: "run: echo yes > made.txt" });
  let question = await asked(id);
  assert(!existsSync(join(work, "made.txt")));
  assert.equal((await call(`/api/sessions/${id}/messages`, { text: "again" })).status, 409);
  await api(`/${id}/approvals`, { id: question.id, allow: true });
  await idle(id);
  assert.match(readFileSync(join(work, "made.txt"), "utf8"), /yes/);
  console.log("ok  an allowed command runs");

  await api(`/${id}/messages`, { text: "run: echo no > not-made.txt" });
  question = await asked(id);
  await api(`/${id}/approvals`, { id: question.id, allow: false });
  await idle(id);
  assert(!existsSync(join(work, "not-made.txt")));
  assert.equal((await call(`/api/sessions/${id}/approvals`, { id: question.id, allow: true })).status, 409);
  console.log("ok  a declined command does not run");

  const slow = (await api("", { text: `slow ${"word ".repeat(40)}` })).id;
  await until("some text", async () => (await api(`/${slow}`)).live.progress.length);
  const other = (await api("", { text: "at the same time" })).id;
  await idle(other);
  assert((await api(`/${slow}`)).live.busy);
  const stopped = Date.now();
  await api(`/${slow}/stop`, {});
  await idle(slow);
  const took = Date.now() - stopped;
  assert(took < 5000, "stop took too long");
  console.log(`ok  sessions run side by side and stop works (${took} ms)`);

  assert.equal((await api("")).length, 3);
  assert.equal((await call("/api/sessions/no-such-session")).status, 404);
  // The HTTP library refuses an encoded slash before Bloody sees it.
  assert.equal((await call("/api/sessions/..%2f..%2fconfig")).status, 400);
  assert(!readFileSync(join(home, "config.json"), "utf8").includes(token));
  console.log("ok  listing and bad session names");
} finally {
  gateway.kill();
  model.kill();
  await pause(300);
  for (const folder of [home, work]) rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
}
