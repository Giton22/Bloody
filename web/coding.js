// Coding jobs: the card below an answer, and the page with the projects, like desktop/coding.blood.
import { button, folderName, h, icon, lasts, small } from "/kit.js";
import { S, call, complain, goSession, loadChanges, loadTalk, modelName, render, tell } from "/app.js";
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
const showChanges = () => { S.showChanges = true; S.openedChanges = false; S.file = ""; loadChanges(); render(); };

/** How a job stands, with what the person can do now. */
export function codeCard(one) {
  const p = page(), busy = p.busy.endsWith(` ${one.id}`), inside = one.child === S.route.id, name = `“${one.title}”`;
  const bring = async () => { if (await tendCode("in", { id: one.id })) tell(`${name} is in your checkout`, takeOut); };
  const takeOut = async () => { if (await tendCode("out", { id: one.id })) tell("Your checkout is as it was before"); };
  const back = async () => { if (p.words.trim() && await tendCode("back", { id: one.id, text: p.words })) { p.back = p.words = ""; render(); } };
  const see = () => { if (inside) showChanges(); else { goSession(one.bot, one.child); showChanges(); } };
  const act = (key, text, run, main) => button({ key, class: `small ${main ? "main" : ""}`, disabled: busy, onclick: run }, text);
  return h("section.offer.code-job", { key: `code-${one.id}`, "aria-label": one.title },
    h("div.top", {}, icon("fork", 16), h("h3.grow", {}, one.title), h("small", {}, one.project)),
    h("p.stands", { class: one.asks ? "asks" : "" }, one.line, one.busy && h("small", {}, lasts(one.at_ms)), one.files > 0 && h("small", {}, `${one.files} ${one.files === 1 ? "file" : "files"}`, h("i.add", {}, `+${one.added}`), one.removed > 0 && h("i.del", {}, `−${one.removed}`))),
    one.checks.map((ran, i) => h("div.check", { key: i, class: ran.ok ? "" : "bad" }, icon(ran.ok ? "check" : "x", 13), h("code.cut", { title: ran.command }, ran.command), h("span", {}, ran.ok ? ran.ms < 9950 ? `${(ran.ms / 1000).toFixed(1)}s` : lasts(Date.now() - ran.ms) : "Fails"))),
    one.notes.map((text, i) => h("p.note", { key: `note-${i}` }, text)),
    p.back === one.id && h("form.words", { onsubmit: (event) => { event.preventDefault(); back(); } }, h("input.field", { value: p.words, placeholder: one.asks ? "Your answer" : "What should be different?", "aria-label": one.asks ? "Your answer" : "What should be different?", autocomplete: "off", ref: (node, fresh) => { if (fresh) node.focus(); }, oninput: (event) => { p.words = event.target.value; render(); }, onkeydown: enter(back) }), button({ class: "small main", disabled: busy || !p.words.trim(), onclick: back }, "Send")),
    (one.can.length > 0 || one.files > 0 || one.busy || !inside) && h("div.acts", {}, one.can.includes("in") && act("in", busy ? "Bringing it in" : "Bring it in", bring, true), one.can.includes("out") && act("out", "Take it out again", takeOut), (one.files > 0 || one.busy) && one.child && !(inside && S.showChanges) && small("See changes", see),
      one.can.includes("back") && act("back", one.asks ? "Answer" : "Send it back", () => { p.back = p.back === one.id ? "" : one.id; p.words = ""; render(); }), one.can.includes("stop") && act("stop", "Stop", () => tendCode("stop", { id: one.id })), !inside && one.child && small("Open", () => goSession(one.bot, one.child))));
}

// ---------- The page with the projects

export function projectsPage(title, label, row, word) {
  const p = page(), { state } = p;
  if (!state) return [title("Projects"), h("div.card", {}, h("p.none", {}, "Looking"))];
  if (p.edit) return projectForm(p, title, label, row);
  const add = () => askFolder(S.folder, async (text) => { const got = await tendCode("add", { text }); if (got) edit(got.projects.find((one) => one.id === got.id)); }, "Open this project for coding");
  return [title("Projects", "Tell a bot “fix this in …”, and it works in a copy of its own until you bring the result in. Only projects in this list are open to that."),
    label("Open for coding", word("Add a project", undefined, add)),
    h("div.card", {}, state.projects.length ? state.projects.map((one) => h("div.setting", { key: one.id }, h("div.about", {}, h("b", {}, one.name), h("span.cut", { title: one.folder }, `${one.folder}${one.off ? ". Look at it once before it is open again" : ""}`)), small(one.off ? "Look at it" : "Change", () => edit(one), one.off))) : h("p.none", {}, "None yet")),
    state.kept.length > 0 && [label("Copies on your disk"), h("div.card", {}, state.kept.map((one) => h("div.setting", { key: one.id }, h("div.about", {}, h("b", {}, one.title), h("span.cut", { title: one.folder }, `${one.project} · ${one.line} · ${one.branch}`)), button({ class: "small", disabled: Boolean(p.busy), onclick: async () => { if (await tendCode("clear", { id: one.id })) tell("The folder is gone, and the branch stays"); } }, "Delete the folder")))),
      h("p.hint", {}, "The branch always stays. A folder with something that is not in its branch stays too")]];
}
function edit(one) { if (one) page().edit = { ...one, checks: [...one.checks], single: one.single.join(", ") }; render(); }

function projectForm(p, title, label, row) {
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
    h("div.card", {}, row("Does the work", "You can name another one in your message", model("coder", e.model)), row("Reads larger changes", "From 300 changed lines on. Best one that did not write them", model("reader", e.reader_model))),
    h("p.hint", {}, "In its copy a bot changes files and runs commands without asking. Your rules with “never” count there too, and sending work away always asks. A copy keeps work apart, but it is no wall: a command can reach your other files"),
    h("div.bring", {}, button({ class: "small main", disabled: Boolean(p.busy) || !e.name.trim(), onclick: save }, "Save"), small("Back", shut), h("span.grow"), button({ class: "word", onclick: drop }, S.sure === `drop-${e.id}` ? "Really close it for bots?" : "Close it for bots"))];
}

/** The model that a menu is about, and what choosing one does. */
export const codeModel = (whose) => { const e = S.code.edit; return whose === "coder" ? [e.choice, e.model] : [e.reader, e.reader_model]; };
export function chooseCodeModel(whose, choice, model) { const e = S.code.edit; if (whose === "coder") Object.assign(e, { choice, model }); else Object.assign(e, { reader: choice, reader_model: model }); render(); }
