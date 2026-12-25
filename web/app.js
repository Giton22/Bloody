// The token arrives in the address that bloody-gateway prints. It stays in this tab.
if (location.hash.length > 1) {
  sessionStorage.setItem("token", location.hash.slice(1));
  history.replaceState(null, "", "/");
}

const $ = (id) => document.getElementById(id);
let current = null;
let question = null;
let shown = "";
let timer = 0;
let round = 0;

async function api(path, body) {
  const response = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${sessionStorage.getItem("token") ?? ""}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => { throw new Error("The gateway is not running."); });
  const text = await response.text();
  if (response.ok) return text ? JSON.parse(text) : null;
  let message = `The gateway answered with HTTP ${response.status}.`;
  try { message = JSON.parse(text).message ?? JSON.parse(text).error?.message ?? message; } catch {}
  throw new Error(message);
}

function problem(text) {
  $("problem").textContent = text;
  $("problem").hidden = !text;
}

function line(kind, text) {
  const node = document.createElement("div");
  node.className = kind;
  node.textContent = text;
  return node;
}

function label(call) {
  try {
    const input = JSON.parse(call.arguments);
    return input.command ?? input.path ?? input.name ?? input.query ?? input.text ?? "";
  } catch { return ""; }
}

function render(page) {
  const key = JSON.stringify(page);
  if (key === shown) return;
  shown = key;
  const nodes = [];
  for (const entry of page.entries) {
    if (entry.text) nodes.push(line(entry.speaker === "User" ? "message user" : "message", entry.text));
    for (const call of entry.calls) nodes.push(line("tool", `${call.name} ${label(call)}`));
  }
  for (const step of page.live.progress) {
    if (step.Text !== undefined) nodes.push(line("message", step.Text.text ?? step.Text));
    if (step.Tool) nodes.push(line("tool", `${step.Tool.name} ${step.Tool.label}`));
  }
  if (!nodes.length) nodes.push(line("empty", "Send a message to start. The agent asks before it runs commands or changes files."));
  const log = $("log");
  const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
  log.replaceChildren(...nodes);
  if (atEnd) log.scrollTop = log.scrollHeight;

  question = page.live.approval ?? null;
  $("question").hidden = !question;
  if (question) {
    $("question-title").textContent = `Allow ${question.name}?`;
    $("question-text").textContent = question.summary;
  }
  $("send").disabled = page.live.busy;
  $("stop").hidden = !page.live.busy;
  problem(page.live.error);
}

const blank = { entries: [], live: { busy: false, progress: [], approval: null, error: "" } };

async function refresh() {
  clearTimeout(timer);
  const mine = ++round;
  let wait = 3000;
  try {
    const [rows, page] = await Promise.all([api("sessions"), current ? api(`sessions/${current}`) : blank]);
    // A newer refresh is on its way, so this answer may be for another session.
    if (mine !== round) return;
    $("sessions").replaceChildren(...rows.map((row) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = row.busy ? `${row.title} (working)` : row.title;
      button.setAttribute("aria-current", String(row.id === current));
      button.onclick = () => open(row.id);
      return button;
    }));
    render(page);
    if (page.live.busy) wait = 400;
  } catch (error) {
    if (mine !== round) return;
    shown = "";
    problem(error.message);
  }
  timer = setTimeout(refresh, wait);
}

function open(id) {
  current = id;
  shown = "";
  refresh();
}

async function act(path, body) {
  try { return await api(path, body); } catch (error) { problem(error.message); return undefined; } finally { shown = ""; }
}

$("composer").onsubmit = async (event) => {
  event.preventDefault();
  const text = $("text").value.trim();
  if (!text || $("send").disabled) return;
  $("send").disabled = true;
  const started = await act(current ? `sessions/${current}/messages` : "sessions", { text });
  $("send").disabled = false;
  if (!started) return;
  $("text").value = "";
  open(started.id);
};
$("text").onkeydown = (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $("composer").requestSubmit();
  }
};
async function decide(allow) {
  if (!question) return;
  await act(`sessions/${current}/approvals`, { id: question.id, allow });
  refresh();
}
$("allow").onclick = () => decide(true);
$("decline").onclick = () => decide(false);
$("stop").onclick = async () => { await act(`sessions/${current}/stop`, {}); refresh(); };
$("new").onclick = () => { open(null); $("text").focus(); };
refresh();
