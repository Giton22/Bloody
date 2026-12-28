// Stands in for the programs of the makers, so that no test ever uses a real plan or sign-in.
//   node tools/fake-maker.mjs install FOLDER   writes programs named claude and codex there. Put FOLDER first on the PATH.
// Each one behaves like the word in FOLDER/claude.txt or FOLDER/codex.txt says:
//   ready     signed in with a plan (also without a file)
//   out       nobody is signed in        key       signed in with an API key
//   extra     has a tool that nobody gave it, or does not say that it is isolated
//   crash     ends right after it used a tool, before it answers
//   limit     the plan has nothing left  expired   the sign-in ran out
//   limit 60  the same, and it has something again after 60 seconds instead of 90 minutes
//   late      asks for one more tool after a stop
// It writes what it heard to FOLDER/log.txt. Messages:
//   use: TOOL {json}   uses a tool, then says what came back. Several lines are several steps
//   slow WORDS         says one word after another and hears what comes in between
//   what do you know   says how many messages it knows and which process it is
//   anything else      says it back
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";

const [who, folder, ...args] = process.argv.slice(2);
if (who === "install") {
  mkdirSync(folder, { recursive: true });
  const self = resolve(import.meta.filename);
  for (const name of ["claude", "codex"]) {
    if (process.platform === "win32") writeFileSync(join(folder, `${name}.cmd`), `@"${process.execPath}" "${self}" ${name} "%~dp0." %*\r\n`);
    else writeFileSync(join(folder, name), `#!/bin/sh\nexec "${process.execPath}" "${self}" ${name} "${resolve(folder)}" "$@"\n`, { mode: 0o755 });
  }
  process.exit();
}

const mode = () => { try { return readFileSync(join(folder, `${who}.txt`), "utf8").trim(); } catch { return "ready"; } };
const note = (what) => appendFileSync(join(folder, "log.txt"), `${who} ${process.pid} ${what}\n`);
const say = (value) => process.stdout.write(`${JSON.stringify(value)}\n`);
const again = () => Math.floor(Date.now() / 1000) + Number(/^limit (\d+)/.exec(mode())?.[1] ?? 5400);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const paid = Object.keys(process.env).filter((name) => /^(ANTHROPIC|OPENAI|CODEX_API|CLAUDE_CODE)/.test(name));
note(`starts ${args.join(" ").slice(0, 60)}${paid.length ? ` with ${paid.join(" ")}` : ""}`);

if (args[0] === "auth" && args[1] === "status") {
  const how = { out: { loggedIn: false, authMethod: "none", apiProvider: "firstParty" }, key: { loggedIn: true, authMethod: "api_key", apiProvider: "firstParty" } }[mode()];
  console.log(JSON.stringify(how ?? { loggedIn: true, authMethod: "claude.ai", apiProvider: "firstParty", email: "anna@example.com", subscriptionType: "max" }, null, 2));
  process.exit(how && !how.loggedIn ? 1 : 0);
}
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

const lines = createInterface({ input: process.stdin });
lines.on("close", () => process.exit());

// ---------- Claude Code

if (who === "claude") {
  let tools = [], id = 0, busy = false;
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
      const account = { out: {}, key: { apiProvider: "firstParty", apiKeySource: "ANTHROPIC_API_KEY" } }[mode()] ?? { email: "anna@example.com", subscriptionType: "Claude Max", apiProvider: "firstParty" };
      return reply({ commands: [], models: [{ value: "default", displayName: "Default (recommended)" }, { value: "opus", displayName: "Opus" }, { value: "sonnet", displayName: "Sonnet" }, { value: "haiku", displayName: "Haiku" }], account });
    }
    if (one.type !== "user") return;
    const blocks = one.message.content;
    if (busy) { aside.push(blocks.map((b) => b.text ?? "a picture").join(" ")); note(`hears in between ${aside.at(-1)}`); return say({ ...one, isReplay: true }); }
    busy = true;
    if (!tools.length) { await mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "claude-code", version: "2" } }); tools = (await mcp("tools/list", {})).tools.map((tool) => `mcp__app__${tool.name}`); }
    say({ type: "system", subtype: "init", apiKeySource: mode() === "key" ? "ANTHROPIC_API_KEY" : "none", tools: mode() === "extra" ? [...tools, "Bash"] : tools, model: args[args.indexOf("--model") + 1] });
    say({ ...one, isReplay: true });
    await answer(blocks, wire);
    busy = false;
  });
}

// ---------- Codex

if (who === "codex") {
  let turn = "", tokens = 0;
  const tell = (method, params) => say({ method, params });
  const wire = {
    told: false,
    begin: () => tell("item/started", { threadId: "t1", turnId: turn, item: { type: "agentMessage", id: `m${++next}`, text: "" } }),
    text: (delta) => tell("item/agentMessage/delta", { threadId: "t1", turnId: turn, itemId: `m${next}`, delta }),
    end: () => { tokens += 1500; tell("thread/tokenUsage/updated", { threadId: "t1", turnId: turn, tokenUsage: { last: { inputTokens: 1460, outputTokens: 40 }, total: { totalTokens: tokens } } }); },
    use: (tool, input) => new Promise((done) => {
      const id = ++next;
      waits.set(id, (got) => { note(`gets ${JSON.stringify(got).slice(0, 300)}`); done((got.contentItems ?? []).map((one) => one.text ?? "a picture").join(" ")); });
      say({ id, method: "item/tool/call", params: { threadId: "t1", turnId: turn, callId: `call_${process.pid}_${id}`, tool, arguments: input } });
    }),
    room: (share) => ({ primary: { usedPercent: share, windowDurationMins: 300, resetsAt: again() }, secondary: { usedPercent: 31, windowDurationMins: 10080, resetsAt: Math.floor(Date.now() / 1000) + 300000 } }),
    end_with: (status, error) => tell("turn/completed", { threadId: "t1", turn: { id: turn, status, error: error ?? null, items: [] } }),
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
    if (one.method === "model/list") return reply({ data: [{ id: "astra", displayName: "Astra", defaultReasoningEffort: "medium", inputModalities: ["text", "image"], isDefault: true }, { id: "luna", displayName: "Luna", defaultReasoningEffort: "low", inputModalities: ["text"] }, { id: "old", displayName: "Old", hidden: true }] });
    if (one.method === "account/rateLimits/read") return reply({ rateLimits: wire.room(42) });
    if (one.method === "thread/start") return reply({ thread: { id: "t1" }, instructionSources: [], ...(mode() === "extra" ? {} : { isolatedDynamicTools: p.isolatedDynamicTools }) });
    if (one.method === "thread/inject_items") { wire.told = true; note(`hears before ${JSON.stringify(p.items).slice(0, 400)}`); return reply({}); }
    if (one.method === "turn/interrupt") { stopped = true; return reply({}); }
    if (one.method === "turn/steer") {
      if (p.expectedTurnId !== turn) return say({ id: one.id, error: { code: -32600, message: "no active turn" } });
      aside.push(p.input.map((b) => b.text ?? "a picture").join(" ")); note(`hears in between ${aside.at(-1)}`); return reply({ turnId: turn });
    }
    if (one.method === "turn/start") {
      turn = `turn${++next}`; note(`thinks ${p.effort}`); reply({ turn: { id: turn, status: "inProgress" } }); tell("turn/started", { threadId: "t1", turn: { id: turn } });
      return answer(p.input, wire);
    }
    say({ id: one.id, error: { code: -32601, message: "unknown" } });
  });
}
