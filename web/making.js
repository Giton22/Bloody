// What the person makes for themselves: a plugin that a bot wrote for them, their own quick actions, and a copy for somebody else.
import { area, button, focused, h, icon, seen, small } from "/kit.js";
import { S, bots, call, complain, loadHome, loadSettings, loadTalk, phone, render, saveBlob, send, tell } from "/app.js";
import { facts, goodFor, things, told } from "/adding.js";
import { openMenu } from "/menus.js";

const enter = (act) => (event) => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); act(); } };

/** Does it, and gives back what there is afterwards. A refusal is thrown. */
async function order(plugin) {
  const next = (await call("/api/do/plugin", { plugin })).plugins;
  if (next.problem) throw new Error(next.problem);
  if (S.settings?.added) S.settings.added = next;
  return next;
}
const reload = () => Promise.all([S.settings && loadSettings(), loadHome(), S.route.page === "talk" && S.route.id && loadTalk(S.talk?.from)]);

// ---------- What a bot made, below its answer

async function keep(page, bot) {
  if (S.keeps) return;
  S.keeps = page.hash; render();
  try {
    const next = await order({ what: page.update ? "update" : "add", hash: page.hash, bot: page.scoped ? bot : "" }), row = next.rows.find((one) => one.id === next.added);
    // The key is what it still needs, and it goes into the settings.
    const want = next.added && row?.wants.length > 0;
    if (want) tell(`${page.name} is added. It needs your key`, () => goodFor(row), "Finish"); else if (row && !page.update) told(row, `${page.name} is added`); else tell(next.said || `${page.name} is added`);
    await reload();
  } catch (problem) { complain(`${problem.message.replace(/\.$/, "")}.`); }
  S.keeps = ""; render();
}
async function dropMade(page, turn) {
  const { bot, id: session } = S.route, one = { hash: page.hash, bot, session, turn };
  try { await order({ what: "drop-made", ...one }); } catch (problem) { complain(problem.message); return; }
  loadTalk(S.talk?.from);
  tell(`${page.name} is dropped`, async () => { await order({ what: "undrop-made", ...one }).catch((problem) => complain(problem.message)); loadTalk(S.talk?.from); });
}
/** The same page as for a plugin of somebody else, with what would happen in place of a promise. */
export function madeCard({ page, tries }, turn) {
  const key = `made-${page.hash}`, open = S.unfolded.has(key), busy = S.keeps === page.hash, bot = S.madeFor?.hash === page.hash ? S.madeFor.bot : S.route.bot, name = bots().find((row) => row.bot.id === bot)?.bot.name;
  return h("section.offer.newcomer.made", { key, "aria-label": page.update ? `Change ${page.name}?` : `Keep ${page.name}?` }, h("h3", {}, page.update ? `Change ${page.name}?` : `Keep ${page.name}?`), h("p.from", {}, page.origin),
    h("p.claim", {}, page.first), facts(page.update ? page.changes : page.facts), things(key, page.things),
    open && h("div.tries", { ref: seen }, h("p", {}, "With made-up words. Nothing was sent"), facts(tries)),
    h("div.acts", {}, small(busy ? "Adding" : page.update ? "Use it" : "Keep", () => keep(page, bot), true), tries.length > 0 && small(open ? "Hide the try" : "Try", () => { if (open) S.unfolded.delete(key); else S.unfolded.add(key); render(); }), button({ class: "word", onclick: () => dropMade(page, turn.at_ms) }, "Drop"), h("span.grow"),
      page.scoped && !page.update && button({ class: "picker", onclick: (event) => openMenu(event, { kind: "made", hash: page.hash, bot }) }, h("span.cut", {}, bot ? `For ${name}` : "For all bots"), icon("down", 13))));
}
export const madeItems = ({ hash, bot }) => [{ title: "All bots", on: !bot, act: () => { S.madeFor = { hash, bot: "" }; render(); } }, ...bots().map(({ bot: one }) => ({ title: one.name, shape: one.shape, on: one.id === bot, act: () => { S.madeFor = { hash, bot: one.id }; render(); } }))];

// ---------- Quick actions of the person

/** What an answer can become, so that nobody has to write the same thing again. */
export const keepItems = ({ text }) => [
  { icon: "right", title: "A quick action", note: "From your message", act: () => actionFrom(text) },
  { icon: "skill", title: "A skill", note: "From how the bot did this", act: () => send("Offer me a skill made out of this, so that it goes the same way next time.", []) },
];
async function actionFrom(text) {
  try { editAction((await order({ what: "draft-action", text })).draft); } catch (problem) { complain(problem.message); }
}
export function editAction(one = {}) { S.quick = { id: "", name: "", note: "", text: "", ...one, problem: "" }; render(); }
export const ownActions = () => S.home.actions.filter((one) => !one.plugin).map((one) => ({ id: one.id, name: one.name, note: one.note, text: `${one.before}${one.blank}${one.after}` }));

export async function saveAction() {
  const { problem: _, ...action } = S.quick;
  try {
    const next = await order({ what: "save-action", action });
    S.quick = undefined;
    tell(next.said, action.id ? undefined : () => dropAction({ ...action, id: next.added }, true));
    await loadHome();
  } catch (problem) { if (S.quick) S.quick.problem = problem.message; }
  render();
}
async function dropAction(action, quiet) {
  try { await order({ what: "drop-action", action }); } catch (problem) { complain(problem.message); return; }
  S.quick = undefined;
  await loadHome();
  render();
  if (!quiet) tell(`“${action.name}” is deleted`, async () => { await order({ what: "save-action", action }).catch((problem) => complain(problem.message)); await loadHome(); render(); });
}

export function actionDialog() {
  const d = S.quick;
  if (!d) return undefined;
  const shut = () => { S.quick = undefined; render(); }, type = (name) => (event) => { d[name] = event.target.value; d.problem = ""; render(); }, blank = /\[[^\]\n]{1,60}\](?!\()/.test(d.text);
  return h("div.over-all.top", { key: "quick" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.skill", { role: "dialog", "aria-label": d.id ? "Edit the quick action" : "New quick action" }, h("h2", {}, d.id ? "Edit the quick action" : "New quick action"),
    h("label", {}, "Name", h("input.field", { value: d.name, autocomplete: "off", ref: phone() ? undefined : focused, oninput: type("name"), onkeydown: enter(saveAction) })),
    h("label", {}, "What you ask for", area({ class: "field", value: d.text, oninput: type("text") }), h("span", {}, blank ? "What stands in brackets is what you fill in each time" : "Put what changes each time into brackets, like [text]")),
    d.problem && h("p.bad", { role: "alert" }, `${d.problem}.`), h("div.acts", {}, d.id && button({ class: "word", onclick: () => dropAction(ownActions().find((one) => one.id === d.id)) }, "Delete"), h("span.grow"), small("Cancel", shut), small("Save", saveAction, true))));
}
/** In the settings, above the skills. */
export function actionCards(label, word) {
  const own = ownActions();
  return [label("Quick actions", word("Add", "plus", () => editAction())), h("div.card", {}, own.length ? own.map((one) => button({ class: "setting open", key: one.id, onclick: () => editAction(one) }, h("span.about", {}, h("b.cut", {}, one.name), h("span.cut", {}, one.text.replace(/\s+/g, " "))), icon("right", 15)))
    : h("p.none", {}, "A request that you use often, one tap away. You find yours with “/” in a message")) ];
}

// ---------- A copy for somebody else

let round = 0;
export function openShare(pick) { S.share = { picks: pick ? [pick] : [], name: "", by: "", view: undefined, busy: false }; render(); lookAtShare(); }
/** Bloody makes the copy, and this shows every line of it. */
async function lookAtShare() {
  const d = S.share, mine = ++round;
  if (!d.picks.length) { d.view = undefined; render(); return; }
  try { const next = await order({ what: "share", picks: d.picks, text: d.name, by: d.by }); if (S.share === d && mine === round) { d.view = next.share; render(); } } catch (problem) { complain(problem.message); }
}
async function saveShare() {
  const d = S.share;
  if (d.busy || !d.view?.files.length) return;
  d.busy = true; render();
  try {
    const done = await call("/api/do/share-zip", { plugin: { picks: d.picks, text: d.name, by: d.by } });
    saveBlob(done.id, new Blob([Uint8Array.from(atob(done.text), (one) => one.charCodeAt(0))], { type: "application/zip" }));
    S.share = undefined;
    tell(`${done.id} is saved. What you do with it is up to you`);
  } catch (problem) { complain(problem.message); }
  d.busy = false; render();
}
export function shareDialog() {
  const d = S.share;
  if (!d) return undefined;
  const all = S.settings.added.mine, shut = () => { S.share = undefined; render(); }, v = d.view, type = (name) => (event) => { d[name] = event.target.value; render(); clearTimeout(d.wait); d.wait = setTimeout(lookAtShare, 300); };
  const flip = (id) => () => { d.picks = d.picks.includes(id) ? d.picks.filter((one) => one !== id) : [...d.picks, id]; render(); lookAtShare(); };
  return h("div.over-all.top", { key: "share" }, h("div.veil.dim", { onclick: shut }), h("div.dialog.skill.share", { role: "dialog", "aria-label": "Share a copy" }, h("h2", {}, "Share a copy"),
    h("p", {}, "Bloody makes a file that you can give to others. It leaves out keys, folders, addresses and your name, and nothing goes anywhere by itself"),
    h("div.shares", {}, all.map((one) => button({ class: "part", role: "checkbox", "aria-checked": String(d.picks.includes(one.id)), key: one.id, onclick: flip(one.id) }, h("i", {}, icon("check", 13, { heavy: true })), h("span.about", {}, h("b", {}, one.name)), h("small", {}, one.kind)))),
    v && [h("div.two", { key: "names" }, h("label", {}, "Name", h("input.field", { value: d.name, placeholder: v.id, autocomplete: "off", oninput: type("name") })), h("label", {}, "By", h("input.field", { value: d.by, placeholder: "Can stay empty", autocomplete: "off", oninput: type("by") }))),
      v.problem && h("p.bad", { role: "alert" }, `${v.problem}.`), v.files.length > 0 && h("p.left-out", { key: "took" }, v.hid.length ? `Taken out: ${v.hid.join(", ")}. Look for anything else that is only yours` : "This is every line of it. Look for anything that is only yours"),
      v.files.map((file) => h("div.share-file", { key: file.path }, h("small", {}, file.path), h("pre", {}, file.lines.map((line, i) => h("span", { key: `${i}`, class: file.touched.includes(i) ? "touched" : "" }, `${line}\n`)))))],
    h("div.acts", {}, h("span.grow"), small("Cancel", shut), button({ class: "small main", disabled: !v?.files.length || d.busy, onclick: saveShare }, d.busy ? "Saving" : "Save as zip"))));
}
/** Below the plugins. Only there when there is something to share. */
export const shareCard = (label) => S.settings.added.mine.length > 0 && [label("Share"), h("div.card", {}, h("div.setting", {}, h("div.about", {}, h("b", {}, "Something you made"), h("span", {}, "A quick action, a skill or a bot, without anything that is only yours")), small("Share a copy", () => openShare())))];
