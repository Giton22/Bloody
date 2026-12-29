// Everything of Bloody in one file and back, and what other assistants on that computer know.
import { button, folderName, h, icon, small, toggle } from "/kit.js";
import { S, call, complain, loadHome, loadSettings, render, tell } from "/app.js";
import { askFolder } from "/menus.js";

const page = () => (S.copies ??= { state: undefined, busy: "", look: undefined, off: new Set() });
const size = (bytes) => { let n = bytes, at = 0; while (n >= 1000 && at < 4) { n /= 1024; at += 1; } return `${n >= 10 || Number.isInteger(n) ? Math.round(n) : n.toFixed(1)} ${["bytes", "KB", "MB", "GB", "TB"][at]}`; };
const dayTime = (ms) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Does one thing, see `tend_copies` in the core. Without `what` it only looks. */
export async function tendCopies(what = "", text = "", parts = []) {
  const p = page();
  if (p.busy) return;
  p.busy = what ? `${what} ${text}` : "";
  render();
  try {
    const got = (await call("/api/do/copy", { copy: { what, text, parts } })).copies;
    p.state = got;
    if (got.problem) complain(`${got.problem}.`);
    else if (got.look) { p.look = { ...got.look, what }; p.off = new Set(got.look.parts.filter((part) => !part.on).map((part) => part.id)); document.querySelector(".settings > .scroll, .sub > .scroll")?.scrollTo(0, 0); }
    else if (what === "bring" || what === "move-in") p.look = undefined;
    if (got.said && !got.problem) tell(got.said, got.undo && (what === "bring" || what === "move-in") ? () => tendCopies("undo") : undefined);
    if (what === "bring" || what === "move-in" || what === "undo") { await loadHome(); loadSettings(); }
  } catch (problem) { complain(problem.message); }
  p.busy = "";
  render();
}
export function openCopies() { const p = page(); p.look = undefined; tendCopies(); }

const WHY = { week: "made by itself", update: "made before an update" };
const GROUPS = [["note", "Memory, for every bot"], ["skill", "Skills"], ["rule", "Rules, switched off until you switch them on"]];

/** What would come in, with a box for each thing. */
function lookInside(title, label) {
  const p = page(), { look } = p, moves = look.what === "look-in", chosen = look.parts.filter((part) => !p.off.has(part.id));
  const flip = (part) => { if (!p.off.delete(part.id)) p.off.add(part.id); render(); };
  const lines = (parts) => h("div.card", {}, parts.map((part) => button({ key: part.id, class: "part", role: "checkbox", "aria-checked": String(!p.off.has(part.id)), onclick: () => flip(part) }, h("i", {}, icon("check", 13, { heavy: true })), h("span.about", {}, h("b", {}, part.title), part.about && h("span", {}, part.about)))));
  const group = ([kind, name]) => {
    const parts = look.parts.filter((part) => part.kind === kind);
    if (!parts.length) return undefined;
    const all = parts.every((part) => !p.off.has(part.id));
    return [label(name, parts.length > 1 && button({ class: "word", onclick: () => { for (const part of parts) if (all) p.off.add(part.id); else p.off.delete(part.id); render(); } }, all ? "Pick none" : "Pick all")), lines(parts)];
  };
  const shut = () => { p.look = undefined; render(); };
  return [title(look.title, moves ? `What it knows, from ${look.about}. Nothing changes there.` : `${look.about}.${look.parts.length ? " What you have here now stays, except where it says so." : ""}`),
    !look.parts.length ? h("div.card", {}, h("p.none", {}, moves ? "Nothing in there that Bloody does not have already" : "Everything in there is here already")) : moves ? GROUPS.map(group) : lines(look.parts),
    look.left && h("p.hint", {}, look.left),
    h("div.bring", {}, h("span.grow"), small(look.parts.length ? "Cancel" : "Back", shut), look.parts.length > 0 && button({ class: "small main", disabled: !chosen.length || Boolean(p.busy), onclick: () => tendCopies(moves ? "move-in" : "bring", look.from, chosen.map((part) => part.id)) }, p.busy ? "One moment" : `${moves ? "Bring in" : "Bring back"} ${chosen.length || ""}`.trim()))];
}

export function copiesPage(title, label, row, word) {
  const p = page(), { state } = p;
  if (!state) return [title("Backups"), h("div.card", {}, h("p.none", {}, "Looking"))];
  if (p.look) return lookInside(title, label);
  const busy = Boolean(p.busy), act = (text, what, about, main) => button({ class: `small ${main ? "main" : ""}`, disabled: busy, onclick: () => tendCopies(what, about) }, text);
  return [title("Backups", "A copy of everything in one file, to keep somewhere safe or to take to another computer."),
    h("div.card", {},
      row("Save a copy", "Bots, memory, skills, jobs, settings and sessions. Never passwords or keys", act(p.busy.startsWith("save") ? "Saving" : "Save one now", "save", "", true)),
      state.left && h("p.hint.left-out", {}, state.left),
      row("Every week", state.late ? "The last one is more than a week old. Is the folder still there?" : state.weekly ? "Bloody keeps the last four" : "Off, so you save them yourself", toggle("A copy every week", state.weekly, () => tendCopies("weekly", state.weekly ? "off" : "on"))),
      row("Folder", h("span.path", { title: state.folder }, state.folder, state.cloud && h("em", {}, ` · also goes to ${state.cloud}`)), small("Change", () => askFolder(state.folder, (folder) => tendCopies("folder", folder), "Keep the copies in this folder")), "whole")),
    label("Your backups"),
    h("div.card", {}, state.rows.length ? state.rows.map((one) => h("div.setting", { key: one.path }, h("div.about", {}, h("b", {}, dayTime(one.made_ms)), h("span", {}, [size(one.size), WHY[one.why]].filter(Boolean).join(" · "))), act(p.busy === `look ${one.path}` ? "Checking" : "Look inside", "look", one.path))) : h("p.none", {}, "None yet")),
    h("p.hint", {}, `One from another computer shows up here once its file lies in the folder “${folderName(state.folder)}”`),
    !S.home.server && [label("Move in from another assistant"),
    h("div.card", {}, state.movers.length ? state.movers.map((one) => row(one.name, h("span.path", {}, one.root), act(p.busy === `look-in ${one.id}` ? "Looking" : "Look inside", "look-in", one.id), "whole")) : h("p.none", {}, "None found. Bloody looks for Claude Code, Codex and Hermes"))],
    state.undo && h("p.hint", {}, "Changed your mind about what came in last? ", word("Take it out again", undefined, () => tendCopies("undo")))];
}

/** A way here for somebody who has another assistant already. */
export const moverLine = (word, open) => (S.settings.movers ?? []).length > 0 && h("p.hint", {}, word(`Bring in what ${new Intl.ListFormat("en").format(S.settings.movers)} ${S.settings.movers.length === 1 ? "knows" : "know"}`, undefined, open));
