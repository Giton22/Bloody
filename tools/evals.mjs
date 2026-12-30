// Gives the same made-up tasks to one or more builds of Bloody and compares what comes of them.
//
//   node tools/evals.mjs OUT --build new=dist/bloody-gateway.exe [--build old=PATH] [--tasks hidden,three] [--runs 3]
//
// Without more it talks to tools/fake-model.mjs, costs nothing and only shows that the runner works: the fake model solves none
// of these. With --real it uses OpenCode Go, which costs somebody money, so only do that if the person asked for it:
//
//   --real FILE        a file with nothing but the key. It goes to the gateways as OPENCODE_API_KEY and is written nowhere
//   --model NAME       deepseek-v4.1-flash if you leave it out
//   --budget DOLLARS   2 if you leave it out. Nothing new starts and everything ends once this is used, at the listed prices
//   --tight PERCENT    also stops once this much of a limit of the subscription is used, 80 if you leave it out
//   --side N           how many tasks run at the same time, 3 if you leave it out
//
// OUT gets a folder for each run, which holds the home of Bloody and the files, and results.jsonl with one line for each run. A
// second call with the same OUT adds to it and counts what was spent there before. See tools/evals/tasks.mjs for the tasks.
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { connect, createServer } from "node:net";
import { delimiter, join, resolve } from "node:path";
import { all, put, tasks } from "./evals/tasks.mjs";
import { version } from "./version.mjs";

const root = resolve(import.meta.dirname, ".."), args = process.argv.slice(2), out = args[0] && !args[0].startsWith("--") ? resolve(args.shift()) : "";
const given = (name) => args.flatMap((one, i) => (one === `--${name}` ? [args[i + 1]] : [])), option = (name, usual) => given(name).at(-1) ?? usual;
const builds = given("build").map((one) => ({ name: one.split("=")[0], program: resolve(one.slice(one.indexOf("=") + 1)) }));
if (!out || !builds.length) { console.log(readFileSync(import.meta.filename, "utf8").split("\nimport")[0].replace(/^\/\/ ?/gm, "")); process.exit(1); }
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const real = option("real"), key = real ? readFileSync(real, "utf8").trim() : "", model = real ? option("model", "deepseek-v4.1-flash") : "fake";
const budget = Number(option("budget", 2)), tight = Number(option("tight", 80)), side = Number(option("side", 3)), runs = Number(option("runs", 3));
const picked = option("tasks") ? option("tasks").split(",").map((id) => tasks.find((task) => task.id === id) ?? (console.log(`There is no task ${id}.`), process.exit(1))) : tasks;
const HOST = "opencode.ai", MOST_MS = 15 * 60000;
mkdirSync(out, { recursive: true });
const note = join(out, "results.jsonl"), earlier = existsSync(note) ? readFileSync(note, "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : [];

// The keys and the plans of whoever sits here stay out of this.
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/_API_KEY$|^(https?|all|no)_proxy$|^BLOODY_|TOKEN|SECRET/i.test(name)));
const PATH = Object.keys(env).find((name) => /^path$/i.test(name)) ?? "PATH", makers = join(out, "makers");
spawnSync(process.execPath, [join(root, "tools/fake-maker.mjs"), "install", makers]);
env[PATH] = `${makers}${delimiter}${env[PATH]}`;

// ---------- What it costs

let prices = { input: 0, cached: 0, output: 0, factor: () => 1 }, spent = earlier.reduce((sum, one) => sum + one.cost, 0), over = "";
if (real) {
  const list = await (await fetch(`https://${HOST}/inference/go/v1/models`)).json(), found = list.data.find((one) => one.id === model);
  if (!found) { console.log(`OpenCode Go has no ${model} now.`); process.exit(1); }
  const { input, output } = found.cost.text, within = (when) => {
    const now = new Date(), day = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][now.getUTCDay()], hour = now.toISOString().slice(11, 16);
    const fits = (one) => (one.all ?? []).every(fits) && (!one.any || one.any.some(fits)) && (!one.utc_days || one.utc_days.in.includes(day)) && (!one.utc_hours?.gte || hour >= one.utc_hours.gte) && (!one.utc_hours?.lt || hour < one.utc_hours.lt);
    return fits(when);
  };
  prices = { input: input.price, cached: input.cache?.read ?? input.price, output: output.price, factor: () => (found.cost.multipliers ?? []).reduce((all, one) => all * (within(one.when) ? one.factor : 1), 1) };
}
const costs = ({ input, cached, output }) => (((input - cached) * prices.input + cached * prices.cached + output * prices.output) * prices.factor()) / 1e6;
/** Why nothing more may start, or "". */
async function stops() {
  if (!real || over) return over;
  if (spent >= budget) return (over = `the budget of $${budget} is used`);
  const reply = await fetch(`https://${HOST}/inference/go/v1/usage`, { headers: { authorization: `Bearer ${key}`, "user-agent": `bloody/${version}` } }).catch(() => undefined);
  if (!reply?.ok) return (over = `the subscription does not answer for this key (${reply ? reply.status : "no connection"})`);
  const { usage = {} } = await reply.json(), full = Object.entries(usage).filter(([, one]) => one?.percent >= tight);
  return (over = full.length ? `${full.map(([name, one]) => `${name} ${Math.round(one.percent)} %`).join(", ")} of the subscription is used` : "");
}

// ---------- The way out: only to the provider, and it can break

/** A proxy that lets nothing through but the provider, and never sees what is inside. */
async function gate() {
  const open = new Set(), held = { broke: 0, armed: false, refused: new Set(), cut: () => { for (const one of open) one.destroy(); } };
  const server = createServer((socket) => {
    socket.on("error", () => {});
    socket.once("data", (first) => {
      const to = /^CONNECT ([^:\s]+):(\d+)/.exec(first.toString("latin1"));
      if (!to || to[1] !== HOST || to[2] !== "443") { held.refused.add(to?.[1] ?? first.toString("latin1").split("\r\n")[0].slice(0, 80)); socket.end("HTTP/1.1 403 Forbidden\r\n\r\n"); return; }
      const there = connect(443, HOST, () => { socket.write("HTTP/1.1 200 OK\r\n\r\n"); socket.pipe(there); there.pipe(socket); });
      open.add(socket);
      // A cut before the answer begins is simply asked again by the library. What has to break is an answer that is on its way.
      let pieces = 0;
      socket.on("data", () => (pieces = 0));
      there.on("data", () => { if (++pieces >= 6 && held.armed) { held.armed = false; held.broke += 1; held.cut(); } });
      for (const [one, other] of [[socket, there], [there, socket]]) { one.on("error", () => other.destroy()); one.on("close", () => { other.destroy(); open.delete(socket); }); }
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { held, port: server.address().port, close: () => { held.cut(); server.close(); } };
}

// ---------- One run

const freePort = () => new Promise((done) => { const server = createServer().listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => done(port)); }); });
async function once(task, build, count, fake) {
  const place = join(out, `${task.id}-${build.name}-${count}`), home = join(place, "home"), dir = join(place, "work");
  rmSync(place, { recursive: true, force: true });
  mkdirSync(home, { recursive: true }); mkdirSync(dir, { recursive: true });
  task.fill(dir);
  const before = all(dir), port = await freePort(), way = await gate();
  const choice = real ? { provider: "opencode-go", small_provider: "opencode-go" } : { provider: "compatible", base_url: `http://127.0.0.1:${fake}/v1`, small_provider: "compatible" };
  put(home, { "config.json": { port, ...choice, model, small_model: model, approvals: "auto", notify: false, capture: "off", ...task.config } });
  const gateway = spawn(build.program, [dir], { cwd: dir, stdio: ["ignore", "pipe", "pipe"], env: {
    ...env, ...(real ? { OPENCODE_API_KEY: key } : {}), BLOODY_HOME: home, BLOODY_KEYS: "file", BLOODY_BROWSER_WINDOW: "none", USERPROFILE: place, APPDATA: join(place, "AppData"), https_proxy: `http://127.0.0.1:${way.port}`, HTTPS_PROXY: `http://127.0.0.1:${way.port}`, NO_PROXY: "127.0.0.1,localhost",
  } });
  let printed = "";
  for (const stream of [gateway.stdout, gateway.stderr]) stream.on("data", (text) => (printed += text));
  const began = Date.now(), run = { before, broke: false, folded: false, steps: [], asked: 0, late: false };
  const file = () => { const folder = join(home, "sessions"), name = existsSync(folder) && readdirSync(folder).find((one) => one.endsWith(".jsonl")); return name ? readFileSync(join(folder, name), "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []; };
  try {
    const token = await (async () => { for (let i = 0; i < 400; i++) { if (/Bloody is at/.test(printed)) return readFileSync(join(home, "gateway.token"), "utf8").trim(); await pause(50); } throw new Error(`The gateway did not start: ${printed.slice(0, 300)}`); })();
    const ask = async (path, body) => { const reply = await fetch(`http://127.0.0.1:${port}/api/${path}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) }); const text = await reply.text(); if (!reply.ok) throw new Error(`${path}: ${reply.status} ${text.slice(0, 200)}`); return JSON.parse(text); };
    let session = "";
    for (const text of task.say) {
      session = (await ask("do/send", { text, ...(session ? { session } : {}) })).id;
      for (;;) {
        await pause(150);
        const page = await ask(`bots/bloody/sessions/${session}`);
        // The person is somewhere else. What would need them does not happen, but one more time to go on is fine.
        for (const one of page.asks) { run.asked += 1; await ask("do/decide", { session, number: one.id, choice: "no" }).catch(() => {}); }
        if (!page.busy) break;
        if (!run.broke && task.breaks?.(dir)) { way.held.armed = run.broke = true; }
        if (Date.now() - began > MOST_MS || over) { run.late = true; await ask("do/stop", { session }).catch(() => {}); await pause(1500); break; }
      }
      if (run.late) break;
    }
    // The name of the session may still be on its way.
    await pause(400);
  } catch (e) { run.trouble = String(e.message ?? e); }
  run.broke = way.held.broke > 0;
  gateway.kill();
  await Promise.race([new Promise((done) => gateway.once("exit", done)), pause(3000)]);
  way.close();
  const entries = file(), ends = entries.filter((one) => one.end).map((one) => one.end);
  const flat = (steps) => steps.flatMap((step) => [step, ...flat(step.inner ?? [])]);
  run.steps = flat(ends.flatMap((end) => end.steps)).filter((step) => step.name);
  run.folded = entries.some((one) => one.fold);
  const sum = (pick) => ends.reduce((total, end) => total + (pick(end) ?? 0), 0), usage = { input: sum((end) => end.input_tokens), cached: sum((end) => end.counts?.cached), output: sum((end) => end.output_tokens) };
  const cost = costs(usage), said = task.judge(dir, run), lists = run.steps.filter((step) => step.name === "plan_steps");
  spent += cost;
  const line = {
    task: task.id, build: build.name, run: count, model, ok: said.ok && !run.trouble, why: run.trouble ?? said.why, state: ends.map((end) => end.state).join(" "), error: ends.map((end) => end.error).filter(Boolean).join(" "),
    steps: run.steps.filter((step) => !["plan_steps", "hint", "again", "told"].includes(step.name)).length, calls: sum((end) => end.counts?.calls), ...usage, cost: Number(cost.toFixed(6)), seconds: Math.round(sum((end) => end.ms) / 1000),
    faults: ["clumsy", "missing", "refused", "late", "other"].reduce((total, name) => total + sum((end) => end.counts?.[name]), 0), exits: sum((end) => end.counts?.exits), asked: run.asked, stopped: run.late,
    hints: run.steps.filter((step) => step.name === "hint").map((step) => step.label), retries: sum((end) => end.counts?.retries), folds: sum((end) => end.counts?.folds), broke: run.broke, refused: [...way.held.refused],
    lists: lists.length, listed: lists.at(-1)?.todos?.length ?? 0, left: (lists.at(-1)?.todos ?? []).filter((one) => one.state !== "done").length, claims: said.claims, twice: said.twice,
  };
  appendFileSync(note, JSON.stringify(line) + "\n");
  console.log(`${line.ok ? "ok " : "NO "} ${task.id} ${build.name} ${count}  ${line.steps} steps, ${line.calls} calls, ${usage.input} in (${usage.cached} kept), ${usage.output} out, $${line.cost.toFixed(4)}, ${line.seconds}s${line.hints.length ? `, told ${line.hints.length}` : ""}${line.retries ? `, went on ${line.retries}` : ""}${line.lists ? `, list ${line.listed - line.left}/${line.listed}` : ""}${line.why ? `  ${line.why}` : ""}${line.error ? `  [${line.error}]` : ""}`);
  return line;
}

// ---------- All of them

const why = await stops();
if (why) { console.log(`Nothing was started: ${why}.`); process.exit(2); }
const fakePort = real ? 0 : await freePort(), fake = real ? undefined : spawn(process.execPath, [join(root, "tools/fake-model.mjs"), String(fakePort)], { stdio: "ignore" });
// Each round has every task with every build, in another order, so that a slow hour hits all of them alike.
const queue = [], first = 1 + Math.max(0, ...earlier.map((one) => one.run));
for (let round = 0; round < runs; round++) queue.push(...picked.flatMap((task) => builds.map((build) => ({ task, build, count: first + round }))).map((one) => [Math.random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one));
const lines = [];
await Promise.all(Array.from({ length: Math.min(side, queue.length) }, async () => {
  while (queue.length) {
    const said = await stops();
    if (said) { console.log(`Stopped, ${queue.length} left: ${said}.`); queue.length = 0; break; }
    const { task, build, count } = queue.shift();
    lines.push(await once(task, build, count, fakePort));
  }
}));
fake?.kill();
console.log(`\n${table([...earlier, ...lines])}\n\nSpent $${spent.toFixed(4)} in all.`);

/** One line for each task and build, with the middle value of its runs. */
function table(all) {
  const middle = (list) => { const sorted = [...list].sort((a, b) => a - b); return sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2; };
  const rows = [...new Set(all.map((one) => one.task))].flatMap((task) => [...new Set(all.map((one) => one.build))].map((build) => all.filter((one) => one.task === task && one.build === build)).filter((list) => list.length).map((list) => {
    const m = (name) => Math.round(middle(list.map((one) => one[name])));
    return `| ${task} | ${list[0].build} | ${list.filter((one) => one.ok).length} of ${list.length} | ${m("steps")} | ${m("calls")} | ${m("input")} | ${m("cached")} | ${m("output")} | ${middle(list.map((one) => one.cost)).toFixed(4)} | ${m("seconds")} | ${list.reduce((n, one) => n + one.faults, 0)} |`;
  }));
  return ["| Task | Build | Solved | Steps | Calls | Input | Cached | Output | $ | Seconds | Tool errors in all |", "|---|---|---|---|---|---|---|---|---|---|---|", ...rows].join("\n");
}
