// The plugins that a person added, and the page that says what one brings before it is added. Bloody made that page from the files.
import { button, h, icon, seen, small, toggle } from "/kit.js";
import { S, bots, call, complain, goSettings, loadHome, loadSettings, phone, render, tell, thatPlace } from "/app.js";
import { openShare, shareCard } from "/making.js";
import { openMenu } from "/menus.js";
import { mini, wear } from "/pages.js";

const plug = () => (S.plug ??= { text: "", busy: "", pick: "", bot: "", open: "", read: "", page: undefined, picks: [], problem: "" });
const nameOf = (bot) => bots().find((row) => row.bot.id === bot)?.bot.name ?? bot;

/** Does it, and gives back what there is afterwards, or nothing if it went wrong. */
async function order(plugin) {
  S.settings ?? await loadSettings();
  const at = plug();
  if (at.busy) return undefined;
  at.busy = plugin.what; at.problem = ""; render();
  let next, wrong = "";
  try { next = (await call("/api/do/plugin", { plugin })).plugins; wrong = next.problem; } catch (problem) { wrong = problem.message.replace(/\.$/, ""); }
  at.busy = "";
  if (next) S.settings.added = next;
  if (plugin.what === "seek" || plugin.what === "look") { if (next?.page?.update) Object.assign(at, { page: next.page, picks: [], text: "", open: next.page.id, read: "" }); else if (next?.said) { at.text = ""; tell(next.said); } }
  if (wrong && plugin.what === "look") at.problem = wrong; else if (wrong) complain(`${wrong}.`);
  render();
  return wrong ? undefined : next;
}
/** The same, with everything that it changes elsewhere. */
async function change(plugin) {
  const next = await order(plugin);
  await Promise.all([loadSettings(), loadHome()]);
  render();
  return next;
}

async function look(text) {
  if (!text.trim() || plug().busy) return;
  plug().pick = text.trim();
  const next = await order({ what: "look", text: text.trim() }), at = plug();
  if (!next || next.said || next.page?.update) return;
  Object.assign(at, { text: "", open: "", read: "", bot: S.route.bot || "bloody", page: next.page, picks: next.picks });
  render();
  requestAnimationFrame(() => document.querySelector(".newcomer")?.scrollIntoView({ block: "nearest" }));
}
export function later() {
  const at = plug(), { page } = at;
  Object.assign(at, { page: undefined, picks: [] });
  render();
  if (page) order({ what: "later", hash: page.hash });
  if (!phone() && !page?.update) requestAnimationFrame(() => document.querySelector(".add-plugin .field")?.focus());
}
/** The page that waits for a yes, so that Escape can close it. */
export const offers = () => Boolean(S.plug?.page || S.plug?.picks.length);

/** Puts the new version in the place of the one that is here, or the one before back. The other one stays for the way back. */
async function swap(plugin) {
  const next = await change(plugin);
  if (!next) return;
  Object.assign(plug(), { page: undefined, read: "" });
  tell(next.said, () => swap({ what: "back", id: next.added }));
  render();
}
/** Says that it is here. A look can be put on right away, and a search of one place used. */
export function told(row, text) {
  const look = row.things.find((one) => one.look)?.look;
  tell(text, row.offers ? async () => { const next = await change({ what: "use", id: row.id }); if (next?.said) tell(next.said); } : look && !row.wants.length ? () => wear(look) : undefined, "Use it");
}
async function add(page) {
  const at = plug(), next = await change({ what: "add", hash: page.hash, bot: page.scoped ? at.bot : "" });
  if (!next) return;
  Object.assign(at, { page: undefined, picks: [], open: "" });
  const row = next.rows.find((one) => one.id === next.added);
  if (!row) { render(); return; }
  told(row, `${row.name} is added${row.bot_name ? ` for ${row.bot_name}` : ""}`);
  // The key is the next thing that a person wants to do.
  const want = S.settings.search.rows.find((one) => row.wants.includes(one.id));
  if (want) S.seek = { open: want.id, address: want.address, key: "", busy: false, problem: "" };
  render();
}
async function remove(row) {
  if (S.sure !== `plugin-${row.id}`) { S.sure = `plugin-${row.id}`; render(); return; }
  S.sure = "";
  if (await change({ what: "remove", id: row.id })) tell(`${row.name} is removed`);
}
/** Leads to what it still needs: a key for its search or its models, or a value for its program. */
function finish(row) {
  const want = S.settings.search.rows.find((one) => row.wants.includes(one.id));
  if (want) { S.seek = { open: want.id, address: want.address, key: "", busy: false, problem: "" }; render(); return; }
  goSettings(row.wants.length ? "models" : "connections");
}

/** The same from a page where the settings are not open. */
export async function goodFor(row) { goSettings("plugins"); await loadSettings(); finish(row); }

/** The bots that can have it. An empty `id` is the page of one that is not added yet. */
export function whoItems({ id }) {
  const at = plug(), now = id ? S.settings.added.rows.find((one) => one.id === id)?.bot : at.bot;
  const pick = (bot) => () => { S.menu = undefined; if (!id) { at.bot = bot; render(); } else if (bot !== now) change({ what: "scope", id, bot }); };
  return [{ title: "All bots", on: !now, act: pick("") }, ...bots().map(({ bot }) => ({ title: bot.name, shape: bot.shape, on: now === bot.id, act: pick(bot.id) }))];
}

export const facts = (all) => h("dl.known", {}, all.map((one, i) => h("div", { key: `${i}` }, h("dt", {}, one.about), h("dd", { class: one.about === "Starts" ? "mono" : "" }, one.text))));
/** Everything in a plugin. One with words opens to show them, as text and nothing else. */
export function things(of, all) {
  const at = plug();
  return h("div.things", {}, all.map((one, i) => {
    const key = `${of}/${i}`, open = at.read === key, inside = [h("span.kind", {}, one.kind), h("b", {}, one.name), h("span.cut.note", {}, one.note), one.text && icon("down", 14)];
    return h("div.thing", { key }, one.text ? button({ class: "line", "aria-expanded": String(open), onclick: () => { at.read = open ? "" : key; render(); } }, inside) : h("div.line", {}, inside), one.look && h("div.frame", {}, mini(one.look)), open && h("pre", {}, one.change === "Changed" ? one.text.split("\n").map((text, k) => h("span", { key: `${k}`, class: text.startsWith("+") ? "add" : text.startsWith("-") ? "del" : "" }, `${text}\n`)) : one.text));
  }));
}

const READ = "Somebody of us read this version";
/** What a new version would do differently, below the version that is here. */
function newer(page) {
  const at = plug();
  return h("section.newcomer.newer", { key: "newer", ref: seen, "aria-label": `Update ${page.name}?` }, h("h3", {}, `Update ${page.name}?`), h("p.from", {}, page.origin),
    h("p.claim", {}, page.first), page.read && h("p", {}, READ), page.risky && h("p", {}, "It can do what you can do, so only update what you trust"), facts(page.changes), things("page", page.things),
    h("div.acts", {}, button({ class: "big yes", disabled: Boolean(at.busy), onclick: () => swap({ what: "update", hash: page.hash }) }, at.busy === "update" ? "Updating" : "Update"), button({ class: "big", onclick: later }, "Not now")));
}
function offer(page) {
  const at = plug(), who = at.bot ? nameOf(at.bot) : "all bots";
  return h("section.card.newcomer", { key: "offer", "aria-label": `Add ${page.name}?` }, h("h3", {}, `Add ${page.name}?`), h("p.from", {}, page.origin),
    h("p.claim", {}, page.first), page.read && h("p", {}, READ), page.risky && h("p", {}, "It can do what you can do, so only add what you trust"),
    facts([...page.facts, ...(page.about ? [{ about: "The author says", text: `“${page.about}”` }] : [])]), things("page", page.things),
    page.tells.length > 0 && h("div.tells", {}, h("p", {}, "Its text tells somebody to run something. A bot asks you before it does"), h("pre", {}, page.tells.map((one) => `${one.from}: ${one.line}`).join("\n"))),
    h("div.acts", {}, button({ class: "big yes", disabled: Boolean(at.busy), onclick: () => add(page) }, at.busy === "add" ? "Adding" : page.scoped ? `Add for ${who}` : "Add"), button({ class: "big", onclick: later }, "Not now"), h("span.grow"),
      page.scoped && button({ class: "picker", onclick: (event) => openMenu(event, { kind: "plug", id: "" }) }, h("span.cut", {}, at.bot ? `Try with ${who} first` : "For all bots"), icon("down", 13))));
}
/** The list of what somebody of us read. A line leads to its page, or to the plugin if it is here. */
function listed(label) {
  const at = plug(), all = S.settings.added.list;
  const show = (one) => { if (!one.added) { look(one.address); return; } Object.assign(at, { open: one.id, read: "" }); render(); requestAnimationFrame(() => document.querySelector(".card.added [aria-expanded=true]")?.scrollIntoView({ block: "center" })); };
  return [label("From the list", button({ class: "word", onclick: async () => { const next = await order({ what: "list" }); if (next) tell(next.said); } }, at.busy === "list" ? "Looking" : "Look for new ones")),
    all.length > 0 && h("div.card.listed", { key: "listed" }, all.map((one) => button({ class: "line", key: one.id, "aria-label": `${one.name}. ${one.about}. ${one.added ? "Added" : one.brings}`, onclick: () => show(one) }, h("span.about", {}, h("b", {}, one.name), h("span", {}, one.about)), h("span.brings", {}, at.busy === "look" && at.pick === one.address ? "Looking" : one.added ? "Added" : one.brings), icon(one.added ? "check" : "right", 14)))),
    h("p.hint", { key: "listed-hint" }, "Somebody of us read these versions. You see what one brings before it is added")];
}
const picks = (all) => h("section.card.newcomer.several", { key: "picks", "aria-label": "Several plugins" }, h("h3", {}, `There are ${all.length} plugins in there`),
  all.map((one) => button({ class: "one-of", key: one.address, onclick: () => look(one.address) }, h("b.cut", {}, one.name), icon("right", 14))), h("div.acts", {}, small("Not now", later)));

function added(row) {
  const at = plug(), all = S.settings.added, on = row.on && !all.off && !all.plain, open = at.open === row.id, sure = S.sure === `plugin-${row.id}`;
  const unready = S.home.servers.some((one) => row.servers.includes(one.id) && (one.problem || one.env.some((value) => !value.ready)));
  const whose = () => row.scoped && on && button({ class: "picker", "aria-label": `Who has ${row.name}`, onclick: (event) => openMenu(event, { kind: "plug", id: row.id }) }, h("span.cut", {}, row.bot_name || "All bots"), icon("down", 13));
  return h("div.plugin", { key: row.id }, h("div.setting", {}, button({ class: "about", "aria-expanded": String(open), onclick: () => { at.open = open ? "" : row.id; at.read = ""; S.sure = ""; render(); } }, h("b.cut", {}, row.name), h("span.cut", { class: on && row.wrong ? "bad" : "" }, on ? row.wrong || row.brief : "Switched off")),
    on && (row.wants.length > 0 || unready) && small("Finish", () => finish(row), true), !phone() && whose(), !all.off && !all.plain && toggle(row.name, row.on, () => change({ what: row.on ? "off" : "on", id: row.id }))),
  open && at.page?.update && at.page.id === row.id ? h("div.more", {}, newer(at.page)) : open && h("div.more", {}, phone() && whose(), facts([{ about: "From", text: `${row.from}${row.version ? `, version ${row.version}` : ""}` }, ...(row.by ? [{ about: "By", text: row.by }] : []), { about: "Last used", text: row.used }, ...row.facts]), things(row.id, row.things),
    sure && row.missed.map((text) => h("p.missed", { key: text }, `${text}`)),
    h("div.acts", {}, row.link && h("a.word", { href: row.link, target: "_blank", rel: "noopener noreferrer" }, "Look at it on GitHub"), row.made ? button({ class: "word", onclick: () => openShare(`plugins/${row.id}`) }, "Share a copy") : button({ class: "word", onclick: () => order({ what: "seek", id: row.id }) }, at.busy === "seek" ? "Looking" : "Look for updates"), row.back && button({ class: "word", onclick: () => swap({ what: "back", id: row.id }) }, row.back), h("span.grow"), button({ class: "word", onclick: () => remove(row) }, sure ? "Really remove it?" : "Remove"))));
}

/** Above what comes with Bloody: what the person added, and the way to more. */
export function addedCards(label) {
  const at = plug(), all = S.settings.added, looks = at.busy === "look";
  return [all.rows.length > 0 && [label("Added by you", !all.plain && button({ class: "word", onclick: () => change({ what: all.off ? "all-on" : "all-off" }) }, all.off ? "Switch them on again" : "Switch all off")), h("div.card.added", {}, all.rows.map(added)), all.plain && h("p.hint", {}, "Bloody was started without plugins, so they all rest")],
    label("Add a plugin"),
    at.page && !at.page.update ? offer(at.page) : at.picks.length ? picks(at.picks) : h("form.card.add-plugin", { key: "add-plugin", onsubmit: (event) => { event.preventDefault(); look(at.text); } },
      h("div.typed", {}, h("input.field", { value: at.text, placeholder: "github.com/somebody/something", "aria-label": `Address on GitHub, or a folder on ${thatPlace()}`, inputmode: "url", autocomplete: "off", autocapitalize: "off", spellcheck: "false", oninput: (event) => { at.text = event.target.value; at.problem = ""; render(); } }), button({ class: "connect", type: "submit", disabled: looks || !at.text.trim() }, looks ? "Looking" : "Look at it")),
      at.problem && h("p.bad", { role: "alert", key: at.problem, ref: seen }, `${at.problem}.`), h("p.under", {}, `You see what it brings before anything is added. A folder on ${thatPlace()} works too. Or ask a bot to make one, such as “Add Kagi as a search”`)),
    !offers() && listed(label),
    shareCard(label)];
}
