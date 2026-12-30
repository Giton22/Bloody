// Coding jobs: the card below an answer, and the page with the projects, like desktop/coding.blood.
import { area, button, focused, folderName, h, icon, lasts, small } from "/kit.js";
import { S, call, complain, goSession, keepRemark, loadChanges, loadTalk, modelName, render, tell, withRemarks } from "/app.js";
import { askFolder, openMenu } from "/menus.js";

const page = () => (S.code ??= { state: undefined, busy: "", edit: undefined, back: "", words: "" });
const enter = (act) => (event) => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); act(); } };

/** Does one thing, see `tend_code` in the core. */
export async function tendCode(what, rest = {}) {
  const p = page();
  if (p.busy) return undefined;
  p.busy = `${what} ${rest.id ?? ""}`;
  render();
  let got;
  try {
    got = (await call("/api/do/code", { code: { what, ...rest } })).code;
    if (got.problem) { complain(got.problem); got = undefined; }
    else p.state = { ...got, kept: ["projects", "clear"].includes(what) ? got.kept : p.state?.kept ?? [] };
  } catch (problem) { complain(problem.message); }
  p.busy = "";
  if (got && S.route.page === "talk" && S.route.id) await loadTalk(S.talk?.from).catch(() => {});
  render();
  return got;
}
export function openProjects() { const p = page(); p.edit = undefined; tendCode("projects"); }

/** The job that the open session is about, if it is one. */
export const ownJob = () => (S.talk?.turns ?? []).flatMap((turn) => turn.codes ?? []).find((one) => one.child === S.route.id);
/** The changes of a job on another computer. They come from there, so the first look may be too early. */
let looking;
export async function loadFarChanges() {
  const id = S.farJob;
  clearTimeout(looking);
  try {
    const { code } = await call("/api/do/code", { code: { what: "changes", id } });
    if (S.farJob !== id) return;
    S.farWaits = code.waits;
    if (!code.waits || code.changes.length) S.changes = code.changes;
    if (code.waits && S.showChanges) looking = setTimeout(loadFarChanges, 1500);
    render();
  } catch { /* the next look tries again */ }
}
const showFar = (id) => { S.farJob = id; S.farWaits = true; S.showChanges = true; S.openedChanges = false; S.changes = undefined; S.file = ""; loadChanges(); render(); };
const showChanges = () => { S.farJob = ""; S.showChanges = true; S.openedChanges = false; S.file = ""; loadChanges(); render(); };

/** Says later whether the person is still where they pressed. */
const stillHere = () => { const { page: at, bot, id } = S.route; return () => S.route.page === at && S.route.bot === bot && S.route.id === id; };
/** What goes to GitHub, before it does. */
async function draftPull(one) { const here = stillHere(), got = await tendCode("draft", { id: one.id }); if (got?.draft && here() && !S.skill) { S.skill = { pull: got.draft, id: one.id, title: got.draft.title, body: got.draft.body, problem: "" }; render(); } }
export async function sendPull() {
  const d = S.skill, title = d.title.trim();
  if (!title && !d.pull.again) { d.problem = "Give it a title"; render(); return; }
  if (await tendCode("pr", { id: d.id, text: JSON.stringify({ title, body: d.body, tip: d.pull.tip, mark: d.pull.mark, again: Boolean(d.pull.again) }) }) && S.skill === d) { S.skill = undefined; render(); }
}
export function pullDialog(d) {
  const shut = () => { S.skill = undefined; render(); }, p = d.pull, name = p.again ? "Push to the PR?" : p.bare ? "Push the branch?" : "Open a PR?", type = (key) => (event) => { d[key] = event.target.value; d.problem = ""; render(); };
  return h("div.over-all.top", { key: "pull" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.skill", { role: "dialog", "aria-label": name }, h("h2", {}, name),
    h("p", {}, p.base ? `${p.repo}, into ${p.base}` : p.repo, h("br"), h("code", {}, p.branch)),
    !p.again && h("label", {}, "Title", h("input.field", { value: d.title, autocomplete: "off", oninput: type("title") })), !p.again && h("label", {}, "What it says", area({ class: "field", value: d.body, placeholder: "What is different, and how you tried it", oninput: type("body") })),
    p.alarm && h("p.bad", {}, p.alarm), p.notes.map((text, i) => h("p.note", { key: `note-${i}` }, text)), d.problem && h("p.bad", {}, d.problem),
    h("div.acts", {}, h("span.grow"), small("Cancel", shut), button({ class: "small main", disabled: Boolean(S.code?.busy), onclick: sendPull }, p.again || p.bare ? "Push" : "Open PR"))));
}

/** How a job stands, with what the person can do now. */
export function codeCard(one) {
  const p = page(), busy = p.busy.endsWith(` ${one.id}`), inside = one.child === S.route.id, name = `“${one.title}”`;
  const bring = async () => { if (await tendCode("in", { id: one.id, text: one.tip })) { if (one.place) tell(`${name} goes into your checkout now`); else tell(`${name} is in your checkout`, takeOut); }; };
  const takeOut = async () => { if (await tendCode("out", { id: one.id, tip: one.tip })) tell(one.place ? `${name} comes out of your checkout now` : "Your checkout is as it was before"); };
  // What was said about its lines goes along.
  const lines = () => (S.farJob === one.id || inside ? S.remarks : []);
  // The words are for what stood there when the field opened. If it is something else by now, only the button that says so sends them.
  const stale = p.back === one.id && p.look !== one.tip;
  const back = async (sure = false) => {
    if (stale && !sure) return;
    keepRemark(false);
    const words = p.words, said = lines(), text = withRemarks(words.trim(), said), here = stillHere();
    if (!text || !await tendCode("back", { id: one.id, text, tip: one.tip })) return;
    // What they wrote while it was on its way did not go along.
    if (p.back === one.id && p.words === words) p.back = p.words = "";
    if (said.length && here()) S.remarks = S.remarks.filter((line) => !said.includes(line));
    render();
  };
  const see = () => { if (one.place) showFar(one.id); else if (inside) showChanges(); else { goSession(one.bot, one.child); showChanges(); } };
  const act = (key, text, run, main) => button({ key, class: `small ${main ? "main" : ""}`, disabled: busy, onclick: run }, text);
  return h("section.offer.code-job", { key: `code-${one.id}`, "aria-label": one.title },
    h("div.top", {}, icon("fork", 16), h("h3.grow", {}, one.title), h("small", {}, one.project)),
    h("p.stands", { class: one.asks ? "asks" : "" }, one.line, one.busy && h("small", {}, lasts(one.at_ms)), one.files > 0 && h("small", {}, `${one.files} ${one.files === 1 ? "file" : "files"}`, h("i.add", {}, `+${one.added}`), one.removed > 0 && h("i.del", {}, `−${one.removed}`))),
    one.checks.map((ran, i) => h("div.check", { key: i, class: ran.ok ? "" : "bad" }, icon(ran.ok ? "check" : "x", 13), h("code.cut", { title: ran.command }, ran.command), h("span", {}, ran.ok ? ran.ms < 9950 ? `${(ran.ms / 1000).toFixed(1)}s` : lasts(Date.now() - ran.ms) : "Fails"))),
    one.runs.slice(0, 6).map((ran, i) => h("div.check", { key: `run-${i}`, class: ran.state === "fails" ? "bad" : "" }, icon(ran.state === "fails" ? "x" : "clock", 13), h("span.cut.name", {}, ran.name), h("span", {}, ran.state === "fails" ? "Fails" : "Runs"), ran.link && h("a.word", { href: ran.link, target: "_blank", rel: "noopener noreferrer" }, "On GitHub"))),
    one.notes.map((text, i) => h("p.note", { key: `note-${i}` }, text)),
    p.back === one.id && h("form.words", { onsubmit: (event) => { event.preventDefault(); back(); } }, h("input.field", { value: p.words, placeholder: one.asks ? "Your answer" : "What should be different?", "aria-label": one.asks ? "Your answer" : "What should be different?", autocomplete: "off", ref: focused, oninput: (event) => { p.words = event.target.value; render(); }, onkeydown: enter(() => back()) }), button({ class: "small main", disabled: busy || !(p.words.trim() || lines().length || (S.remark && (inside || S.farJob === one.id))), onclick: () => back(true) }, stale ? "Send anyway" : "Send")),
    stale && h("p.note", { key: "stale" }, one.asks ? "It asks something else than when you began to write" : "Something changed since you began to write"),
    (one.can.length > 0 || one.files > 0 || one.busy || !inside) && h("div.acts", {}, one.can.includes("in") && act("in", p.busy === `in ${one.id}` ? "Bringing it in" : "Bring it in", bring, true), one.can.includes("fix") && act("fix", "Fix this", () => tendCode("fix", { id: one.id, tip: one.tip }), true), one.can.includes("push") && act("push", "Push to the PR", () => draftPull(one), true), one.can.includes("pr") && act("pr", p.busy === `draft ${one.id}` ? "Asking GitHub" : "Open a PR", () => draftPull(one)), one.can.includes("out") && act("out", "Take it out again", takeOut), (one.files > 0 || one.busy) && one.child && !(S.showChanges && (inside || S.farJob === one.id)) && small("See changes", see),
      one.can.includes("back") && act("back", one.asks ? "Answer" : "Send it back", () => { p.back = p.back === one.id ? "" : one.id; p.words = p.back ? one.unsaid : ""; p.look = one.tip; render(); }), one.can.includes("stop") && act("stop", "Stop", () => tendCode("stop", { id: one.id })), !inside && one.child && !one.place && small("Open", () => goSession(one.bot, one.child)), one.link && h("a.small", { href: one.link, target: "_blank", rel: "noopener noreferrer" }, one.pull)));
}

// ---------- The page with the projects

export function projectsPage(title, label, row, word, toggle) {
  const p = page(), { state } = p;
  if (!state) return [title("Projects"), h("div.card", {}, h("p.none", {}, "Looking"))];
  if (p.edit) return projectForm(p, title, label, row, toggle);
  const add = () => askFolder(S.folder, async (text) => { const got = await tendCode("add", { text }); if (got) edit(got.projects.find((one) => one.id === got.id)); }, "Open this project for coding");
  // A server has none of its own. It shows those that the computers opened for it.
  if (S.home.server) return [title("Projects", "Tell your assistant “fix this in …”, and your computer does it in a copy of its own. You can see the changes here and bring them in."), h("div.card", {}, state.projects.length ? state.projects.map((one) => h("div.setting", { key: one.id }, h("div.about", {}, h("b", {}, one.name)))) : h("p.none", {}, "No computer opened one yet")), h("p.hint", {}, "Open them in Bloody on your computer: Settings, Projects, then “Open for your home server”")];
  return [title("Projects", "Tell a bot “fix this in …”, and it works in a copy of its own until you bring the result in. Only projects in this list are open to that."),
    label("Open for coding", word("Add a project", undefined, add)),
    h("div.card", {}, state.projects.length ? state.projects.map((one) => h("div.setting", { key: one.id }, h("div.about", {}, h("b", {}, one.name), h("span.cut", { title: one.folder }, `${one.folder}${one.off ? ". Look at it once before it is open again" : ""}`)), small(one.off ? "Look at it" : "Change", () => edit(one), one.off))) : h("p.none", {}, "None yet")),
    state.kept.length > 0 && [label("Copies on your disk"), h("div.card", {}, state.kept.map((one) => h("div.setting", { key: one.id }, h("div.about", {}, h("b", {}, one.title), h("span.cut", { title: one.folder }, `${one.project} · ${one.line} · ${one.branch}`)), button({ class: "small", disabled: Boolean(p.busy), onclick: async () => { if (await tendCode("clear", { id: one.id })) tell("The folder is gone, and the branch stays"); } }, "Delete the folder")))),
      h("p.hint", {}, "The branch always stays. A folder with something that is not in its branch stays too")]];
}
function edit(one) { if (one) page().edit = { ...one, checks: [...one.checks], single: one.single.join(", ") }; render(); }

function projectForm(p, title, label, row, toggle) {
  const e = p.edit, shut = () => { p.edit = undefined; S.sure = ""; render(); };
  const field = (name, props, change) => h("input.field", { autocomplete: "off", spellcheck: "false", "aria-label": name, ...props, oninput: (event) => { change(event.target.value); render(); } });
  const save = async () => { const checks = e.checks.map((one) => one.trim()).filter(Boolean); if (await tendCode("save", { id: e.id, project: { ...e, checks, off: false, single: e.single.split(",").map((one) => one.trim()).filter(Boolean) } })) { p.edit = undefined; tell("Saved. Tell a bot what to change in it"); } };
  const drop = async () => { if (S.sure !== `drop-${e.id}`) { S.sure = `drop-${e.id}`; render(); return; } S.sure = ""; if (await tendCode("drop", { id: e.id })) { p.edit = undefined; tell("Bots cannot begin anything there now. Its files stay"); } };
  const model = (choice, id) => button({ class: "picker", onclick: (event) => openMenu(event, { kind: "model", whose: choice }) }, h("span.cut", {}, id ? modelName(choice === "coder" ? e.choice : e.reader, id) : "The bot’s own model"), icon("down", 13));
  return [title(e.name.trim() || folderName(e.folder), e.folder),
    h("div.project", {}, label("Name"), field("Name", { value: e.name, placeholder: "What you call it" }, (text) => { e.name = text; }),
      label("Runs first in every new copy"), field("Runs first in every new copy", { value: e.setup, placeholder: "Nothing, or a command such as npm ci" }, (text) => { e.setup = text; }),
      label("Checks after the work"), [...e.checks, ""].map((one, i) => h("div", { key: `check-${i}` }, field(`Check ${i + 1}`, { value: one, placeholder: i ? "Another one" : "A command that ends with 0 if all is well" }, (text) => { e.checks[i] = text; }))),
      label("Only one of these at a time"), field("Only one of these at a time", { value: e.single, placeholder: "Nothing, or how such commands begin: cargo, blood" }, (text) => { e.single = text; })),
    h("div.card", {}, row("Does the work", "You can name another one in your message", model("coder", e.model)), row("Reads larger changes", "From 300 changed lines on. Best one that did not write them", model("reader", e.reader_model)),
      row("Push to the main branch", e.checks.some((one) => one.trim()) ? "Without asking, but only after all checks above passed" : "Needs a check above. Until then each such push waits for your yes", toggle("Push to the main branch", Boolean(e.to_main), () => { e.to_main = !e.to_main; render(); })),
      S.settings?.link.server && row("Open for your home server", "Your assistant there can start work here, also while you are out", toggle("Open for your home server", e.far, () => { e.far = !e.far; render(); }))),
    S.settings?.link.server && e.far && h("p.hint", {}, `Whoever takes over ${S.settings.link.server} can then run commands on this computer, because the work here runs commands without asking.`),
    h("p.hint", {}, "In its copy a bot changes files and runs commands without asking. Your rules with “never” count there too, and what goes to other people always asks. A copy keeps work apart, but it is no wall: a command can reach your other files"),
    h("div.bring", {}, button({ class: "small main", disabled: Boolean(p.busy) || !e.name.trim(), onclick: save }, "Save"), small("Back", shut), h("span.grow"), button({ class: "word", onclick: drop }, S.sure === `drop-${e.id}` ? "Really close it for bots?" : "Close it for bots"))];
}

/** The model that a menu is about, and what choosing one does. */
export const codeModel = (whose) => { const e = S.code.edit; return whose === "coder" ? [e.choice, e.model] : [e.reader, e.reader_model]; };
export function chooseCodeModel(whose, choice, model) { const e = S.code.edit; if (whose === "coder") Object.assign(e, { choice, model }); else Object.assign(e, { reader: choice, reader_model: model }); render(); }
