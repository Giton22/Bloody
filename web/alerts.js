// The push to the phone on the page of the permissions, see alerts.blood in the core.
import { button, focused, h } from "/kit.js";
import { S, call, copyText, render, tell } from "/app.js";

const SAID = { save: "A first push is on its way to your phone", test: "Sent. It should be on your phone now", drop: "Your phone stays silent now" };
const form = () => (S.phone ??= { open: false, address: "", made: "", busy: "", problem: "" });

async function tend(choice) {
  const mine = form();
  if (choice === "drop" && S.sure !== "alert") { S.sure = "alert"; render(); return; }
  if (mine.busy) return;
  S.sure = "";
  Object.assign(mine, { busy: choice, problem: "" });
  render();
  try {
    const got = (await call("/api/do/alert", { choice, text: choice === "save" ? mine.address : "" })).alert;
    S.settings.alert = got;
    mine.problem = got.problem;
    if (!got.problem) {
      if (choice === "make") mine.address = mine.made = got.address;
      if (choice === "save") Object.assign(mine, { open: false, address: "" });
      if (SAID[choice]) tell(SAID[choice]);
    }
  } catch (problem) { mine.problem = problem.message; }
  mine.busy = "";
  render();
}

/** Rows for the card with the notifications. */
export function alertRows(row, toggle) {
  const mine = form(), { over, names } = S.settings.alert, busy = Boolean(mine.busy);
  const made = mine.made && mine.made === mine.address ? mine.made.replace("https://ntfy.sh/", "") : "";
  const act = (text, onclick) => button({ class: "small", disabled: busy, onclick }, text);
  const open = (on) => { S.phone = { open: on, address: "", made: "", busy: "", problem: "" }; render(); };
  return [row("Reach my phone", over ? `Over ${over}, when a bot has waited for half a minute` : "A push when a bot has waited for half a minute and nobody came", over ? h("div.pair-acts", {}, act(mine.busy === "test" ? "Sending" : "Send a test", () => tend("test")), act(S.sure === "alert" ? "Really?" : "Remove", () => tend("drop"))) : act(mine.open ? "Cancel" : "Set up", () => open(!mine.open))),
    over && row("Say which bot", "“Patch needs you.” and not “Bloody needs you.” Nothing about the work, either way", toggle("Say which bot", names, () => tend(names ? "no-names" : "names"))),
    !over && mine.open && h("form.key-form.alert-form", { key: "alert-form", onsubmit: (event) => { event.preventDefault(); if (mine.address.trim()) tend("save"); } },
      h("p.rights", {}, "Get the free ntfy app and subscribe to a topic there. A web hook of your own works too, such as one of Discord or Slack. Whoever runs it sees “Bloody needs you.” and nothing else."),
      h("div.typed", {}, h("input.field", { value: mine.address, placeholder: "https://ntfy.sh/your-topic", "aria-label": "Address for the push", type: "url", autocomplete: "off", spellcheck: "false", autocapitalize: "off", ref: focused, oninput: (event) => { mine.address = event.target.value; mine.problem = ""; render(); } }), h("button.connect", { type: "submit", disabled: busy || !mine.address.trim() }, mine.busy === "save" ? "Asking" : "Connect")),
      mine.problem && h("p.alert-wrong", { key: "wrong", role: "alert" }, `${mine.problem}.`),
      made ? h("p.alert-next", { key: "next" }, "In the ntfy app, press + and type ", h("b", {}, made), ". Then press Connect here.") : undefined,
      h("div.form-foot", {}, button({ class: "word", onclick: () => (made ? copyText(made) : tend("make")) }, made ? "Copy the topic" : "Make a topic that nobody can guess"))),
    mine.problem && (over || !mine.open) && h("p.bad", { key: "alert-problem", role: "alert" }, `${mine.problem}.`)];
}
