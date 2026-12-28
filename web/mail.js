// The mail accounts of the person on the page of the connections, and what each bot may do with them.
import { agoWords, button, focused, h, icon } from "/kit.js";
import { S, bots, call, loadHome, render, tell, thatPlace } from "/app.js";
import { openMenu } from "/menus.js";

const page = () => (S.mail ??= { open: false, address: "", key: "", server: "", asks: false, problem: "", busy: "" });
/** What a bot may do with the mail, as the gateway says it. */
export const mailLevel = (bot) => S.home.mail_levels.find((one) => one.name === (bot.mail || "draft"));
export const boxes = () => S.home?.mail ?? [];

const hostOf = (address) => { const domain = address.trim().toLowerCase().split("@")[1]; return domain && S.home.mail_hosts.find((one) => one.ends.includes(domain)); };

/** Connects or forgets an account. A problem comes back with the answer. */
export async function tendMail(choice, address = "") {
  const mail = page();
  if (choice === "drop" && S.sure !== `mail-${address}`) { S.sure = `mail-${address}`; render(); return; }
  if (mail.busy) return;
  Object.assign(mail, { busy: choice, problem: "" }); S.sure = ""; render();
  try {
    const got = (await call("/api/do/mail", { choice, text: address, key: choice === "add" ? mail.key : "", path: choice === "add" ? mail.server : "" })).mail;
    mail.problem = got.problem; mail.asks ||= got.asks_server;
    if (choice === "add" && !got.problem) { S.mail = undefined; tell(`Your bots can read ${address.trim()} now`); }
    if (choice === "drop" && !got.problem) tell(`${address} is disconnected`);
  } catch (problem) { mail.problem = problem.message; }
  mail.busy = "";
  await loadHome();
  render();
  // Whatever was wrong with the password, the next try begins there.
  if (choice === "add" && mail.problem && !mail.asks) document.querySelector(".post input[type=password]")?.select();
}

/** Asks the servers whether the logins still work. Nothing on the page waits for that. */
export async function checkMail() { try { await call("/api/do/mail", { choice: "check" }); await loadHome(); render(); } catch { /* The page says how it was the last time. */ } }

const show = (address = "", server = "") => { S.mail = { ...page(), open: true, address, key: "", server, asks: Boolean(server), problem: "" }; render(); };

export function mailCard() {
  const mail = page(), list = boxes(), host = hostOf(mail.address), closed = host && !host.server, busy = Boolean(mail.busy), whole = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/.test(mail.address.trim()), ready = whole && mail.key.trim() && !closed && !busy;
  const act = (text, onclick, main) => button({ class: `small ${main ? "main" : ""}`, disabled: busy, onclick }, text);
  const typed = (name, label, more) => h("input.field", { value: mail[name], placeholder: label, "aria-label": label, autocomplete: "off", spellcheck: "false", autocapitalize: "off", oninput: (event) => { mail[name] = event.target.value; mail.problem = ""; render(); }, ...more });
  return h("div.card.reach.post", {},
    list.length ? list.map((box) => h("div.setting.place", { key: box.address }, icon("mail", 18), h("div.about", {}, h("b.cut", {}, box.address), h("span", { class: box.problem ? "plain" : "" }, box.problem ? `${box.problem}. It last worked ${agoWords(box.checked_ms)}` : `Checked ${agoWords(box.checked_ms)}`)), act(S.sure === `mail-${box.address}` ? "Really?" : "Disconnect", () => tendMail("drop", box.address)), box.problem && act("Sign in again", () => show(box.address, hostOf(box.address)?.server === box.server ? "" : box.server), true)))
      : h("div.setting.place", {}, icon("mail", 18), h("div.about", {}, h("b", {}, "Mail"), h("span", {}, "Bots search, read and draft. They never send")), !mail.open && act("Connect", () => show(), true)),
    mail.open && h("form.key-form", { key: "mail-form", onsubmit: (event) => { event.preventDefault(); if (ready) tendMail("add", mail.address); } },
      typed("address", "Mail address", { type: "email", ref: mail.address ? undefined : focused }),
      mail.asks && typed("server", "Mail server, such as imap.example.com", { ref: focused }),
      !closed && h("div.typed", {}, typed("key", host?.page ? "App password" : "Password", { type: "password" }), h("button.connect", { type: "submit", disabled: !ready }, mail.busy === "add" ? "Asking" : "Connect")),
      mail.key.trim() && !whole && h("p.bad", { key: "whole" }, "The address is not complete. It looks like anna@example.com"),
      host?.hint && h("p.rights", {}, `${host.hint}.`),
      h("div.form-foot", {}, h("span.grow", {}, closed ? "" : S.settings?.windows_keeps ? "Windows keeps it on that computer" : `Stays on ${thatPlace()}`), host?.page && h("a", { href: host.page, target: "_blank", rel: "noopener noreferrer" }, host.word), button({ class: "word", onclick: () => { S.mail = undefined; render(); } }, "Cancel"))),
    mail.problem && h("p.bad", { role: "alert" }, `${mail.problem}.`));
}

/** What stands below the card: another account, and the bots. */
export const mailRest = (label, row, picker, word) => boxes().length > 0 && [!page().open && word("Connect another account", undefined, () => show()), label("What each bot may do with your mail"), h("div.card", {}, bots().map(({ bot }) => row(bot.name, mailLevel(bot).note, picker(mailLevel(bot).title, (event) => openMenu(event, { kind: "mail", id: bot.id })), "whole")))];
