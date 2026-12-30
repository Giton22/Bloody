// Runs the built gateway against the fake model, in throwaway folders.
// Usage: node tools/smoke.mjs dist/bloody-gateway.exe
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { randomBytes } from "node:crypto";
import { crc32 } from "node:zlib";
import { delimiter, join, resolve } from "node:path";
import assert from "node:assert/strict";
import "./version.mjs"; // Fails if a second version stands anywhere.

const [program] = process.argv.slice(2).map((p) => resolve(p));
const root = resolve(import.meta.dirname, "..");
// Blood refuses a workspace with a member that is not there, so the container has to copy all of them.
const members = JSON.parse(readFileSync(join(root, "workspace.blood"), "utf8").match(/members:\s*(\[[^\]]*\])/)[1].replace(/,\s*\]/, "]"));
const copied = readFileSync(join(root, "server/Dockerfile"), "utf8").split(/^RUN blood /m)[0].split("\n").filter((line) => /^COPY (?!--from)/.test(line)).flatMap((line) => line.trim().split(/\s+/).slice(1, -1));
const left = members.filter((one) => !copied.some((from) => from === "." || one === from || one.startsWith(`${from}/`)));
assert.deepEqual(left, [], `server/Dockerfile does not copy these members of workspace.blood: ${left.join(", ")}`);
const home = mkdtempSync(join(tmpdir(), "bloody-home-"));
const work = mkdtempSync(join(tmpdir(), "bloody-work-"));
const port = 20000 + Math.floor(Math.random() * 20000);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
// A plan with a key, which has nothing left at 100. `keys` are those of the calls that it answered or refused.
const GO_KEY = `stand-in-${randomBytes(6).toString("hex")}`, go = { percent: 0, keys: [] };
const plan = createServer((ask, answer) => {
  const json = (status, body) => answer.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  ask.resume().on("end", () => {
    if (ask.url === "/inference/go/v1/models") return json(200, { data: [{ id: "m", name: "M", type: "chat", go: { monthly_usage: { go: 10 }, featured: true } }] });
    if (ask.url === "/inference/go/v1/usage") return json(200, { usage: { rolling: { percent: go.percent }, weekly: { percent: 9 } } });
    if (ask.url !== "/inference/go/openai/v1/chat/completions") return json(404, {});
    go.keys.push(ask.headers.authorization?.replace("Bearer ", ""));
    if (go.percent >= 100) return json(429, { error: { message: "Too many requests" } });
    answer.writeHead(200, { "content-type": "text/event-stream" });
    answer.end(`data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: "It goes on." }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`);
  });
}).listen(0, "127.0.0.1");
await new Promise((done) => plan.once("listening", done));
const own_services = [{ id: "own-1", name: "Go", like: "opencode-go", address: `http://127.0.0.1:${plan.address().port}/inference/go/openai/v1` }];
writeFileSync(join(home, "config.json"), JSON.stringify({ port, acts: 1, approvals: "ask", own_services }));

const model = spawn(process.execPath, [join(root, "tools/fake-model.mjs"), String(port + 1)], { stdio: "ignore" });
// Keys that lie around on this computer belong to somebody.
for (const name of Object.keys(process.env)) if (/_API_KEY$/.test(name)) delete process.env[name];
// So does the sign-in to Claude Code and Codex, which is why others with these names come first.
const makers = join(home, "programs");
assert.equal(spawnSync(process.execPath, [join(root, "tools/fake-maker.mjs"), "install", makers]).status, 0);
const paths = Object.keys(process.env).find((name) => /^path$/i.test(name)) ?? "PATH";
process.env[paths] = `${makers}${delimiter}${process.env[paths] ?? ""}`;
// Should one of them be missing, the real one must not find anybody signed in.
for (const name of ["CODEX_HOME", "CLAUDE_CONFIG_DIR"]) process.env[name] = join(home, "nobody");
// On Linux it works as a server when nobody reads what it says, and then no bot runs a command. "script" is a terminal for it.
const [start, ...given] = process.platform === "linux" ? ["script", "-qefc", `exec '${program}'`, "/dev/null"] : [program];
let gateway, printed;
function begin() {
  printed = "";
  gateway = spawn(start, given, { cwd: work, env: { ...process.env, BLOODY_HOME: home, BLOODY_KEYS: "file", BLOODY_BROWSER_WINDOW: "none" } });
  gateway.stdout.on("data", (d) => (printed += d));
  gateway.stderr.on("data", (d) => (printed += d));
}
begin();

async function until(what, check, ms = 15000) {
  for (const end = Date.now() + ms; Date.now() < end; await pause(50)) {
    const value = await check();
    if (value) return value;
  }
  throw new Error(`Timed out: ${what}\n${printed}`);
}

try {
  const token = await until("the gateway starts", () => /Bloody is at/.test(printed) && readFileSync(`${home}/gateway.token`, "utf8").trim());
  const call = (path, body, key = token) => fetch(`http://127.0.0.1:${port}${path}`, {
    method: body ? "POST" : "GET", headers: { authorization: `Bearer ${key}` }, body: body && JSON.stringify(body),
  });
  const get = async (path, body) => {
    const reply = await call(`/api/${path}`, body);
    const text = await reply.text();
    assert(reply.ok, `${path}: ${reply.status} ${text}`);
    assert(!/sk-secret/.test(text), `${path} gives the key away`);
    return JSON.parse(text);
  };
  const order = (what, body) => get(`do/${what}`, body);
  const talk = (id, bot = "bloody") => get(`bots/${bot}/sessions/${id}`);
  const send = async (text, more = {}) => (await order("send", { text, ...more })).id;
  const idle = (id, bot) => until("the turn ends", async () => { const page = await talk(id, bot); return !page.busy && page; });
  const asked = (id, bot) => until("a question", async () => (await talk(id, bot)).asks[0]);
  const last = (page) => page.turns.at(-1);

  const page = await call("/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
  for (const file of ["app.js", "aloud.js", "kit.js", "bleed.js", "talk.js", "pages.js", "menus.js", "inbox.js", "shown.js", "servers.js", "alerts.js", "copies.js", "plugins.js", "adding.js", "making.js", "slide.js", "far.js", "hub.js", "events.js", "style.css", "manifest.webmanifest"]) assert.equal((await call(`/${file}`)).status, 200, file);
  const font = await call("/assets/HostGrotesk.woff2");
  assert.deepEqual([font.headers.get("content-type"), (await font.arrayBuffer()).byteLength], ["font/woff2", statSync(join(root, "web/assets/HostGrotesk.woff2")).size]);
  assert.equal((await call("/assets/HostGrotesk-OFL.txt")).status, 404);
  assert.equal((await call("/api/home", undefined, "wrong")).status, 401);
  assert.equal((await fetch(`http://127.0.0.1:${port}/api/home`)).status, 401);
  console.log("ok  pages and token");

  const server = { provider: "compatible", base_url: `http://127.0.0.1:${port + 1}/v1` };
  const listed = (check) => until("the models", async () => (await get("home")).catalogs.find((c) => c.choice.provider === "compatible" && !c.loading && check(c)));
  await order("connect", { ...server, key: "bad" });
  await listed((c) => /refused this key/.test(c.refused));
  await order("connect", { ...server, key: "sk-secret-0042" });
  assert((await listed((c) => c.models.length)).models.some((m) => m.id === "fake"));
  // A server with a name of its own, whose key is not the one of the same address above.
  const own = (await order("connect", { provider: "compatible", text: "Second", path: server.base_url, key: "sk-secret-0043" })).id;
  await until("the models of the second server", async () => (await get("home")).catalogs.find((c) => c.choice.provider === own && c.models.length));
  await order("choose-model", { provider: own, model: "fake" });
  assert.equal((await get("home")).services.find((one) => one.choice.provider === own).name, "Second");
  assert.equal((await call("/api/do/disconnect", { provider: own })).status, 400);
  await order("choose-model", { ...server, model: "thinking" });
  await order("disconnect", { provider: own });
  assert(!(await get("settings")).providers.some((one) => one.id === own));
  const thinker = await send("run: echo thought");
  await order("decide", { session: thinker, number: (await asked(thinker)).id, choice: "once" });
  assert.equal(last(await idle(thinker)).error, "");
  await send("and again", { session: thinker });
  assert.equal(last(await idle(thinker)).answer_text, "You said: and again");
  await order("choose-model", { ...server, model: "fake" });
  console.log("ok  a key and a model are chosen while it runs, and a thinking model keeps its thoughts");

  const id = await send("hello there");
  assert.equal(last(await idle(id)).answer_text, "You said: hello there");
  console.log("ok  an answer is saved");

  await send("run: echo yes > made.txt", { session: id });
  let question = await asked(id);
  assert(!existsSync(join(work, "made.txt")));
  await order("decide", { session: id, number: question.id, choice: "once" });
  assert.equal(last(await idle(id)).state, "done");
  assert.match(readFileSync(join(work, "made.txt"), "utf8"), /yes/);
  await send("run: echo no > not-made.txt", { session: id });
  question = await asked(id);
  await order("decide", { session: id, number: question.id, choice: "no" });
  await idle(id);
  assert(!existsSync(join(work, "not-made.txt")));
  assert.equal((await call("/api/do/decide", { session: id, number: question.id, choice: "once" })).status, 409);
  console.log("ok  an allowed command runs and a declined one does not");

  // What a bot wants to know is answered with words. No way of answering makes a yes of it.
  const wants = await send("want: Which colour? Blue/Green");
  question = await asked(wants);
  assert.deepEqual([question.question.kind, question.question.later, question.question.points], ["ask", false, [{ ask: "Which colour?", picks: ["Blue", "Green"] }]]);
  assert.equal((await call("/api/do/decide", { session: wants, number: question.id, choice: "once", text: "Blue" })).status, 409);
  await order("decide", { session: wants, number: question.id, choice: "no", text: "Blue" });
  assert.match(JSON.stringify(last(await idle(wants)).answer), /Then it is this.*Blue/);
  const guesses = await send("want: Which size? Small/Large => Small");
  question = await asked(guesses);
  assert.deepEqual([question.question.later, last(await talk(guesses)).state], [true, "live"]);
  await order("decide", { session: guesses, number: question.id, choice: "no", text: "Large" });
  assert.match(JSON.stringify((await idle(guesses)).turns), /Which size\? Large/);
  // Nobody answers, so it finishes with its guess, and the question stays in the list until somebody does.
  const left = await send("want: Which paper? Thin/Thick => Thin");
  assert.match(JSON.stringify(last(await idle(left)).answer), /I went on with Thin/);
  const matter = () => get("home").then(({ matters }) => matters.find((one) => one.session === left));
  assert.equal((await matter()).ask.question.title, "Which paper?");
  console.log("ok  a bot asks and waits, or goes on with a guess, and an answer is no permission");

  // A bot comes back to its session. The first time asks, and nobody is there when it is time, so it only reads.
  const jobsFile = join(home, "jobs.json"), jobsNow = () => JSON.parse(readFileSync(jobsFile, "utf8"));
  // Bloody looks at the clock every 20 seconds.
  const TICK = 30000;
  const due = (change) => writeFileSync(jobsFile, JSON.stringify(jobsNow().map((job) => (job.kind === "again" ? { ...job, last: "", ...change } : job))));
  const later = await send("again in 20: write what came of it", { folder: work });
  question = await asked(later);
  assert.match(question.question.title, /Come back here/);
  await order("decide", { session: later, number: question.id, choice: "once" });
  const waiting = (await idle(later)).agains;
  assert.equal(waiting.length, 1);
  assert.match(waiting[0].when, /^Looks again/);
  due({ day: "2026-01-01" });
  await until("it comes back", async () => (await talk(later)).turns.length === 2, TICK);
  assert.match(last(await idle(later)).answer_text, /could not write it.*only read/s);
  assert(!existsSync(join(work, "from-again.txt")));
  assert.deepEqual((await talk(later)).agains, []);
  // It does not ask again here. Bloody looks at the file without a model, and only a change wakes the bot.
  writeFileSync(join(work, "watched.txt"), "one\n");
  await send("again when watched.txt: tell me what is new", { session: later });
  assert.equal((await idle(later)).agains.length, 1);
  due({});
  await until("a look", () => jobsNow().some((job) => job.kind === "again" && job.last), TICK);
  await pause(500);
  assert.equal((await talk(later)).turns.length, 3);
  writeFileSync(join(work, "watched.txt"), "one\ntwo is new\n");
  due({});
  await until("it wakes", async () => (await talk(later)).turns.length === 4, 2 * TICK);
  assert.match(last(await idle(later)).answer_text, /There is news/);
  await send("again in 30: this is not needed", { session: later });
  const [spare] = (await idle(later)).agains;
  await order("delete-job", { job: spare.job });
  assert.deepEqual((await talk(later)).agains, []);
  console.log("ok  a bot comes back to its session, only reads then, and a look without a model wakes it for a change");

  // Five runs with news in one, and a sixth that cannot read its file: two messages, and four times quiet.
  for (const n of [1, 2, 3, 4, 5]) writeFileSync(join(work, `news-${n}.txt`), n === 3 ? "NEW\n" : "old\n");
  // Due at the beginning of this hour: a job that is late by most of a day does not run by itself any more.
  const just = new Date().getHours() * 60;
  for (const n of [1, 2, 3, 4, 5, 6]) await order("save-job", { job: { text: `news in news-${n}.txt`, days: "daily", at: just, folder: work } });
  writeFileSync(jobsFile, JSON.stringify(jobsNow().map((job) => ({ ...job, last: "" }))));
  await until("six runs", () => jobsNow().filter((job) => /^(quiet|done)$/.test(job.outcome)).length === 6, TICK);
  assert.deepEqual(jobsNow().map((job) => job.outcome), ["quiet", "quiet", "done", "quiet", "quiet", "done"]);
  assert.equal(jobsNow()[0].said, "Nothing new in news-1.txt");
  const outcome = (await get("home")).matters.filter((one) => jobsNow().some((job) => job.session === one.session));
  assert.equal(outcome.length, 2);
  assert(outcome.some((one) => /There is news in news-3/.test(JSON.stringify(one))) && outcome.some((one) => /Something is wrong/.test(JSON.stringify(one))));
  for (const job of jobsNow()) await order("delete-job", { job });
  console.log("ok  a job with nothing new ends quietly, and never hides news or a failure");

  // A question waits as long as the person wants. That must not keep others from working, helpers included.
  const helper = (await order("make-bot", { made: { name: "Scribe" }, text: "Write." })).id;
  const waits = [];
  for (let i = 0; i < 5; i++) waits.push(await send(i < 4 ? `run: echo ${i}` : "ask: Scribe run: echo helper"));
  for (const one of waits) await asked(one);
  assert.equal(last(await idle(await send("anybody there"))).answer_text, "You said: anybody there");
  for (const one of waits) await order("decide", { session: one, number: (await asked(one)).id, choice: "once" });
  for (const one of waits) assert.equal(last(await idle(one)).state, "done");
  await order("delete-bot", { bot: helper });
  console.log("ok  open questions do not block anybody else");

  // A connected program is off until somebody switches it on, and asks before each use.
  const reach = async (server) => order("server", { server });
  const linear = async () => (await get("home")).servers.find((one) => one.id === "linear");
  await reach({ what: "add", text: JSON.stringify({ mcpServers: { linear: { command: process.execPath, args: [join(root, "tools/fake-server.mjs")] } } }) });
  assert.equal((await linear()).on, false);
  await reach({ what: "on", id: "linear" });
  await until("its tools", async () => (await linear()).tools.length > 2);
  const uses = await send('use: linear__create_issue {"title":"Leak"}');
  question = await asked(uses);
  assert.equal(question.question.kind, "tool");
  await order("decide", { session: uses, number: question.id, choice: "once" });
  assert.match(last(await idle(uses)).answer_text, /Created ENG-\d+: Leak/);
  await reach({ what: "drop", id: "linear" });
  assert.equal(await linear(), undefined);
  console.log("ok  a connected program is asked for before it does something");

  await order("set", { choice: "approvals", text: "auto" });
  await send("write: list.txt", { session: id });
  await idle(id);
  await send("edit: list.txt two => zwei | one => eins", { session: id });
  await idle(id);
  const edits = readFileSync(join(work, "list.txt"), "utf8");
  assert.match(edits, /eins[^]*zwei/);
  // One of two does not fit, so neither happens, and the bot sees what is there instead.
  await send("edit: list.txt eins => 1 | zwei, => 2", { session: id });
  await idle(id);
  assert.equal(readFileSync(join(work, "list.txt"), "utf8"), edits);
  assert.match(last(await talk(id)).answer_text + JSON.stringify(last(await talk(id)).work), /Edit 2 of 2/);
  const sought = await send('use: search_files {"text":"^(eins|zwei)$","pattern":true,"files":"*.txt","around":1}');
  assert.match(last(await idle(sought)).answer_text, /list.txt:\d: eins[^]*list.txt[:-]\d[:-] zwei/);
  assert.equal((await get(`bots/bloody/sessions/${id}/changes`)).length, 1);
  assert.deepEqual((await order("undo", { session: id, path: "" })).left, []);
  assert(!existsSync(join(work, "list.txt")));
  console.log("ok  changes are listed and undone");

  const repo = join(work, "repo"), git = (...args) => assert.equal(spawnSync("git", ["-C", repo, "-c", "user.name=Ada", "-c", "user.email=ada@localhost", ...args]).status, 0, args.join(" "));
  mkdirSync(repo);
  git("init", "-q");
  writeFileSync(join(repo, "kept.txt"), "mine\n");
  git("add", "-A");
  git("commit", "-qm", "First");
  const ran = await send("run: echo made > made.txt; echo other > kept.txt", { folder: repo });
  await idle(ran);
  assert.deepEqual((await talk(ran)).changed.map((one) => [one.label, one.state, one.locked]).sort(), [["kept.txt", "changed", false], ["made.txt", "new", false]]);
  const plan = (await order("undo", { session: ran, path: "" })).undo;
  assert.deepEqual([plan.commands.length, plan.rows.map((row) => row.state).sort(), existsSync(join(repo, "made.txt"))], [1, ["changes", "goes"], true]);
  assert.deepEqual((await order("undo", { session: ran, path: "", again: true })).left, []);
  assert.deepEqual([existsSync(join(repo, "made.txt")), readFileSync(join(repo, "kept.txt"), "utf8")], [false, "mine\n"]);
  assert.deepEqual((await order("redo", { session: ran })).left, []);
  assert.deepEqual([existsSync(join(repo, "made.txt")), /other/.test(readFileSync(join(repo, "kept.txt"), "utf16le") + readFileSync(join(repo, "kept.txt"), "utf8"))], [true, true]);
  await call("/api/do/redo", { session: ran }).then((answer) => assert.equal(answer.status, 409));
  console.log("ok  what a command changed goes back after a look at it");

  const slow = await send(`slow ${"word ".repeat(40)}`);
  await until("some text", async () => last(await talk(slow))?.work.length);
  const other = await send("at the same time");
  await idle(other);
  await send("later", { session: slow });
  const busy = await talk(slow);
  assert(busy.busy);
  await send("last", { session: slow });
  const number = busy.queue[0].id;
  assert.equal((await order("unqueue", { session: slow, number })).text, "later");
  await order("put-back", { session: slow, number, text: "later", files: [], folder: home });
  const back = await order("unqueue", { session: slow, number });
  assert.deepEqual([back.text, back.folder], ["later", home]);
  await send("sooner", { session: slow, number });
  assert.deepEqual((await talk(slow)).queue.map((one) => one.text), ["sooner", "last"]);
  const stopped = Date.now();
  await order("stop", { session: slow });
  assert.equal(last(await idle(slow)).state, "stopped");
  const took = Date.now() - stopped;
  assert(took < 5000, "stop took too long");
  console.log(`ok  sessions run side by side, messages wait, and stop works (${took} ms)`);

  const again = await send("one");
  await idle(again);
  await send("two", { session: again });
  await idle(again);
  await send("zwei", { session: again, again: true });
  assert.deepEqual((await idle(again)).turns.map((turn) => turn.text), ["one", "zwei"]);
  const pulse = await get("pulse/0");
  await order("rename-session", { session: again, text: "Numbers" });
  const next = await get("pulse/0");
  assert(next.touches > pulse.touches && next.began === pulse.began);
  await order("delete-session", { session: again });
  assert.equal((await call("/api/do/send", { session: again, text: "three" })).status, 410);
  await order("restore-session", { session: again });
  assert.equal((await talk(again)).turns.length, 2);
  console.log("ok  a message is replaced, others hear of a change, and nothing is added to a deleted session");

  const bot = (await order("make-bot", { made: { name: "Quill" }, text: "Write short texts." })).id;
  const helped = await send("ask: Quill say hi");
  assert.match(last(await idle(helped)).answer_text, /hi/);
  assert.equal((await get("home")).bots.length, 2);
  const trash = (await order("delete-bot", { bot })).id;
  await order("restore-bot", { bot, path: trash });
  assert.equal((await get("home")).bots.length, 2);
  console.log("ok  a bot is made, helps another one, is deleted and comes back");

  await get("do/plan", { choice: "check" });
  await until("the programs say how they are signed in", async () => (await get("settings")).plans.filter((one) => one.state === "ready").length === 3);
  for (const [id, provider, model] of [["claude", "claude-plan", "opus"], ["chatgpt", "chatgpt-plan", "luna"]]) {
    assert.deepEqual([last(await idle(await send("hi", { provider, model }))).state, readFileSync(join(makers, "log.txt"), "utf8").includes("hears")], ["failed", id !== "claude"], "nobody allowed that plan yet");
    await order("plan", { text: id, choice: "use" });
    const talked = await send('use: write_file {"path":"plan.txt","content":"from a plan"}', { provider, model });
    assert.match(last(await idle(talked)).answer_text, /It says/);
    assert.equal(readFileSync(join(work, "plan.txt"), "utf8"), "from a plan");
    rmSync(join(work, "plan.txt"));
    writeFileSync(join(makers, `${id === "claude" ? "claude" : "codex"}.txt`), "extra");
    const refused = last(await idle(await send("hi", { provider, model })));
    assert.deepEqual([refused.state, refused.answer_text], ["failed", ""], "a program with more tools than ours hears nothing");
  }
  writeFileSync(join(makers, "claude.txt"), "out");
  assert.match(last(await idle(await send("hi", { provider: "claude-plan", model: "opus" }))).error, /Nobody is signed in to Claude Code/);
  const starts = readFileSync(join(makers, "log.txt"), "utf8").split("\n").filter((one) => /^claude \d+ starts/.test(one));
  assert(starts.length && starts.every((one) => one.includes(" starts for bloody ") && !one.includes(" with ")), "Claude Code hears who starts it, and nothing that could change who pays");
  console.log("ok  a plan answers through the program of its maker, with the tools of Bloody only");

  writeFileSync(join(makers, "claude.txt"), "ready");
  const opus = { provider: "claude-plan", model: "opus" };
  await order("set", { choice: "approvals", text: "ask" });
  const many = [];
  for (let i = 0; i < 8; i++) many.push(await send(`use: run_command {"command":"echo number-${i}"}`, opus));
  const questions = await Promise.all(many.map((id) => asked(id)));
  assert.match(last(await idle(await send("and me?", opus))).answer_text, /and me/, "one more answers while eight wait");
  await Promise.all(many.map((session, i) => order("decide", { session, number: questions[i].id, choice: "once" })));
  for (const [i, id] of many.entries()) assert.match(last(await idle(id)).answer_text, new RegExp(`number-${i}`));
  await order("set", { choice: "approvals", text: "auto" });

  const steps = await send("work in steps");
  const line = (words) => until(words, async () => { const turn = last(await talk(steps)); return turn?.todos.line === words && turn; });
  assert.deepEqual((await line("1 of 3: Write the numbers")).todos.items.map((one) => one.state), ["doing", "open", "open"]);
  await until("it says that it goes on", async () => /This goes on in \d+ seconds/.test((await talk(steps)).waits));
  await line("3 of 3: Run it");
  const worked = last(await idle(steps)), acts = worked.work.filter((piece) => piece.Do).map((piece) => piece.Do.did);
  assert.deepEqual([worked.state, worked.todos.line, worked.todos.left], ["done", "3 of 3 done", 0]);
  assert.deepEqual(acts.map((one) => one.tool), ["write_file", "again", "write_file", "hint", "run_command"], "nothing was done twice");
  assert.equal(acts.at(-1).output.trim(), "6");
  assert.match(worked.answer_text, /the sum is \*\*6\*\*/);
  const noted = readFileSync(join(home, "sessions", `${steps}.jsonl`), "utf8").trim().split("\n").map((one) => JSON.parse(one)), end = noted.findLast((one) => one.end).end;
  assert.deepEqual([noted.filter((one) => one.hint).length, end.counts.retries], [1, 1]);
  assert(end.counts.cached > end.input_tokens * 0.8, `the beginning stays the same: ${end.counts.cached} of ${end.input_tokens}`);
  assert(noted.some((one) => one.hint && /Nothing ran the code[^]*On your own list of steps this is not done: “Run it”/.test(one.text)));
  console.log("ok  a turn goes on after a broken connection, does nothing twice, keeps its list, and hears once what is open");

  const short = await idle(await send("cut off: words"));
  assert.deepEqual([last(short).answer_text, last(short).unfinished], ["Here is the short one.", false]);
  const written = await idle(await send("cut off: call"));
  assert.deepEqual([last(written).answer_text, readFileSync(join(work, "long.txt"), "utf8")], ["It is written.", "Short.\n"]);
  console.log("ok  an answer that was cut off is not taken for whole");
  console.log("ok  sessions on a plan that wait for a person do not keep others from starting");

  // Noise, so that it is as large as a screenshot can be. Nobody has to draw it.
  const chunk = (kind, data) => { const body = Buffer.concat([Buffer.from(kind), data]), ends = Buffer.alloc(8); ends.writeUInt32BE(data.length, 0); ends.writeUInt32BE(crc32(body), 4); return Buffer.concat([ends.subarray(0, 4), body, ends.subarray(4)]); };
  const files = ["one.png", "two.png", "three.png"].map((name) => {
    const path = join(home, name);
    writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", Buffer.from([0, 0, 8, 0, 0, 0, 8, 0, 8, 2, 0, 0, 0])), chunk("IDAT", randomBytes(7_500_000)), chunk("IEND", Buffer.alloc(0))]));
    return { path, name, picture: "image/png" };
  });
  const began = Date.now();
  for (const more of [opus, { provider: "chatgpt-plan", model: "luna" }]) {
    writeFileSync(join(makers, "codex.txt"), "ready");
    const page = last(await idle(await send("What is there?", { ...more, files })));
    assert.deepEqual([page.state, /I see 3 pictures/.test(page.answer_text)], ["done", true], `${more.provider}: ${page.error} ${page.answer_text}`);
  }
  console.log(`ok  large pictures reach a plan (${Date.now() - began} ms)`);
  writeFileSync(join(makers, "claude.txt"), "out");

  // Bots act by themselves. What reaches others waits for a while, and then the bot goes on without it.
  const publish = await send("run: git push https://127.0.0.1:9/nowhere fix", { folder: work }), dead = await send("stuck", { folder: work });
  await until("it asks", async () => (await talk(publish)).asks.length);
  await idle(dead);
  await order("set", { choice: "approvals", text: "ask" });
  // Older versions made a bot out of each such program. Those stay what they are, and nobody makes new ones.
  const elder = (id, provider) => { mkdirSync(join(home, "bots", id), { recursive: true }); writeFileSync(join(home, "bots", id, "bot.json"), JSON.stringify({ id, name: id === "elder-google" ? "Antigravity" : id, shape: "tile", job: "Works in one folder", provider, model: "own", made_ms: Date.now() })); return id; };
  assert.equal((await order("plan", { text: "google", choice: "chat" })).id, "bloody", "a chat with it is one of the bot that is open");
  const agent = elder("elder-google", "google-plan");
  assert.equal((await call("/api/do/send", { bot: agent, text: "read: a.txt", folder: "" })).status, 503, "it works nowhere before somebody chose a folder");
  assert.equal((await call("/api/do/agent-folder", { bot: agent, text: home })).status, 409, "nor where Bloody keeps its things");
  await order("agent-folder", { bot: agent, text: work });
  const whole = await send("edit: agent.txt true\nlie: other.txt words\ndo: echo hi", { bot: agent, folder: work });
  const wish = await asked(whole, agent);
  assert.deepEqual([wish.question.title, wish.question.yes], ["Run this command?", "Allow"]);
  await order("decide", { bot: agent, session: whole, number: wish.id, choice: "once" });
  assert.match(last(await idle(whole, agent)).answer_text, /I did/);
  assert.deepEqual((await talk(whole, agent)).changed.map((one) => [one.label, one.locked]).sort(), [["agent.txt", false], ["other.txt", true]]);
  assert.deepEqual((await order("undo", { bot: agent, session: whole })).left.length, 1);
  assert.deepEqual([existsSync(join(work, "agent.txt")), existsSync(join(work, "other.txt"))], [false, true]);
  rmSync(join(work, "other.txt"));
  // It reaches beyond its folder only with the tools of Bloody, and there Bloody asks.
  const box = mkdtempSync(join(tmpdir(), "bloody-notes-"));
  writeFileSync(join(box, "rent.md"), "# Rent\n\nThe rent is due on the third day of each month.\n");
  await order("place", { bot: agent, path: box, choice: "look" });
  const lent = await send(`mcp: search_notes {"query":"when is the rent due"}\nmcp: run_command {"command":"echo no > lent.txt"}`, { bot: agent, folder: work });
  const did = last(await idle(lent, agent));
  assert.match(JSON.stringify(did), /search_notes/);
  assert.match(did.answer_text, /I did mcp: search_notes/);
  assert(!existsSync(join(work, "lent.txt")), "it has only the tools that it was given");
  const gave = readFileSync(join(makers, "log.txt"), "utf8");
  assert.match(gave, /has list_files search_files search_notes read_file read_document read_skill search_sessions/);
  assert.match(gave, /third day/);
  // Without a turn that waits nothing is done.
  const late = spawnSync(program, ["carry-tools", box], { input: `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "search_notes", arguments: { query: "rent" } } })}\n`, encoding: "utf8", timeout: 20000 });
  assert.deepEqual([JSON.parse(late.stdout).result.isError, late.status], [true, 0]);
  rmSync(box, { recursive: true, force: true });
  // It has no instructions of ours in its own chats. A task from another bot comes with some, in front of it.
  assert.doesNotMatch(gave, /Another bot asks you/);
  // The folder is its own already, so nobody is asked.
  const handed = await send("ask: Antigravity read: a.txt", { folder: work });
  await idle(handed);
  const told = readFileSync(join(makers, "log.txt"), "utf8").slice(gave.length);
  assert.match(told, /hears 1: Another bot asks you for help.*read: a\.txt/);
  await order("delete-bot", { bot: agent });
  console.log("ok  Antigravity works as a bot of its own in one folder, asks, and Undo covers what is true");

  for (const [id, model] of [["opencode", "openrouter/some/model"], ["pi", "openrouter/some/model:high"], ["codex", "astra:high"], ["claude-code", "opus:high"]]) {
    const free = id === "opencode" || id === "pi", bots = (await get("home")).bots.length;
    if (id === "claude-code") writeFileSync(join(makers, "claude.txt"), "ready");
    await until(`${id} says that it is there`, async () => (await get("settings")).plans.find((one) => one.id === id).act === (free ? "use-as-it-is" : "chat"));
    if (free) {
      const early = last(await idle(await send("hi", { folder: work, terms: { works: { maker: id } } })));
      assert.deepEqual([early.state, early.answer_text], ["failed", ""], "it needs a yes to how it is set up");
      await order("plan", { text: id, choice: "use-as-it-is" });
    }
    const made = await order("plan", { text: id, choice: "chat" });
    assert.deepEqual([made.id === "bloody", (await get("home")).bots.length - bots], id === "claude-code" ? [false, 1] : [true, 0]);
    const bot = id === "claude-code" ? made.id : elder(`elder-${id}`, `${id}-program`);
    await order("agent-folder", { bot, text: work });
    await order("save-bot", { made: { ...(await get("home")).bots.find((one) => one.bot.id === bot).bot, model } });
    const did = await send("edit: whole.txt true\nhide: other.txt words\ndo: echo hi", { bot, folder: work });
    const wish = await asked(did, bot);
    assert.deepEqual([wish.question.title, wish.question.detail], ["Run this command?", "echo hi"]);
    await order("decide", { bot, session: did, number: wish.id, choice: "once" });
    assert.match(last(await idle(did, bot)).answer_text, /I did edit: whole.txt, did hide: other.txt, did do: echo/);
    assert.deepEqual((await talk(did, bot)).changed.map((one) => [one.label, one.locked]).sort(), [["other.txt", true], ["whole.txt", false]]);
    await order("undo", { bot, session: did });
    assert.deepEqual([existsSync(join(work, "whole.txt")), existsSync(join(work, "other.txt"))], [false, true]);
    rmSync(join(work, "other.txt"));
    await idle(await send("what do you know", { bot, session: did, folder: work }), bot);
    assert.match(last(await talk(did, bot)).answer_text, /I know 2 messages/);
    const log = readFileSync(join(makers, "log.txt"), "utf8");
    assert.match(log, { pi: /pi \d+ thinks high/, opencode: /opencode \d+ model openrouter\/some\/model/, codex: /codex \d+ thread\/start in \S.* with untrusted workspace-write model astra\n(.*\n)*codex \d+ thinks high/, "claude-code": /claude \d+ whole in \S.* mode default model opus high/ }[id]);
    await order("delete-bot", { bot });
  }
  console.log("ok  OpenCode and Pi work as they are set up, after a yes, and Codex and Claude Code with their plan. All ask before a command");

  // Chats of one bot with different programs, at the same time and next to one with its own model.
  const programs = ["codex", "opencode", "pi", "google"], sum = (await get("home")).bots.length;
  const rows = (await order("works", { bot: "bloody" })).works;
  assert.deepEqual(rows.filter((one) => one.can).map((one) => one.id), ["bloody", ...programs]);
  assert.match(rows.find((one) => one.id === "claude-code").why, /bot of its own/);
  const goes = (await order("goes", { bot: "bloody", terms: { works: { maker: "codex" } } })).goes.map((one) => one.text + one.to + one.rest);
  assert(goes.includes("The conversation goes to Codex, with your ChatGPT plan") && goes.some((line) => /^The instructions of/.test(line)), goes.join("\n"));
  const chats = await Promise.all([...programs, ""].map((maker) => send(maker ? `edit: by-${maker}.txt true` : "hello there", { folder: work, terms: { works: { maker } } })));
  const answers = await Promise.all(chats.map((one) => idle(one)));
  assert.deepEqual(answers.map((one) => one.agent?.runs ?? "Bloody"), ["Codex", "OpenCode", "Pi", "Antigravity", "Bloody"]);
  for (const [i, maker] of programs.entries()) { assert.match(last(answers[i]).answer_text, new RegExp(`did edit: by-${maker}.txt`)); await order("undo", { session: chats[i] }); assert(!existsSync(join(work, `by-${maker}.txt`)), "Undo takes it back"); }
  // Who works there stays, and the chat goes on where it was.
  await order("terms", { session: chats[0], terms: { works: { maker: "opencode" } } });
  await send("what do you know", { session: chats[0], folder: work });
  const still = await idle(chats[0]);
  assert.deepEqual([still.agent.runs, last(still).answer_text.split(" in ")[0]], ["Codex", "I know 2 messages"]);
  // It looks up what the bot noted down, unless the person left that out.
  await order("save-note", { bot: "bloody", choice: "Own", text: "The landlord is called Kvist" });
  for (const no_notes of [false, true]) assert.equal(/Kvist/.test(last(await idle(await send('use: search_notes {"query":"landlord"}', { folder: work, terms: { no_notes, works: { maker: "codex" } } }))).answer_text), !no_notes);
  assert.equal((await get("home")).bots.length, sum);
  console.log("ok  each chat of a bot can work with another program, and it stays the chat of that bot");

  await order("set", { choice: "approvals", text: "auto" });
  const over = last(await until("it goes on without the yes", async () => { const page = await talk(publish); return !page.busy && page; }, 45000));
  assert.deepEqual([over.state, over.late.length, over.late[0].question.detail], ["done", 1, "git push https://127.0.0.1:9/nowhere fix"]);
  assert((await get("home")).matters.some((one) => one.session === publish && one.ask), "it stands in the list");
  await order("decide", { session: publish, number: over.late[0].id, choice: "no" });
  assert.equal(last(await talk(publish)).late.length, 0);
  const dry = last(await talk(dead));
  assert(dry.unfinished && /got nowhere|nothing new|further/i.test(dry.error), `a bot that gets nowhere ends by itself: ${dry.state} ${dry.error}`);
  console.log("ok  a bot acts by itself, what reaches others waits without holding it up, and one that gets nowhere ends");

  writeFileSync(join(makers, "codex.txt"), "limit 2");
  const limited = await send("hi", { provider: "chatgpt-plan", model: "luna" });
  const halt = async () => last(await talk(limited)).halt;
  await idle(limited);
  assert.deepEqual([(await halt()).kind, (await halt()).back_ms > Date.now(), (await halt()).waits], ["limit", true, true], "it goes on without being asked");
  await order("later", { session: limited, choice: "off" });
  assert.equal((await halt()).waits, false);
  await order("later", { session: limited });
  assert.equal((await halt()).waits, true);
  writeFileSync(join(makers, "codex.txt"), "ready");

  writeFileSync(join(work, "server.mjs"), 'import { createServer } from "node:http"; const s = createServer((q, r) => r.end("hello")); s.listen(0, "127.0.0.1", () => console.log("Local: http://localhost:" + s.address().port));');
  const dev = await send('use: run_command {"stays":true,"command":"node server.mjs"}', { folder: work });
  await idle(dev);
  const [stay] = (await talk(dev)).stays, site = `http://127.0.0.1:${stay.ports[0]}/`;
  assert.deepEqual([stay.state, stay.command, await (await fetch(site)).text()], ["runs", "node server.mjs", "hello"], "it goes on after the turn");
  await order("stop-stay", { session: dev, choice: stay.id });
  await until("the command ends", async () => (await talk(dev)).stays[0].note === "Stopped");
  await assert.rejects(fetch(site));
  await order("stop-stay", { session: dev, choice: stay.id });
  assert.deepEqual((await talk(dev)).stays, []);
  console.log("ok  a server goes on after the turn that started it, until somebody stops it");

  const resumed = await until("the plan works again", async () => { const page = await talk(limited); return page.turns.length === 2 && !page.busy && page; }, 60000);
  assert.deepEqual([last(resumed).state, last(resumed).went], ["done", "Went on by itself once the plan worked again"]);
  console.log("ok  a used up plan says when it works again, and the run goes on by itself then");

  {
    // A plan with a key does not say when it works again. Nobody has to press anything, and nothing else ever pays for it.
    const later = async (session) => {
      const file = join(home, "goes_on.json"), all = JSON.parse(readFileSync(file, "utf8")), one = all.find((row) => row.session === session);
      assert.ok(one?.at_ms > Date.now() + 25 * 60000, "it looks again after half an hour");
      writeFileSync(file, JSON.stringify([...all.filter((row) => row !== one), { ...one, at_ms: Date.now() - 1000 }]));
      return until("it tries again", async () => { const page = await talk(session); return page.turns.length > 1 && !page.busy && page; }, 60000);
    };
    const change = (name, next) => { const file = join(home, name); writeFileSync(file, JSON.stringify(next(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}))); };
    // The address is a part of the name of a key.
    const connect = (key, address = own_services[0].address) => {
      change("keys.json", (all) => ({ ...all, [`own-1 ${address}`]: key }));
      change("config.json", (all) => ({ ...all, own_services: [{ ...own_services[0], address }] }));
    };
    const spend = async (words) => {
      connect(GO_KEY);
      go.percent = 100;
      const id = await send(words, { provider: "own-1", model: "m" });
      // Nobody looked at the page with the usage, so it asked there.
      const { state, halt } = last(await idle(id));
      assert.deepEqual([state, halt?.kind, halt?.waits], ["failed", "limit", true]);
      go.percent = 3;
      go.keys.length = 0;
      return id;
    };
    const comes = await spend("Sort the list");
    const back = await later(comes);
    assert.deepEqual([last(back).state, last(back).answer_text, go.keys], ["done", "It goes on.", [GO_KEY]]);
    for (const [key, address] of [[`${GO_KEY}-2`], [GO_KEY, own_services[0].address.replace("127.0.0.1", "localhost")]]) {
      const other = await spend("Sort the other list");
      connect(key, address);
      const kept = last(await later(other));
      assert.match(kept.error, /^Something else would pay/);
      assert.deepEqual([kept.state, go.keys], ["failed", []], "another key or address pays for nothing that it did not begin");
    }
    console.log("ok  a used up plan with a key goes on by itself, and only with the same key at the same address");
  }

  assert.equal((await call("/api/bots/bloody/sessions/no-such-session")).status, 404);
  // The HTTP library refuses an encoded slash before Bloody sees it.
  assert.equal((await call("/api/bots/bloody/sessions/..%2f..%2fconfig")).status, 400);
  assert(!readFileSync(join(home, "config.json"), "utf8").includes(token));
  console.log("ok  bad session names");

  const cut = await send("slow one two three four five six seven eight nine ten");
  await until("it answers", async () => (await talk(cut)).busy);
  await send("and this", { session: cut });
  await until("the message is written down", () => existsSync(join(home, "waiting.json")) && readFileSync(join(home, "waiting.json"), "utf8").includes("and this"));
  const open = await send("want: Which door? Left/Right");
  await asked(open);
  gateway.kill();
  await new Promise((done) => gateway.once("exit", done));
  begin();
  await until("the gateway starts again", () => /#\S+/.test(printed));
  const after = await until("the message is back", async () => { const page = await talk(cut); return page.queue.length && page; });
  assert.deepEqual([after.queue[0].text, after.queue[0].held, after.turns[0].state], ["and this", true, "cut"]);
  const went = await until("it goes on by itself", async () => { const page = await talk(cut); return page.turns.length === 2 && !page.busy && page; }, 60000);
  assert.deepEqual([last(went).went, went.queue.length], ["Went on by itself after Bloody was closed", 1]);
  assert((await get("home")).waiting.includes(cut));
  for (const [id, said] of [[open, "Left"], [left, "Thick"]]) {
    question = await asked(id);
    assert.equal(question.question.kind, "ask");
    assert.equal((await call("/api/do/decide", { session: id, number: question.id, choice: "once" })).status >= 400, true);
    await order("decide", { session: id, number: question.id, choice: "no", text: said });
    const page = await until("the answer is there", async () => { const now = await talk(id); return !now.busy && /Which/.test(last(now).text) && now; });
    assert.match(last(page).text, new RegExp(`Which (door|paper)\\? ${said}`));
  }
  assert.equal((await get("home")).matters.some((one) => one.session === left && one.ask), false);
  console.log("ok  questions are still open after a crash, and their answers go on from there");
  console.log("ok  a message that waited comes back after a crash, and is not sent by itself");
} finally {
  gateway.kill();
  plan.closeAllConnections();
  plan.close();
  model.kill();
  await pause(300);
  for (const folder of [home, work]) rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
}
