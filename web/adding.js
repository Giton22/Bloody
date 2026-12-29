// The plugins that a person has, and what each one brought.
import { button, h, icon, seen, small, toggle } from "/kit.js";
import { S, bots, call, complain, goSettings, loadHome, loadSettings, phone, render, tell } from "/app.js";
import { openMenu } from "/menus.js";
import { mini, wear } from "/pages.js";

const plug = () => (S.plug ??= { busy: "", open: "", read: "" });

/** Does it, and gives back what there is afterwards, or nothing if it went wrong. */
async function order(plugin) {
  S.settings ?? await loadSettings();
  const at = plug();
  if (at.busy) return undefined;
  at.busy = plugin.what; render();
  let next, wrong = "";
  try { next = (await call("/api/do/plugin", { plugin })).plugins; wrong = next.problem; } catch (problem) { wrong = problem.message.replace(/\.$/, ""); }
  at.busy = "";
  if (next) S.settings.added = next;
  if (wrong) complain(`${wrong}.`);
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

/** Puts the new version in the place of the one that is here, or the one before back. The other one stays for the way back. */
async function swap(plugin) {
  const next = await change(plugin);
  if (!next) return;
  plug().read = "";
  tell(next.said, () => swap({ what: "back", id: next.added }));
  render();
}
/** Says that it is here. A look can be put on right away, and a search of one place used. */
export function told(row, text) {
  const look = row.things.find((one) => one.look)?.look;
  tell(text, row.offers ? async () => { const next = await change({ what: "use", id: row.id }); if (next?.said) tell(next.said); } : look && !row.wants.length ? () => wear(look) : undefined, "Use it");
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

/** The bots that can have it. */
export function whoItems({ id }) {
  const now = S.settings.added.rows.find((one) => one.id === id)?.bot;
  const pick = (bot) => () => { S.menu = undefined; if (bot !== now) change({ what: "scope", id, bot }); };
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

function added(row) {
  const at = plug(), all = S.settings.added, on = row.on && !all.off && !all.plain, open = at.open === row.id, sure = S.sure === `plugin-${row.id}`;
  const unready = S.home.servers.some((one) => row.servers.includes(one.id) && (one.problem || one.env.some((value) => !value.ready)));
  const whose = () => row.scoped && on && button({ class: "picker", "aria-label": `Who has ${row.name}`, onclick: (event) => openMenu(event, { kind: "plug", id: row.id }) }, h("span.cut", {}, row.bot_name || "All bots"), icon("down", 13));
  return h("div.plugin", { key: row.id }, h("div.setting", {}, button({ class: "about", "aria-expanded": String(open), onclick: () => { at.open = open ? "" : row.id; at.read = ""; S.sure = ""; render(); } }, h("b.cut", {}, row.name), h("span.cut", { class: on && row.wrong ? "bad" : "" }, on ? row.wrong || row.brief : "Switched off")),
    on && (row.wants.length > 0 || unready) && small("Finish", () => finish(row), true), !phone() && whose(), !all.off && !all.plain && toggle(row.name, row.on, () => change({ what: row.on ? "off" : "on", id: row.id }))),
  open && h("div.more", {}, phone() && whose(), facts([{ about: "From", text: `${row.from}${row.version ? `, version ${row.version}` : ""}` }, ...(row.by ? [{ about: "By", text: row.by }] : []), { about: "Last used", text: row.used }, ...row.facts]), things(row.id, row.things),
    sure && row.missed.map((text) => h("p.missed", { key: text }, `${text}`)),
    h("div.acts", {}, row.link && h("a.word", { href: row.link, target: "_blank", rel: "noopener noreferrer" }, "Look at it on GitHub"), row.back && button({ class: "word", onclick: () => swap({ what: "back", id: row.id }) }, row.back), h("span.grow"), button({ class: "word", onclick: () => remove(row) }, sure ? "Really remove it?" : "Remove"))));
}

/** Above what comes with Bloody: what the person has, and the way to more. */
export function addedCards(label) {
  const all = S.settings.added;
  return [all.rows.length > 0 && [label("Added by you", !all.plain && button({ class: "word", onclick: () => change({ what: all.off ? "all-on" : "all-off" }) }, all.off ? "Switch them on again" : "Switch all off")), h("div.card.added", {}, all.rows.map(added)), all.plain && h("p.hint", {}, "Bloody was started without plugins, so they all rest")],
    h("p.hint", {}, "Ask a bot for a new one, such as “Add Kagi as a search” or “Make me a look in dark green”")];
}
