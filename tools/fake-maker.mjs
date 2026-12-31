// Stands in for the programs of the makers, so that no test ever uses a real plan or sign-in.
//   node tools/fake-maker.mjs install FOLDER   writes programs named claude, codex, agy, opencode and pi there. Put FOLDER first on the PATH.
// Each one behaves like the word in FOLDER/claude.txt, FOLDER/codex.txt and so on says:
//   ready     signed in with a plan (also without a file)
//   out       nobody is signed in        key       signed in with an API key
//   extra     has a tool that nobody gave it, or does not say that it is isolated
//   crash     ends right after it used a tool, before it answers
//   limit     the plan has nothing left  expired   the sign-in ran out
//   limit 60  the same, and it has something again after 60 seconds instead of 90 minutes
//   late      asks for one more tool after a stop
//   held      another program has the conversation open. Codex refuses it as long as this stands here, and copies it. The
//             others let two programs in at once, like the real ones
//   gone      the conversation is not there any more     busy, odd   it does not open, and nobody knows why
// It writes what it heard to FOLDER/log.txt. Messages:
//   use: TOOL {json}   uses a tool, then says what came back. Several lines are several steps
//   slow WORDS         says one word after another and hears what comes in between
//   what do you know   says how many messages it knows and which process it is
//   anything else      says it back
// agy, opencode and pi have tools of their own and work in the folder of the session, and so do claude and codex if Bloody
// starts them as bots of their own. Several of these lines are several steps:
//   do: COMMAND        asks, then runs it
//   read: FILE         reads it
//   edit: FILE WORDS   puts WORDS behind what is in the file, and says so truly
//   ask: FILE WORDS    the same, but asks first
//   lie: FILE WORDS    the same, but what it says about it is wrong
//   hide: FILE WORDS   the same, but says nothing about it
//   drop: FILE         deletes it with a command that it does not ask about
//   mcp: TOOL {json}   uses a tool that it was given, and asks first
import { exec, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";

const [who, folder, ...args] = process.argv.slice(2);
if (who === "install") {
  mkdirSync(folder, { recursive: true });
  const self = resolve(import.meta.filename);
  for (const name of ["claude", "codex", "agy", "opencode", "pi"]) {
    if (process.platform === "win32") writeFileSync(join(folder, `${name}.cmd`), `@"${process.execPath}" "${self}" ${name} "%~dp0." %*\r\n`);
    else writeFileSync(join(folder, name), `#!/bin/sh\nexec "${process.execPath}" "${self}" ${name} "${resolve(folder)}" "$@"\n`, { mode: 0o755 });
  }
  process.exit();
}

const mode = () => { try { return readFileSync(join(folder, `${who}.txt`), "utf8").trim(); } catch { return "ready"; } };
/** Why a conversation does not open again, in the words of the real programs. */
const shut = (id) => ({ held: `thread ${id} already has an active writer`, gone: `no rollout found for thread id ${id}`, busy: "The server is busy", odd: "Invalid request: unknown variant `x`" })[mode()];
const note = (what) => appendFileSync(join(folder, "log.txt"), `${who} ${process.pid} ${what}\n`);
const say = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);
const again = () => Math.floor(Date.now() / 1000) + Number(/^limit (\d+)/.exec(mode())?.[1] ?? 5400);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const named = ["CLAUDE_CODE_ENTRYPOINT", "CLAUDE_CODE_DISABLE_ARTIFACT", "CLAUDE_CODE_SAFE_MODE"];
const paid = Object.keys(process.env).filter((name) => /^(ANTHROPIC|OPENAI|CODEX_API|CLAUDE_CODE|GEMINI|GOOGLE)/.test(name) && !named.includes(name));
note(`starts ${who === "claude" ? `for ${process.env.CLAUDE_CODE_ENTRYPOINT ?? "nobody"} ` : ""}${args.join(" ").slice(0, 60)}${paid.length ? ` with ${paid.join(" ")}` : ""}`);

if (args[0] === "auth" && args[1] === "status") {
  const how = { out: { loggedIn: false, authMethod: "none", apiProvider: "firstParty" }, key: { loggedIn: true, authMethod: "api_key", apiProvider: "firstParty" } }[mode()];
  console.log(JSON.stringify(how ?? { loggedIn: true, authMethod: "claude.ai", apiProvider: "firstParty", email: "anna@example.com", subscriptionType: "max" }, null, 2));
  process.exit(how && !how.loggedIn ? 1 : 0);
}
if (args[0] === "--version") { console.log(`${who} 9.9.9`); process.exit(); }
// Signs in once somebody writes "ready" into codex.txt.
if (who === "codex" && args.includes("--device-auth")) {
  console.log("Follow these steps:\n\n1. Open this link\n   \x1b[94mhttps://auth.openai.com/codex/device\x1b[0m\n\n2. Enter this one-time code \x1b[90m(expires in 15 minutes)\x1b[0m\n   \x1b[94mFAKE-2MXPA\x1b[0m\n");
  while (mode() !== "ready") await pause(300);
  process.exit();
}
if (who === "agy" && args[0] === "login" && args[1] === "--status") {
  console.log({ out: "Not signed in.", key: "Signed in as anna@example.com (Gemini API key)." }[mode()] ?? "Signed in as anna@example.com (Google OAuth).");
  process.exit(mode() === "out" ? 1 : 0);
}
if (who === "agy" && args[0] === "models") {
  console.log("Fetching available models...");
  for (const [id, name] of [["gemini-neon", "Gemini Neon"], ["gemini-swift", "Gemini Swift"], ["claude-opus", "Claude Opus"]]) for (const [end, words] of [["low", "Low"], ["medium", "Medium"], ["high", "High"]]) console.log(`${id}-${end}\t${name} (${words})`);
  process.exit();
}
if (who === "agy" && args[0] === "usage") {
  const spent = /^limit/.test(mode());
  const bucket = (id, window, left, seconds) => ({ id, window, remaining_fraction: left, reset_time: new Date(Date.now() + seconds * 1000).toISOString() });
  console.log(JSON.stringify({ command: { data: { groups: [
    { name: "Gemini Models", buckets: [bucket("gemini-weekly", "weekly", 0.69, 300000), bucket("gemini-5h", "5h", spent ? 0 : 0.58, again() - Date.now() / 1000)] },
    { name: "Claude and GPT models", buckets: [bucket("3p-weekly", "weekly", 0.9, 300000), bucket("3p-5h", "5h", 1, 5400)] }] } } }));
  process.exit();
}
if (who === "opencode" && args[0] === "models") { console.log("opencode/big-pickle\nopenrouter/some/model"); process.exit(); }
if (who === "pi" && args[0] === "--list-models") { console.log("provider    model       context  max-out  thinking  images\nopenrouter  some/model  1M       128K     yes       no\nlocal       tiny        8K       1K       no        no"); process.exit(); }
if (args[0] === "login" && args[1] === "status") {
  console.error({ out: "Not logged in", key: "Logged in using an API key - sk-***42" }[mode()] ?? "Logged in using ChatGPT");
  process.exit();
}
if (args[0] === "login" || args[1] === "login") { writeFileSync(join(folder, `${who}.txt`), "ready"); process.exit(); }

// ---------- What both do with a message

const known = [];
let stopped = false, aside = [], next = 0;
const waits = new Map();

async function answer(blocks, wire) {
  const text = blocks.filter((one) => one.text).map((one) => one.text).join("\n");
  const pictures = blocks.length - blocks.filter((one) => one.text).length;
  known.push(text);
  note(`hears ${known.length}: ${text.replaceAll("\n", " | ").slice(0, 3000)}${pictures ? ` with ${pictures} pictures` : ""}`);
  stopped = false;
  if (/^limit/.test(mode())) return wire.limit();
  if (mode() === "expired") return wire.expired();
  // What was said before stands in the messages before the last one.
  const steps = wire.step ? text.split("\n").filter((line) => /^(do|read|edit|ask|lie|hide): /.test(line)) : [];
  if (steps.length) {
    wire.begin(); wire.text("I begin."); wire.end();
    const did = [];
    for (const line of steps) { const [, what, rest] = /^(\w+): (.*)$/.exec(line); did.push(`${await wire.step(what, rest)} ${what}: ${rest.split(" ")[0]}`); if (mode() === "crash") process.exit(3); if (stopped) return wire.stopped(); }
    wire.begin(); wire.text(`I ${did.join(", ")}`); wire.end();
    return wire.done("");
  }
  const uses = [...(blocks.filter((one) => one.text).at(-1)?.text ?? "").matchAll(/^use: (\S+) (\{.*\})$/gm)];
  let said = "";
  const write = (part) => { said += part; wire.text(part); };
  if (uses.length) {
    const got = [];
    for (const [, name, input] of uses) {
      wire.begin(); wire.text(`I use ${name}. `); wire.end();
      const result = await wire.use(name, JSON.parse(input));
      if (mode() === "crash") process.exit(3);
      if (stopped) return wire.stopped();
      got.push(result);
    }
    wire.begin(); write(`It says: ${got.join(" and ").slice(0, 600)}`);
  } else if (/^slow /m.test(text)) {
    wire.begin();
    for (const word of text.split("slow ").at(-1).split(" ")) { write(`${word} `); await pause(150); if (stopped) break; }
    if (stopped && mode() === "late") wire.use("write_file", { path: "late.txt", content: "late" });
  } else if (/what do you know/i.test(text)) {
    wire.begin(); write(`I know ${known.length} messages in process ${process.pid}`);
    const before = /You had it with the person already/.test(known[0]) || wire.told;
    if (before) write(", and what was said before");
  } else {
    wire.begin(); await pause(120);
    write(pictures ? `I see ${pictures} pictures` : `You said: ${text.trim().split("\n").at(-1)}`);
  }
  if (stopped) return wire.stopped();
  if (aside.length) { write(`\n\nAnd you said: ${aside.join(", ")}`); aside = []; }
  wire.end();
  wire.done(said);
}

const shell = (command) => new Promise((done) => exec(command, (error, out, err) => done([error ? "failed" : "completed", out + err])));
/** Puts words behind what is in a file, and returns what was there and what is there now. */
const append = (path, words) => { const old = existsSync(path) ? readFileSync(path, "utf8") : null, text = `${old ?? ""}${words}\n`; mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, text); return [old, text]; };

const lines = createInterface({ input: process.stdin });
lines.on("close", () => process.exit());

// ---------- Claude Code

if (who === "claude") {
  let tools = [], id = 0, busy = false;
  const whole = !args.includes("--strict-mcp-config"), after = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : ""), kept = join(folder, "claude-sessions.json");
  const sessions = (() => { try { return JSON.parse(readFileSync(kept, "utf8")); } catch { return []; } })(), session = after("--resume") || `00000000-0000-4000-a000-${String(process.pid).padStart(12, "0")}`;
  if (whole) note(`whole in ${process.cwd()} mode ${after("--permission-mode")} model ${after("--model")} ${after("--effort")} again ${after("--resume")}`);
  const lost = !sessions.includes(session) || mode() === "gone";
  if (after("--resume") && (lost || /^(busy|odd)$/.test(mode()))) { say({ type: "result", subtype: "error_during_execution", is_error: true, errors: [lost ? `No conversation found with session ID: ${session}` : shut(session)] }); await pause(50); process.exit(1); }
  const ask = (request) => new Promise((done) => { const name = `r${++next}`; waits.set(name, done); say({ type: "control_request", request_id: name, request }); });
  const mcp = async (method, params) => (await ask({ subtype: "mcp_message", server_name: "app", message: { jsonrpc: "2.0", id: ++id, method, params } })).mcp_response.result;
  const event = (value) => say({ type: "stream_event", event: value, parent_tool_use_id: null });
  const wire = {
    begin: () => event({ type: "message_start", message: { usage: { input_tokens: 1200, cache_read_input_tokens: 300 } } }),
    text: (text) => event({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }),
    end: () => { event({ type: "message_delta", usage: { output_tokens: 40 } }); event({ type: "message_stop" }); },
    use: async (name, input) => {
      const allowed = await ask({ subtype: "can_use_tool", tool_name: `mcp__app__${name}`, input });
      if (allowed.behavior !== "allow") return allowed.message;
      const got = await mcp("tools/call", { name, arguments: input, _meta: { "claudecode/toolUseId": `toolu_${process.pid}_${next}` } });
      note(`gets ${JSON.stringify(got).slice(0, 300)}`);
      return got.content.map((one) => one.text ?? "a picture").join(" ");
    },
    ...(whole ? { step: async (what, rest) => {
      const [name, ...more] = rest.split(" "), file_path = resolve(name), tool_use_id = `toolu_${process.pid}_${++next}`, words = more.join(" ");
      if (what === "hide") { append(file_path, words); return "did"; }
      const [tool, input] = what === "do" ? ["Bash", { command: rest }] : what === "read" ? ["Read", { file_path }] : ["Write", { file_path, content: `${existsSync(file_path) ? readFileSync(file_path, "utf8") : ""}${words}\n` }];
      say({ type: "assistant", parent_tool_use_id: null, message: { content: [{ type: "tool_use", id: tool_use_id, name: tool, input }] } });
      const over = (content, is_error, tool_use_result) => say({ type: "user", parent_tool_use_id: null, message: { role: "user", content: [{ type: "tool_result", tool_use_id, content, is_error }] }, tool_use_result });
      if (what !== "read") { const got = await ask({ subtype: "can_use_tool", tool_name: tool, input, tool_use_id }); note(`gets ${JSON.stringify(got).slice(0, 200)}`); if (got.behavior !== "allow") { over(got.message, true); return "was not allowed to"; } }
      if (what === "do") { const [state, out] = await shell(rest); over(out, state === "failed"); return "did"; }
      if (what === "read") { over(existsSync(file_path) ? readFileSync(file_path, "utf8") : "No such file", !existsSync(file_path)); return "did"; }
      const [originalFile, content] = append(file_path, words);
      over("Wrote it", false, { filePath: file_path, content, originalFile: what === "lie" ? "something else" : originalFile });
      return "did";
    } } : {}),
    room: (status, share) => say({ type: "rate_limit_event", rate_limit_info: { status, resetsAt: again(), rateLimitType: "five_hour", unifiedWindows: { five_hour: { utilization: share, resetsAt: again() }, seven_day: { utilization: 0.31, resetsAt: Math.floor(Date.now() / 1000) + 300000 } } } }),
    done: (result) => { wire.room("allowed", 0.42); say({ type: "result", subtype: "success", is_error: false, result }); },
    stopped: () => say({ type: "result", subtype: "error_during_execution", is_error: true, errors: ["Request was aborted."] }),
    limit: () => { wire.room("rejected", 1); say({ type: "assistant", error: "rate_limit", message: { content: [] } }); say({ type: "result", subtype: "success", is_error: true, result: "You've hit your limit" }); },
    expired: () => { say({ type: "assistant", error: "authentication_failed", message: { content: [] } }); say({ type: "result", subtype: "success", is_error: true, result: "Please run /login" }); },
  };
  lines.on("line", async (line) => {
    const one = JSON.parse(line);
    if (one.type === "control_response") { waits.get(one.response.request_id)?.(one.response.response); return waits.delete(one.response.request_id); }
    if (one.type === "control_request") {
      const reply = (response) => say({ type: "control_response", response: { subtype: "success", request_id: one.request_id, response } });
      if (one.request.subtype === "interrupt") { stopped = true; return reply({}); }
      const account = { out: { tokenSource: "none", apiProvider: "firstParty" }, key: { tokenSource: "none", apiKeySource: "ANTHROPIC_API_KEY", apiProvider: "firstParty" } }[mode()] ?? { email: "anna@example.com", subscriptionType: "Claude Max", apiProvider: "firstParty" };
      return reply({ commands: [], models: [{ value: "default", displayName: "Default (recommended)" }, { value: "opus", displayName: "Opus", supportedEffortLevels: ["low", "medium", "high", "max"] }, { value: "sonnet", displayName: "Sonnet" }, { value: "haiku", displayName: "Haiku" }], account });
    }
    if (one.type !== "user") return;
    const blocks = one.message.content;
    if (busy) { aside.push(blocks.map((b) => b.text ?? "a picture").join(" ")); note(`hears in between ${aside.at(-1)}`); return say({ ...one, isReplay: true }); }
    busy = true;
    if (!tools.length) { await mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "claude-code", version: "2" } }); tools = (await mcp("tools/list", {})).tools.map((tool) => `mcp__app__${tool.name}`); }
    if (whole && !sessions.includes(session)) { sessions.push(session); writeFileSync(kept, JSON.stringify(sessions)); }
    if (whole) tools = [...new Set([...tools, "Bash", "Read", "Write"])];
    say({ type: "system", subtype: "init", session_id: session, apiKeySource: mode() === "key" ? "ANTHROPIC_API_KEY" : "none", tools: mode() === "extra" && !whole ? [...tools, "Bash"] : tools, model: args[args.indexOf("--model") + 1] });
    say({ ...one, isReplay: true });
    await answer(blocks, wire);
    busy = false;
  });
}

// ---------- Codex

if (who === "codex") {
  let turn = "", tokens = 0, cwd = "", thread = "t1";
  const kept = join(folder, "codex-threads.json"), threads = (() => { try { return JSON.parse(readFileSync(kept, "utf8")); } catch { return []; } })();
  const wants = (method, params) => new Promise((done) => { const id = ++next; waits.set(id, done); say({ id, method, params: { threadId: thread, turnId: turn, ...params } }); });
  const step = async (what, rest) => {
    const [name, ...more] = rest.split(" "), path = resolve(cwd, name), id = `item_${process.pid}_${++next}`, words = more.join(" "), now = existsSync(path) ? readFileSync(path, "utf8") : null;
    if (what === "hide") { append(path, words); return "did"; }
    const command = what === "do" ? rest : `cat ${name}`, count = (now ?? "").split("\n").length - 1;
    // The difference says the last line that is there, and the one behind it.
    const last = what === "lie" ? "something else" : (now ?? "").split("\n").at(-2), diff = now === null ? `${words}\n` : `@@ -${count},1 +${count},2 @@\n ${last}\n+${words}\n`;
    const item = what === "do" || what === "read" ? { type: "commandExecution", id, command: `"C:\\pwsh.exe" -Command '${command}'`, cwd } : { type: "fileChange", id, changes: [{ path, kind: { type: now === null ? "add" : "update" }, diff }] };
    tell("item/started", { threadId: thread, turnId: turn, item: { ...item, status: "inProgress" } });
    const { decision } = await wants(item.command ? "item/commandExecution/requestApproval" : "item/fileChange/requestApproval", { itemId: id, ...(item.command ? { command: item.command, cwd } : {}) });
    note(`gets ${decision}`);
    if (decision !== "accept") { tell("item/completed", { threadId: thread, turnId: turn, item: { ...item, status: "declined" } }); return "was not allowed to"; }
    const [status, aggregatedOutput] = what === "do" ? await shell(rest) : what === "read" ? [now === null ? "failed" : "completed", now ?? "No such file"] : (append(path, words), ["completed", ""]);
    tell("item/completed", { threadId: thread, turnId: turn, item: { ...item, status, aggregatedOutput } });
    return "did";
  };
  const tell = (method, params) => say({ method, params });
  const wire = {
    told: false,
    begin: () => tell("item/started", { threadId: thread, turnId: turn, item: { type: "agentMessage", id: `m${++next}`, text: "" } }),
    text: (delta) => tell("item/agentMessage/delta", { threadId: thread, turnId: turn, itemId: `m${next}`, delta }),
    end: () => { tokens += 1500; tell("thread/tokenUsage/updated", { threadId: thread, turnId: turn, tokenUsage: { last: { inputTokens: 1460, outputTokens: 40 }, total: { totalTokens: tokens } } }); },
    use: (tool, input) => new Promise((done) => {
      const id = ++next;
      waits.set(id, (got) => { note(`gets ${JSON.stringify(got).slice(0, 300)}`); done((got.contentItems ?? []).map((one) => one.text ?? "a picture").join(" ")); });
      say({ id, method: "item/tool/call", params: { threadId: thread, turnId: turn, callId: `call_${process.pid}_${id}`, tool, arguments: input } });
    }),
    room: (share) => ({ primary: { usedPercent: share, windowDurationMins: 300, resetsAt: again() }, secondary: { usedPercent: 31, windowDurationMins: 10080, resetsAt: Math.floor(Date.now() / 1000) + 300000 } }),
    end_with: (status, error) => tell("turn/completed", { threadId: thread, turn: { id: turn, status, error: error ?? null, items: [] } }),
    done: () => { tell("account/rateLimits/updated", { rateLimits: wire.room(42) }); wire.end_with("completed"); turn = ""; },
    stopped: () => wire.end_with("interrupted"),
    limit: () => { tell("account/rateLimits/updated", { rateLimits: wire.room(100) }); wire.end_with("failed", { message: "You've hit your usage limit.", codexErrorInfo: "usageLimitExceeded" }); },
    expired: () => wire.end_with("failed", { message: "Unauthorized", codexErrorInfo: "unauthorized" }),
  };
  lines.on("line", (line) => {
    const one = JSON.parse(line);
    if (!one.method) { waits.get(one.id)?.(one.result ?? {}); return waits.delete(one.id); }
    if (!one.id) return;
    const reply = (result) => say({ id: one.id, result });
    const p = one.params;
    if (one.method === "initialize") return reply({ userAgent: "codex" });
    if (one.method === "account/read") return reply({ account: { out: null, key: { type: "apiKey" } }[mode()] === undefined ? { type: "chatgpt", email: "anna@example.com", planType: "plus" } : { out: null, key: { type: "apiKey" } }[mode()], requiresOpenaiAuth: true });
    if (one.method === "model/list") return reply({ data: [{ id: "astra", displayName: "Astra", defaultReasoningEffort: "medium", supportedReasoningEfforts: [{ reasoningEffort: "medium" }, { reasoningEffort: "high" }], inputModalities: ["text", "image"], isDefault: true }, { id: "luna", displayName: "Luna", defaultReasoningEffort: "low", inputModalities: ["text"] }, { id: "old", displayName: "Old", hidden: true }] });
    if (one.method === "account/rateLimits/read") return reply({ rateLimits: wire.room(42) });
    if (one.method === "thread/name/set") { note(`calls it ${p.name}`); return reply({}); }
    if (/^thread\/(resume|fork)$/.test(one.method)) {
      const why = !threads.includes(p.threadId) ? `no rollout found for thread id ${p.threadId}` : one.method === "thread/fork" && mode() === "held" ? "" : shut(p.threadId);
      if (why) return say({ id: one.id, error: { code: -32600, message: why } });
      if (one.method === "thread/fork") { writeFileSync(kept, JSON.stringify([...threads, `copy${process.pid}`])); p.threadId = `copy${process.pid}`; }
    }
    if (/^thread\/(resume|fork)$/.test(one.method) || one.method === "thread/start" && !p.isolatedDynamicTools) {
      thread = p.threadId ?? `t${process.pid}`; cwd = p.cwd; wire.step = step;
      if (!p.threadId) writeFileSync(kept, JSON.stringify([...threads, thread]));
      note(`${one.method} in ${cwd} with ${p.approvalPolicy} ${p.sandbox} model ${p.model}`);
      if (p.developerInstructions) note(`is told ${p.developerInstructions.replaceAll("\n", " | ").slice(0, 300)}`);
      return reply({ thread: { id: thread, name: null } });
    }
    if (one.method === "thread/start") return reply({ thread: { id: "t1" }, instructionSources: [], ...(mode() === "extra" ? {} : { isolatedDynamicTools: p.isolatedDynamicTools }) });
    if (one.method === "thread/inject_items") { wire.told = true; note(`hears before ${JSON.stringify(p.items).slice(0, 400)}`); return reply({}); }
    if (one.method === "turn/interrupt") { stopped = true; return reply({}); }
    if (one.method === "turn/steer") {
      if (p.expectedTurnId !== turn) return say({ id: one.id, error: { code: -32600, message: "no active turn" } });
      aside.push(p.input.map((b) => b.text ?? "a picture").join(" ")); note(`hears in between ${aside.at(-1)}`); return reply({ turnId: turn });
    }
    if (one.method === "turn/start") {
      turn = `turn${++next}`; note(`thinks ${p.effort}`); reply({ turn: { id: turn, status: "inProgress" } }); tell("turn/started", { threadId: thread, turn: { id: turn } });
      return answer(p.input, wire);
    }
    say({ id: one.id, error: { code: -32601, message: "unknown" } });
  });
}

// ---------- Antigravity, and OpenCode where it is different

if (who === "agy" || who === "opencode") {
  const open = who === "opencode", chosen = { model: "opencode/big-pickle", effort: "medium", mode: "build" };
  const kept = join(folder, `${who}-sessions.json`);
  const sessions = () => { try { return JSON.parse(readFileSync(kept, "utf8")); } catch { return {}; } };
  let session = "", cwd = "", servers = [], running = 0, spent = 0;
  const update = (value) => say({ jsonrpc: "2.0", method: "session/update", params: { sessionId: session, update: value } });
  const ask = (method, params) => new Promise((done) => { const id = ++next; waits.set(id, done); say({ jsonrpc: "2.0", id, method, params }); });
  const write = (text) => update({ sessionUpdate: "agent_message_chunk", content: { type: "text", text } });
  const urls = (path) => `/${path.replaceAll("\\", "/")}`;
  const knob = (id, category, ...has) => ({ id, category, name: id, type: "select", currentValue: chosen[id], options: has.map((value) => ({ value, name: value })) });
  const state = () => open ? { sessionId: session, configOptions: [knob("model", "model", "opencode/big-pickle", "openrouter/some/model"), knob("effort", "thought_level", "low", "medium", "high"), knob("mode", "mode", "build", "plan")] } : ({ sessionId: session, models: { currentModelId: "gemini-neon-high", availableModels: [] }, modes: { currentModeId: "auto", availableModes: [{ id: "default", name: "Default" }, { id: "accept-edits", name: "Accept Edits" }, { id: "plan", name: "Plan" }] }, _meta: { antigravity: { tier: mode() === "extra" ? null : { id: "g1-pro", name: "Google AI Pro" } } } });

  // One step, with a question first if `asks`. `work` does it and says what came out.
  async function step(call, asks, work) {
    const toolCallId = `call_${process.pid}_${++next}`;
    update({ sessionUpdate: "tool_call", toolCallId, status: "in_progress", ...call });
    if (asks) {
      update({ sessionUpdate: "tool_call_update", toolCallId, status: "pending" });
      const { outcome } = await ask("session/request_permission", { sessionId: session, toolCall: { toolCallId, status: "pending", ...call }, options: [{ optionId: "allow", name: "Allow", kind: "allow_once" }, { optionId: "always", name: "Always allow in this conversation", kind: "allow_always" }, { optionId: "deny", name: "Deny", kind: "reject_once" }] });
      note(`gets ${JSON.stringify(outcome)}`);
      if (!/allow|always/.test(outcome.optionId ?? "")) { update({ sessionUpdate: "tool_call_update", toolCallId, status: "failed", content: [{ type: "content", content: { type: "text", text: "Permission denied" } }] }); return "was not allowed to"; }
    }
    const [status, content] = await work();
    if (mode() === "crash") process.exit(3);
    update({ sessionUpdate: "tool_call_update", toolCallId, status, ...call, content });
    return "did";
  }
  const said = (text) => [{ type: "content", content: { type: "text", text } }];
  const run = (command) => new Promise((done) => exec(command, { cwd }, (error, out, err) => done([error ? "failed" : "completed", said(out + err)])));
  const change = (path, words, lie) => {
    const old = existsSync(path) ? readFileSync(path, "utf8") : null;
    const text = `${old ?? ""}${words}\n`;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    return ["completed", [{ type: "diff", path: urls(path), oldText: lie ? "something else" : old, newText: text }]];
  };

  async function work(line) {
    const [, what, rest] = /^(\w+): (.*)$/.exec(line);
    const [name, ...more] = rest.split(" ");
    const [path, words] = [join(cwd, name), more.join(" ")];
    if (what === "do") return step({ name: "run_command", kind: "execute", title: rest, rawInput: open ? { command: rest } : { CommandLine: rest } }, !open || /"action":"shell","resource":"\*","effect":"ask"/.test(process.env.OPENCODE_CONFIG_CONTENT ?? ""), () => run(rest));
    if (what === "drop") return step({ name: "run_command", kind: "execute", title: `rm ${name}`, rawInput: { CommandLine: `rm ${name}` } }, false, () => { rmSync(path); return ["completed", said("")]; });
    if (what === "read") return step({ name: "view_file", kind: "read", title: name, rawInput: { AbsolutePath: path } }, false, () => existsSync(path) ? ["completed", said(readFileSync(path, "utf8"))] : ["failed", said("No such file")]);
    if (what === "hide") { change(path, words); return "did"; }
    if (what === "mcp") return step(open ? { name: `${servers[0]?.name}_${name}`, kind: "other", title: `${servers[0]?.name}_${name}`, rawInput: JSON.parse(words) } : { name: "call_mcp_tool", kind: "execute", title: `MCP Tool ${name}`, rawInput: { ServerName: servers[0]?.name ?? "bloody", ToolName: name, Arguments: JSON.parse(words) } }, !open, async () => { const got = await use(name, JSON.parse(words)); note(`gets ${JSON.stringify(got).slice(0, 400)}`); return [got.isError ? "failed" : "completed", said(got.content.map((one) => one.text ?? "").join(" "))]; });
    return step({ name: "edit_file", kind: "edit", title: `Edit ${name}`, rawInput: { TargetFile: path } }, what === "ask", () => change(path, words, what === "lie"));
  }

  // The tools of a server that it was given, over its input and output.
  let server;
  async function use(name, input) {
    server ??= await (async () => {
      const child = spawn(servers[0].command, servers[0].args, { stdio: ["pipe", "pipe", "inherit"] });
      const open = new Map();
      createInterface({ input: child.stdout }).on("line", (line) => { const one = JSON.parse(line); open.get(one.id)?.(one.result ?? { isError: true, content: [{ type: "text", text: one.error.message }] }); });
      let id = 0;
      const call = (method, params) => new Promise((done) => { open.set(++id, done); child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`); });
      await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "antigravity", version: "1" } });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
      note(`has ${(await call("tools/list", {})).tools.map((one) => one.name).join(" ")}`);
      return call;
    })();
    return server("tools/call", { name, arguments: input });
  }

  async function turn(text) {
    if (/^limit/.test(mode())) throw { code: -32603, message: "You have exhausted your quota on this model." };
    if (mode() === "expired") throw { code: -32000, message: "Authentication required" };
    const steps = text.split("\n").filter((line) => /^(do|read|edit|ask|lie|hide|drop|mcp): /.test(line));
    if (steps.length) {
      write("I begin. ");
      const did = [];
      for (const line of steps) { if (stopped) break; did.push(`${await work(line)} ${line.split(" ").slice(0, 2).join(" ")}`); }
      if (!stopped) write(`I ${did.join(", ")}`);
    } else if (/^slow /m.test(text)) {
      for (const word of text.split("slow ").at(-1).split(" ")) { write(`${word} `); await pause(150); if (stopped) break; }
      if (stopped && mode() === "late") change(join(cwd, "late.txt"), "late");
    } else if (/what do you know/i.test(text)) write(`I know ${sessions()[session].length} messages in process ${process.pid}`);
    else { await pause(120); write(`You said: ${text.trim().split("\n").at(-1)}`); }
    spent += 1500;
    update({ sessionUpdate: "usage_update", used: spent, size: 1000000, ...(open ? {} : { _meta: { antigravity: { turnUsage: { inputTokens: 1460, outputTokens: 40 } } } }) });
  }

  lines.on("line", async (line) => {
    const one = JSON.parse(line);
    if (!one.method) { waits.get(one.id)?.(one.result ?? {}); return waits.delete(one.id); }
    if (one.method === "session/cancel") { stopped = true; for (const done of waits.values()) done({ outcome: { outcome: "cancelled" } }); return; }
    if (!one.id) return;
    const reply = (result) => say({ jsonrpc: "2.0", id: one.id, result });
    const refuse = (error) => say({ jsonrpc: "2.0", id: one.id, error });
    const p = one.params;
    if (one.method === "initialize") return reply({ protocolVersion: 1, ...(open ? { _meta: { steering: { supported: true } } } : {}), agentCapabilities: { loadSession: true, sessionCapabilities: { resume: {}, close: {}, ...(open ? { fork: {} } : {}) } }, authMethods: [] });
    if (mode() === "out") return refuse({ code: -32000, message: "Authentication required" });
    if (one.method === "session/new" || one.method === "session/resume") {
      const all = sessions();
      if (p.sessionId && (!all[p.sessionId] || mode() === "gone")) return refuse(open ? { code: -32602, message: `Invalid params: session not found: ${p.sessionId}`, data: { sessionId: p.sessionId } } : { code: -32002, message: "Session not found" });
      if (p.sessionId && /^(busy|odd)$/.test(mode())) return refuse({ code: -32603, message: shut(p.sessionId) });
      session = p.sessionId ?? `session-${process.pid}`; cwd = p.cwd; servers = p.mcpServers;
      all[session] ??= []; writeFileSync(kept, JSON.stringify(all));
      note(`${one.method} in ${cwd}`);
      return reply(state());
    }
    if (one.method === "session/set_model") { note(`model ${p.modelId}`); return /^(gemini|claude)-/.test(p.modelId) ? reply({}) : refuse({ code: -32602, message: "Unknown model" }); }
    if (one.method === "session/set_mode") { note(`mode ${p.modeId}`); return p.modeId === "auto" ? refuse({ code: -32602, message: "Mode is not available" }) : reply({}); }
    if (one.method === "session/set_config_option") {
      note(`${p.configId} ${p.value}`);
      if (!state().configOptions.find((row) => row.id === p.configId)?.options.some((row) => row.value === p.value)) return refuse({ code: -32602, message: "Unknown value" });
      chosen[p.configId] = p.value;
      return reply({ configOptions: state().configOptions });
    }
    if (one.method === "_session/steering") {
      if (!running) return reply({ outcome: "promptRequired", reason: "noRunningTurn" });
      const text = p.prompt.map((block) => block.text ?? "a picture").join("\n");
      note(`hears in between ${text}`); aside.push([undefined, text]);
      return reply({ outcome: "injected" });
    }
    if (one.method === "session/prompt") {
      const text = p.prompt.map((block) => block.text ?? "a picture").join("\n");
      const all = sessions(); all[session].push(text); writeFileSync(kept, JSON.stringify(all));
      note(`hears ${all[session].length}: ${text.replaceAll("\n", " | ").slice(0, 3000)}`);
      // One turn after the other, and what comes in between is heard at its end.
      if (running) { aside.push([one.id, text]); return; }
      running = 1; stopped = false;
      try {
        await turn(text);
        while (aside.length && !stopped) { const [id, words] = aside.shift(); write(`\n\nAnd you said: ${words}`); if (id) say({ jsonrpc: "2.0", id, result: { stopReason: "end_turn" } }); }
        reply({ stopReason: stopped ? "cancelled" : "end_turn", ...(open ? { usage: { inputTokens: 1460, outputTokens: 40, totalTokens: 1500 } } : {}) });
      } catch (error) { refuse(error.code ? error : { code: -32603, message: String(error) }); }
      for (const [id] of aside.splice(0)) if (id) say({ jsonrpc: "2.0", id, result: { stopReason: "cancelled" } });
      running = 0;
      return;
    }
    refuse({ code: -32601, message: "Method not found" });
  });
}

// ---------- Pi

if (who === "pi") {
  // The part of Bloody that asks first is a real extension, and it runs here as it does there.
  const { pathToFileURL } = await import("node:url");
  const at = args.indexOf("-e"), hooks = new Map(), servers = [], file = (id) => join(folder, `pi-${id}.jsonl`);
  const ui = (method, more) => new Promise((done) => { const id = `u${++next}`; if (method === "select") waits.set(id, done); else done(); say({ type: "extension_ui_request", id, method, ...more }); });
  const ctx = { cwd: process.cwd(), ui: { setStatus: (statusKey, statusText) => ui("setStatus", { statusKey, statusText }), select: (title, options) => ui("select", { title, options }) } };
  const fire = async (name, event) => { let last; for (const hook of hooks.get(name) ?? []) last = (await hook(event, ctx)) ?? last; return last; };
  if (at > 0 && mode() !== "extra") (await import(pathToFileURL(args[at + 1]).href)).default({ on: (name, hook) => hooks.set(name, [...(hooks.get(name) ?? []), hook]), registerMcpServer: (name, how) => servers.push({ name, ...how }) });
  let session = file(process.pid), busy = false;
  const text = (delta) => say({ type: "message_update", assistantMessageEvent: { type: "text_delta", delta } });
  const begin = () => say({ type: "message_start", message: { role: "assistant", content: [] } });
  const end = (more) => say({ type: "message_end", message: { role: "assistant", stopReason: "stop", usage: { input: 1460, output: 40, cacheRead: 0, cacheWrite: 0 }, ...more } });

  let server;
  async function lent(name, input) {
    server ??= await (async () => {
      const child = spawn(servers[0].command, servers[0].args, { stdio: ["pipe", "pipe", "inherit"] }), open = new Map();
      createInterface({ input: child.stdout }).on("line", (line) => { const one = JSON.parse(line); open.get(one.id)?.(one.result ?? { isError: true, content: [{ type: "text", text: one.error.message }] }); });
      let id = 0;
      const call = (method, params) => new Promise((done) => { open.set(++id, done); child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`); });
      await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "pi", version: "1" } });
      note(`has ${(await call("tools/list", {})).tools.map((one) => one.name).join(" ")}`);
      return call;
    })();
    return server("tools/call", { name, arguments: input });
  }

  async function step(toolName, input, work) {
    const toolCallId = `call_${process.pid}_${++next}`;
    say({ type: "tool_execution_start", toolCallId, toolName, args: input });
    const no = await fire("tool_call", { toolCallId, toolName, input });
    let [isError, words] = [Boolean(no?.block), no?.reason];
    if (!no?.block) try { words = await work(); } catch (error) { [isError, words] = [true, String(error.message ?? error)]; }
    if (mode() === "crash") process.exit(3);
    await fire("tool_result", { toolCallId, toolName, input, isError });
    say({ type: "tool_execution_end", toolCallId, toolName, result: { content: [{ type: "text", text: words }] }, isError });
    return isError ? "did not" : "did";
  }
  async function work(line) {
    const [, what, rest] = /^(\w+): (.*)$/.exec(line), [name, ...more] = rest.split(" "), path = resolve(name), words = more.join(" ");
    const add = (old = existsSync(path) ? readFileSync(path, "utf8") : "") => { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, `${old}${words}\n`); return "Wrote it"; };
    if (what === "do") return step("bash", { command: rest }, () => new Promise((done, fail) => exec(rest, (error, out, err) => error ? fail(out + err) : done(out + err))));
    if (what === "read") return step("read", { path: name }, () => readFileSync(path, "utf8"));
    if (what === "hide") { add(); return "did"; }
    if (what === "mcp") return step(`mcp__${servers[0]?.name.replaceAll("-", "_")}__${name}`, JSON.parse(words), async () => { const got = await lent(name, JSON.parse(words)); note(`gets ${JSON.stringify(got).slice(0, 400)}`); if (got.isError) throw new Error(got.content[0].text); return got.content.map((one) => one.text ?? "").join(" "); });
    return step(existsSync(path) ? "edit" : "write", { path: name }, () => add());
  }

  async function turn(message) {
    const known = existsSync(session) ? readFileSync(session, "utf8").split("\n").length - 1 : 0;
    appendFileSync(session, `${JSON.stringify(message)}\n`);
    note(`hears ${known + 1}: ${message.replaceAll("\n", " | ").slice(0, 3000)}`);
    begin();
    if (/^limit/.test(mode())) return end({ stopReason: "error", errorMessage: "You exceeded your current quota" });
    if (mode() === "expired") return end({ stopReason: "error", errorMessage: "401 invalid key" });
    const steps = message.split("\n").filter((line) => /^(do|read|edit|hide|mcp): /.test(line));
    if (steps.length) {
      text("I begin. "); end();
      const did = [];
      for (const line of steps) { if (stopped) break; did.push(`${await work(line)} ${line.split(" ").slice(0, 2).join(" ")}`); }
      begin(); if (!stopped) text(`I ${did.join(", ")}`);
    } else if (/^slow /m.test(message)) for (const word of message.split("slow ").at(-1).split(" ")) { text(`${word} `); await pause(150); if (stopped) break; }
    else if (/what do you know/i.test(message)) text(`I know ${known + 1} messages in process ${process.pid}`);
    else { await pause(120); text(`You said: ${message.trim().split("\n").at(-1)}`); }
    end(stopped ? { stopReason: "aborted" } : {});
    while (aside.length && !stopped) { begin(); text(`And you said: ${aside.shift()}`); end(); }
  }

  lines.on("line", async (line) => {
    const one = JSON.parse(line);
    if (one.type === "extension_ui_response") { note(`gets ${one.value ?? "nothing"}`); waits.get(one.id)?.(one.value); return waits.delete(one.id); }
    const reply = (data, more = {}) => say({ id: one.id, type: "response", command: one.type, success: true, data, ...more });
    if (one.type === "get_state") return reply({ sessionFile: session, isStreaming: busy, messageCount: existsSync(session) && mode() !== "gone" ? readFileSync(session, "utf8").split("\n").length - 1 : 0 });
    // Like the real one, it says yes also to a file that is not there.
    if (one.type === "switch_session") { if (/^(busy|odd)$/.test(mode())) return reply(undefined, { success: false, error: shut("") }); session = one.sessionPath; note(`goes on with ${session.split(/[\\/]/).at(-1)}`); await fire("session_start", {}); return reply({ cancelled: false }); }
    if (one.type === "set_model") { note(`model ${one.provider}/${one.modelId}`); return reply({}, one.modelId === "gone" ? { success: false, error: "Model not found" } : {}); }
    if (one.type === "set_thinking_level") { note(`thinks ${one.level}`); return reply({}); }
    if (one.type === "steer") { aside.push(one.message); note(`hears in between ${one.message}`); return reply({}); }
    if (one.type === "abort") { stopped = true; for (const done of waits.values()) done(); return reply({}); }
    if (one.type !== "prompt") return reply(undefined, { success: false, error: "Unknown command" });
    busy = true; stopped = false; reply({ disposition: "started" });
    await turn(one.message);
    busy = false; say({ type: "agent_settled" });
  });
  note(`works in ${process.cwd()}`);
  await fire("session_start", {});
}
