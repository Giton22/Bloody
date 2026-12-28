// Discord on the page of the connections: a bot that the person made there. See discord.blood in the core.
import { agoWords, button, count, focused, h, icon, seen, small, toggle } from "/kit.js";
import { S, call, loadHome, render, tell, thatPlace } from "/app.js";

const page = () => (S.discord ??= { open: "", token: "", reads: true, leave: true, busy: "", problem: "" });
const show = (what) => { Object.assign(page(), { open: page().open === what ? "" : what, token: "", problem: "" }); render(); };
const NEW = "https://discord.com/developers/applications?new_application=true";

async function tend(what) {
  const now = page();
  if (now.busy) return;
  now.busy = what; now.problem = ""; render();
  try {
    const next = (await call("/api/do/discord", { choice: what, key: what === "connect" ? now.token.trim() : "", reads: now.reads })).discord;
    if (!["check", "seen", "read", "unread"].includes(what)) { Object.assign(now, { open: "", token: "" }); tell(what === "connect" ? (next.link.servers.length ? "Your bots can answer on Discord now" : `${next.link.name} is connected. Invite it to a server`) : "Discord is disconnected"); }
  } catch (problem) { now.problem = problem.message; }
  now.busy = "";
  await loadHome().catch(() => {});
  render();
}

/** Two things to do there, and one here. */
function makeForm(again) {
  const now = page(), busy = Boolean(now.busy);
  return h("form.key-form.chat-make", { key: "chat-make", ref: seen, onsubmit: (event) => { event.preventDefault(); if (now.token.trim() && !busy) tend("connect"); } },
    h("ol.to-do", {}, h("li", {}, h("div.about", {}, h("b", {}, again ? "Open your bot on Discord" : "Make a bot on Discord"), h("span", {}, again ? "Choose it there and open the page “Bot”" : "Press “New Application” and give it a name. Your own account stays out of it")), h("a.small", { href: again ? NEW.split("?")[0] : NEW, target: "_blank", rel: "noopener noreferrer" }, "Open Discord’s page")),
      h("li", {}, h("div.about", {}, h("b", {}, "Copy its token"), h("span", {}, "On its page “Bot”, press “Reset Token”. Discord shows it once"))),
      h("li", {}, h("div.about", {}, h("b", {}, "Paste it here"), h("span", {}, S.settings?.windows_keeps ? "Windows keeps it on that computer" : `It stays on ${thatPlace()}`)))),
    h("div.typed", {}, h("input.field", { type: "password", value: now.token, placeholder: "Token of the bot", "aria-label": "Token of the bot", autocomplete: "off", ref: focused, oninput: (event) => { now.token = event.target.value; now.problem = ""; render(); } }), h("button.connect", { type: "submit", disabled: busy || !now.token.trim() }, now.busy === "connect" ? "Asking" : "Connect")),
    now.problem && h("p.bad", { key: "bad", role: "alert" }, now.problem),
    h("div.setting.hub-leave", {}, h("div.about", {}, h("b", {}, "Let it read along in its channels"), h("span", {}, "So it knows what people talk about. Without this it only sees what is written to it")), toggle("Let it read along in its channels", now.reads, () => { now.reads = !now.reads; render(); })),
    h("div.hub-acts", {}, small("Cancel", () => show(""))));
}

function dropForm({ link, rules }) {
  const now = page(), busy = Boolean(now.busy), many = link.servers.length;
  return h("div.key-form.hub-drop", { key: "chat-drop", ref: seen }, h("p.rights", {}, `Bloody forgets the token. What the bot wrote on Discord stays${rules ? ", and your rules wait" : ""}.`),
    many > 0 && h("div.setting.hub-leave", {}, h("div.about", {}, h("b", {}, many === 1 ? `Take it out of ${link.servers[0].name} too` : `Take it out of its ${many} servers too`)), toggle("Take it out of its servers too", now.leave, () => { now.leave = !now.leave; render(); })),
    h("div.hub-acts", {}, button({ class: "small main", disabled: busy, onclick: () => tend(now.leave && many ? "leave" : "drop") }, busy ? "Disconnecting" : "Disconnect"), small("Cancel", () => show(""))));
}

function noteOf({ state, link, problem, heard_ms }) {
  if (state === "off") return "Somebody calls your bot in a channel, and it answers";
  if (link.problem) return problem;
  if (state === "invite") return `${link.name} is on no server yet`;
  if (state === "tries") return problem ? `${problem}. Bloody tries again by itself` : `${link.name} is on its way there`;
  const { servers } = link;
  return [`${link.name} · ${servers.length < 3 ? servers.map((one) => one.name).join(" and ") : count(servers.length, "server")}`, heard_ms && `last heard ${agoWords(heard_ms)}`].filter(Boolean).join(" · ");
}

export function chatCard() {
  const one = S.home.discord, now = page(), { link, state, invite, left } = one, on = state !== "off", bad = Boolean(link.problem), busy = Boolean(now.busy);
  const act = (text, run, main) => button({ class: `small ${main ? "main" : ""}`, disabled: busy, onclick: run }, text);
  const go = (text, main) => h(`a.small${main ? ".main" : ""}`, { href: invite, target: "_blank", rel: "noopener noreferrer" }, text);
  return h("div.card.reach.discord", { key: "discord" }, h("div.setting.place", {}, icon("chat", 18), h("div.about", {}, h("b", {}, "Discord"), h("span", { class: bad || (state === "tries" && one.problem) ? "plain" : "" }, noteOf(one))),
      now.open !== "drop" && on && act("Disconnect", () => show("drop")), !now.open && (!on ? act("Connect a bot", () => show("make"), true) : bad ? act("Paste a new token", () => show("make"), true) : go(state === "invite" ? "Invite it" : "Add a server", state === "invite"))),
    now.open === "make" && makeForm(on), now.open === "drop" && dropForm(one),
    on && !bad && !now.open && state !== "invite" && h("div.setting.way.chat-reads", { key: "reads" }, h("div.about", {}, h("p", {}, "Reads along in its channels"), !link.reads && h("small", {}, "Off, so it only sees what is written to it")), toggle("Reads along in its channels", link.reads, () => tend(link.reads ? "unread" : "read"))),
    left.name && !on && h("div.setting.way.hub-left", { key: "chat-left" }, h("div.about", {}, h("p", {}, h("b", {}, left.name), " still is on Discord. Only you can delete it there")), small("Done", () => tend("seen")), h("a.small", { href: left.page, target: "_blank", rel: "noopener noreferrer" }, "Go to its page")),
    !now.open && now.problem && h("p.bad", { role: "alert" }, now.problem));
}
