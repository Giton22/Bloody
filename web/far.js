// This computer and a home server: the page in the settings, and the card for a question that waits on another computer.
// See link.blood and pcs.blood in the core.
import { agoWords, button, face, focused, h, icon, small } from "/kit.js";
import { S, act, call, goPage, loadHome, phone, render, tell } from "/app.js";

const form = () => (S.server ??= { address: "", code: "", busy: "", problem: "" });

async function tend(choice, text = "") {
  const mine = form();
  if (mine.busy) return;
  if (choice === "drop" && S.sure !== "server") { S.sure = "server"; render(); return; }
  S.sure = "";
  Object.assign(mine, { busy: choice, problem: "" });
  render();
  try {
    const got = (await call("/api/do/link", { choice, text: choice === "connect" ? mine.address : text, key: mine.code })).link;
    S.settings.link = got;
    mine.problem = got.problem;
    if (!got.problem) {
      if (choice === "connect") { Object.assign(mine, { address: "", code: "" }); tell(`Connected with ${got.server}`); }
      if (choice === "drop") tell("This computer is on its own again");
    }
  } catch (problem) { mine.problem = problem.message.replace(/\.$/, ""); }
  mine.busy = "";
  render();
}

function connectCard() {
  const mine = form(), whole = mine.address.includes("#pair="), busy = Boolean(mine.busy);
  const typed = (key, placeholder, label, more) => h("input.field", { value: mine[key], placeholder, "aria-label": label, autocomplete: "off", spellcheck: "false", ...more, oninput: (event) => { mine[key] = event.target.value; mine.problem = ""; render(); } });
  return h("form.card.key-form.server-form", { key: "server-form", onsubmit: (event) => { event.preventDefault(); if (mine.address.trim() && !busy) tend("connect"); } },
    h("p.rights", {}, "In the Bloody on your server, open Settings, then Web access, and choose Add a device. Copy the link from there."),
    h("div.typed", {}, typed("address", "https://bloody.example.ts.net", "Address of the server", { autocapitalize: "off", ref: focused }), !whole && typed("code", "Code", "Code", { class: "field code-field", autocapitalize: "characters" }), h("button.connect", { type: "submit", disabled: busy || !mine.address.trim() }, busy ? "Asking" : "Connect")),
    mine.problem && h("p.bad", { role: "alert" }, `${mine.problem}.`));
}

export function serverPage(title, label, row, toggle) {
  const { server, since_ms, now, allowed, answers, notes: knows } = S.settings.link, mine = form();
  const about = title("Home server", "A Bloody that runs all the time, such as on a NAS. Connected with it, this computer can ask you on your phone, and the bots there can ask the ones here.");
  if (!server) return [about, connectCard(), h("p.hint", {}, "This computer calls the server. Nothing is opened here.")];
  const top = h("div.card", { key: "server" }, h("div.setting.place", {}, icon("home", 18), h("div.about", {}, h("b.cut", {}, server), h("span", { class: now.problem ? "plain" : "" }, now.problem ? `${now.problem}` : now.up ? `Connected ${agoWords(since_ms)}` : "Calling it")), small(S.sure === "server" ? "Really?" : "Disconnect", () => tend("drop"))), mine.problem && !now.lost && h("p.bad", { role: "alert" }, `${mine.problem}.`));
  if (now.lost) return [about, top, label("Connect it again"), connectCard(), h("p.hint", {}, "The phones and bots that you chose stay as they are.")];
  return [about, top,
    label("May answer for this computer"),
    h("div.card", {}, now.phones.length ? now.phones.map((one) => row(one.name, `${allowed.includes(one.id) ? "Sees what waits on you here, and can answer" : "Sees nothing of this computer"} · on the server ${agoWords(one.seen_ms)}`, toggle(one.name, allowed.includes(one.id), () => tend(allowed.includes(one.id) ? "no-phone" : "phone", one.id))))
      : h("p.none", {}, now.up ? "No phone is paired with your server yet" : "Your phones show up here once the server answers")),
    h("p.hint", {}, "A yes from a phone counts once. Whoever controls your home server could then also allow things on this computer."),
    label("Your assistant there"),
    h("div.card", {}, row("Knows your shared memory", knows ? "It gets the notes about you and your work from here" : "It knows only what you tell it there", toggle("Knows your shared memory", knows, () => tend(knows ? "no-notes" : "notes")))),
    h("p.hint", {}, "Which projects it can work in, you choose in Projects"),
    label("Bots that may be asked"),
    askCard(server, S.settings.link.asks, toggle, (choice, id) => tend(choice, id)),
    h("p.hint", {}, "For errands from the bots there. They start without your notes and old chats, and can use only files and commands. Open folders for them on the page of a bot, under Places"),
    answers.length > 0 && [label("Answered on a phone"), h("div.card", {}, answers.map((one, i) => h("div.setting", { key: `${one.at_ms}-${i}` }, h("div.about", {}, h("b.cut", {}, `${one.bot}: ${one.what}`), h("span.cut", {}, `${one.said} · ${one.phone}, ${agoWords(one.at_ms)}`)))))]];
}

const foldersOf = (one) => one.on && button({ class: "word", onclick: () => goPage(one.id, phone() ? "places" : "") }, "Folders");
/** The bots here that somebody on the other side may ask, and whether they answer by themselves. */
export const askCard = (where, rows, toggle, act) => h("div.card.may-ask", {}, rows.length ? rows.map((one) => h("div", { key: one.id },
  h("div.setting", {}, face(one.shape, 26, one.on ? "idle" : "sleep"), h("div.about", {}, h("b.cut", {}, one.name), h("span", {}, one.note), phone() && foldersOf(one)), !phone() && foldersOf(one), toggle(`${one.name} may be asked`, one.on, () => act(one.on ? "no-ask" : "ask", one.id))),
  one.on && h("div.setting.within", {}, h("div.about", {}, h("b", {}, "Answers by itself"), h("span", {}, one.reply ? "If it read only in open folders. Otherwise you see the answer first" : "You see each answer before it goes back")), toggle(`${one.name} answers by itself`, one.reply, () => act(one.reply ? "no-reply" : "reply", one.id))))) : h("p.none", {}, "No bot here can be asked"));

/** Who asks: a bot here, or one on another computer. */
export const asker = (one, mate) => (one.far ? { name: one.far.bot, shape: one.far.shape } : mate(one.bot).bot);
/** Whether a tap can answer it now. */
export const open = (one) => Boolean(one.ask) && !(one.far && (one.far.sent || one.far.here || !one.far.awake));

/** Whether Ctrl Enter may answer it. What goes out to other people wants a tap. */
export const byKeys = (one) => open(one) && !["draft", "event"].includes(one.ask.question.kind);

/** The answer stays on its card until the computer has it. */
export async function answerFar(one, choice, text = "") {
  if (!open(one)) return;
  one.far.sent = text ? "told" : choice;
  render();
  if (!(await act("far", { path: one.far.pc, key: one.far.mark, choice, text }))) one.far.sent = "";
  else delete S.replies[one.far.mark];
  loadHome().catch(() => {});
}

/** What stands below a question that this device cannot answer now, or "". */
export const farNote = ({ far, ask }) => (far.sent === "told" ? `Your answer is on its way to ${far.name}` : far.sent ? `${far.sent === "no" ? (ask.question.kind === "ask" ? "Skipped" : "Declined") : "Allowed"}. On its way to ${far.name}` : far.here ? `${far.here}.` : !far.awake ? `${far.name} is asleep, or Bloody is closed there. You can answer once it is back.` : "");
