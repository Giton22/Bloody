// GitHub on the page of the connections: the person's own bot there, or their login. See hubbot.blood in the core.
import { agoWords, button, count, focused, h, icon, small, toggle } from "/kit.js";
import { S, bots, call, copyText, loadHome, render, tell, thatPlace } from "/app.js";
import { HUB, openMenu } from "/menus.js";

const page = () => (S.hub ??= { open: "", token: "", org: "", team: false, leave: true, busy: "", problem: "", go: "", until: 0 });
const link = () => S.home.github;
const repos = () => link().bot.installs.flatMap((one) => (one.paused ? [] : one.repos));
/** Where the person chooses the repositories of their bot. */
const choosing = () => `https://github.com/apps/${link().bot.slug}/installations/new`;
const here = () => S.route.page === "settings" && S.route.tab === "connections";

const show = (what) => { Object.assign(page(), { open: page().open === what ? "" : what, token: "", problem: "", go: "", until: 0 }); render(); };

/** Asks the gateway for something about GitHub. A quiet one leaves the buttons alone. */
export async function tendHub(what, quiet) {
  const hub = page();
  if (hub.busy) return;
  if (!quiet) { hub.busy = what; hub.problem = ""; render(); }
  try {
    const next = (await call("/api/do/github", { choice: what, key: what === "token" ? hub.token : "", text: what === "make" && hub.team ? hub.org.trim() : "", path: what === "make" ? location.origin : "" })).github;
    hub.gh = next.gh; hub.name = next.gh_account; hub.left = next.left;
    if (what === "make") hub.go = next.go;
    else if (!["check", "look", "seen"].includes(what)) { Object.assign(hub, { open: "", token: "", go: "" }); tell(what === "drop" || what === "leave" ? "GitHub is disconnected" : "Your bots can look at GitHub now"); }
  } catch (problem) { if (!quiet) hub.problem = problem.message; }
  if (!quiet) hub.busy = "";
  await loadHome();
  render();
}

/** The page for the new bot opens in a tab of its own. Browsers allow that only right after a press. */
async function make() {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  await tendHub("make");
  const { go } = page();
  if (go && tab) tab.location = go; else tab?.close();
  if (go) watch();
}

const marks = () => repos().map((one) => one.id).join();
/** Looks now and then whether something came of what the person does on GitHub, for ten minutes at most. */
let timer;
function watch() {
  const hub = page(), before = link().way === "bot" ? marks() : "";
  hub.until = Date.now() + 600000;
  clearTimeout(timer);
  const look = async () => {
    if (S.hub !== hub || !here() || Date.now() > hub.until) return;
    if (link().way === "bot") {
      if (hub.go) { Object.assign(hub, { go: "", open: "" }); tell("Your GitHub bot is there"); render(); }
      if (!document.hidden) await tendHub("check", true);
      if (marks() !== before) { hub.until = 0; tell(repos().length ? "Your bots can look at GitHub now" : "Your GitHub bot sees nothing now"); return; }
    }
    timer = setTimeout(look, link().way === "bot" ? 4000 : 1000);
  };
  timer = setTimeout(look, 1000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.home && here() && link().way === "bot") tendHub("check", true); });

function makeForm() {
  const hub = page(), busy = Boolean(hub.busy);
  if (hub.go) return h("div.key-form.hub-make", { key: "hub-go" }, h("p.rights", {}, "GitHub is open in another tab. Give your bot a name there and press “Create GitHub App”. Then choose the repositories that it may see."),
    h("div.hub-acts", {}, h("a.small", { href: hub.go, target: "_blank", rel: "noopener noreferrer" }, "Open it again"), small("Cancel", () => show(""))));
  const choose = (team) => { hub.team = team; hub.problem = ""; render(); };
  return h("form.key-form.hub-make", { key: "hub-make", onsubmit: (event) => { event.preventDefault(); if (!busy && (!hub.team || hub.org.trim())) make(); } },
    h("p.rights", {}, "Your bots get a name of their own on GitHub and write there with it, never with yours. Only you can use it, and you choose the repositories."),
    h("div.hub-for", {}, h("div.segments", { role: "radiogroup", "aria-label": "Whose repositories" }, [[false, "My account"], [true, "An organization"]].map(([team, text]) => button({ role: "radio", "aria-checked": String(hub.team === team), onclick: () => choose(team) }, text))),
      hub.team && h("input.field", { value: hub.org, placeholder: "Its name on GitHub", "aria-label": "Name of the organization", autocomplete: "off", autocapitalize: "off", spellcheck: "false", ref: focused, oninput: (event) => { hub.org = event.target.value; hub.problem = ""; render(); } })),
    h("div.hub-acts", {}, button({ class: "small main", type: "submit", disabled: busy || (hub.team && !hub.org.trim()) }, busy ? "Asking" : "Go on to GitHub"), small("Cancel", () => show(""))));
}

const tokenForm = () => { const hub = page(), busy = Boolean(hub.busy); return h("form.key-form", { key: "hub-form", onsubmit: (event) => { event.preventDefault(); if (hub.token.trim() && !busy) tendHub("token"); } }, h("div.typed", {}, h("input.field", { type: "password", value: hub.token, placeholder: "Paste a token", "aria-label": "Token", autocomplete: "off", ref: focused, oninput: (event) => { hub.token = event.target.value; hub.problem = ""; render(); } }), h("button.connect", { type: "submit", disabled: busy || !hub.token.trim() }, hub.busy === "token" ? "Asking" : "Connect")),
  h("p.rights", {}, "Choose the repositories that your bots may see. It needs to read Contents, Issues and Pull requests, and to write the last two if a bot may write."), h("div.form-foot", {}, h("span.grow", {}, S.settings?.windows_keeps ? "Windows keeps it on that computer" : `Stays on ${thatPlace()}`), h("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", rel: "noopener noreferrer" }, "Make one on GitHub"))); };

/** What GitHub's own program needs before its login can be used. */
const programRow = (act) => h("div.setting.way", {}, page().gh === "out" ? [h("div.about", {}, h("p", {}, "Run ", h("code", {}, "gh auth login"), ` in a terminal on ${thatPlace()}`)), act("Copy", () => copyText("gh auth login")), act(page().busy === "check" ? "Looking" : "Look again", () => tendHub("check"))]
  : [h("div.about", {}, h("p", {}, "This needs GitHub’s own program, with you signed in")), h("a.small", { href: "https://cli.github.com", target: "_blank", rel: "noopener noreferrer" }, "Get GitHub CLI")]);

/** What stops and what stays, before the bot goes. */
function dropForm() {
  const hub = page(), many = link().bot.installs.length, busy = Boolean(hub.busy);
  return h("div.key-form.hub-drop", { key: "hub-drop" }, h("p.rights", {}, "Bloody forgets the keys of the bot. What it wrote on GitHub stays."),
    many > 0 && h("div.setting.hub-leave", {}, h("div.about", {}, h("b", {}, "Take it out of the repositories too")), toggle("Take it out of the repositories too", hub.leave, () => { hub.leave = !hub.leave; render(); })),
    h("div.hub-acts", {}, button({ class: "small main", disabled: busy, onclick: () => tendHub(hub.leave && many ? "leave" : "drop") }, busy ? "Disconnecting" : "Disconnect"), small("Cancel", () => show(""))));
}

function noteOf(when) {
  const hub = page(), { way, account, problem, bot } = link();
  if (way && problem) return `${problem}. It last worked ${when}`;
  if (way !== "bot") return way ? `As ${account} · checked ${when}` : "Issues, pull requests, code and releases";
  const all = repos();
  if (!all.length) return bot.installs.some((one) => one.paused) ? `${account} is held back on GitHub` : hub.until > Date.now() ? `${account} waits for the repositories that you choose on GitHub` : `${account} sees no repositories yet`;
  return `${account} · ${all.length < 3 ? all.map((one) => one.name).join(" and ") : count(all.length, "repository", "repositories")}`;
}

/** `after` stands between the connection and what each bot may do with it. */
export function hubCard(label, row, picker, word, after) {
  const hub = page(), { way, problem, checked_ms } = link(), bad = Boolean(way && problem), busy = Boolean(hub.busy), own = way === "bot", ready = hub.gh === "ready";
  const act = (text, run, main) => button({ class: `small ${main ? "main" : ""}`, disabled: busy, onclick: run }, text);
  const login = () => (ready ? tendHub("gh") : show("cli"));
  const drop = () => { if (own) return show("drop"); if (S.sure !== "hub") { S.sure = "hub"; render(); return; } S.sure = ""; tendHub("drop"); };
  const main = hub.open ? null : !way ? act("Create my GitHub bot", () => show("make"), true)
    : own ? (bad ? act("Make a new one", () => show("make"), true) : h(`a.small${repos().length ? "" : ".main"}`, { href: choosing(), target: "_blank", rel: "noopener noreferrer", onclick: () => { watch(); render(); } }, repos().length ? "Change repositories" : "Choose repositories"))
    : bad && (ready || way === "token") ? act("Sign in again", way === "token" ? () => show("token") : login, true) : null;
  return [h("div.card.reach", { key: "hub" }, h("div.setting.place", {}, icon("branch", 18), h("div.about", {}, h("b", {}, "GitHub"), h("span", { class: bad ? "plain" : "" }, noteOf(agoWords(checked_ms)))), way && hub.open !== "drop" && act(S.sure === "hub" ? "Really?" : "Disconnect", drop), main),
      hub.open === "make" && makeForm(), hub.open === "token" && tokenForm(), hub.open === "drop" && dropForm(), (hub.open === "cli" || (bad && way === "gh" && !ready)) && hub.gh && programRow(act),
      hub.left?.name && h("div.setting.way.hub-left", { key: "hub-left" }, h("div.about", {}, h("p", {}, h("b", {}, hub.left.name), " still is on GitHub. Only you can delete it there")), small("Done", () => tendHub("seen", true)), h("a.small", { href: hub.left.page, target: "_blank", rel: "noopener noreferrer" }, "Go to its page")),
      hub.problem && h("p.bad", { role: "alert" }, hub.problem)),
    !own && !hub.open && hub.gh && h("div.hub-other", { key: "hub-other" }, way ? word("Create my GitHub bot instead", undefined, () => show("make")) : [word("Use my GitHub login", undefined, login), word("Use a token", undefined, () => show("token")), h("span", {}, "Then your bots write as you")]),
    after, way && [label("What each bot may do on GitHub"), h("div.card", {}, bots().map(({ bot }) => row(bot.name, HUB[bot.github || "look"][1], picker(HUB[bot.github || "look"][0], (event) => openMenu(event, { kind: "hub", id: bot.id })), "whole")))]];
}
