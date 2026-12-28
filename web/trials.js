// The page of one skill: what it says, its sample, and whether it still works.
import { agoWords, button, h, icon } from "/kit.js";
import { S, act, bots, call, complain, configOf, deleteSkill, go, goSession, modelName, render, tell } from "/app.js";
import { openShare } from "/making.js";
import { passages } from "/talk.js";

const page = () => S.tried;

/** Does one thing with the sample of a skill, see `tend_trial` in the core. Without `what` it only looks. */
export async function tendTrial(what = "", more = {}) {
  const p = page(), { skill } = p;
  if (what && p.busy) return;
  if (what) { p.busy = what; render(); }
  try {
    const got = (await call("/api/do/trial", { trial: { what, skill, ...more } })).trial;
    if (S.tried !== p) return;
    p.view = got;
    if (what && got.problem) complain(`${got.problem}.`);
    else if (what === "drop") tell("Sample taken away", () => tendTrial("back"));
    else if (what === "keep") tell("From now on the same has to come out");
  } catch (problem) { complain(problem.message); }
  if (what) p.busy = "";
  render();
}
export function openSkill(skill) { if (S.tried?.skill !== skill) S.tried = { skill, view: undefined, busy: "" }; tendTrial(); }

const small = (text, act, main, off) => button({ class: `small ${main ? "main" : ""}`, disabled: Boolean(off), onclick: act }, text);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const nameOf = (id) => bots().find((row) => row.bot.id === id)?.bot.name ?? "a bot";

/** How it went, and what to do about it. */
function result(v) {
  const busy = Boolean(page().busy), did = (text, what, main) => small(page().busy === what ? "One moment" : text, () => tendTrial(what), main, busy), run = v.state === "busy", tried = v.at_ms > 0 && !run;
  const old = v.stale && (v.state === "right" || v.state === "wrong"), when = tried ? `Tried ${agoWords(v.at_ms)}${v.model ? ` with ${modelName(configOf(bots().find((row) => row.bot.id === v.bot)?.bot ?? {}), v.model)}` : ""}` : "";
  const said = v.state === "ready" ? `${nameOf(v.bot)} does its sample again, on copies of the files. Nothing goes out`
    : run ? (v.asks ? "It has a question for you" : `${nameOf(v.bot)} works on copies`)
    : v.state === "new" ? "Look at what it did. Once you say yes, Bloody checks that the same comes out next time"
    : v.state === "failed" ? v.stale : old ? `${v.stale}. ${when}` : when;
  const see = v.session && small(run && v.asks ? "Answer it" : run ? "Watch" : "See what it did", () => goSession(v.bot, v.session), run && v.asks);
  return h("div.card.tried", {},
    h("div.setting", {}, h("div.about", { role: "status" }, h("b", {}, v.line), h("span", {}, said)),
      run ? [see, small("Stop", () => act("stop", { session: v.session }))] : v.state === "new" ? [see, did("That is right", "keep", true)] : [see, did(tried ? "Try again" : "Try it", "try", true)]),
    v.proofs.length > 0 && !run && h("div.first-lines", {}, v.proofs.map((one, i) => h("div.proof-row", { key: i, class: one.state }, icon(one.state === "right" ? "check" : "x", 15), h("p", {}, one.text)))),
    v.state === "wrong" && h("div.after", {}, h("span.grow"), button({ class: "word", disabled: busy, onclick: () => tendTrial("keep") }, "This is how it should be")),
    v.state === "new" && h("div.after", {}, h("span.grow"), button({ class: "word", disabled: busy, onclick: () => tendTrial("try") }, "Try again")));
}

export function skillPage(title, label, word, wide) {
  const v = page()?.view, back = wide && h("div.back-line", {}, word("All skills", "left", () => go("/settings/skills")));
  if (!v) return [back, title(S.route.part)];
  if (!v.text) return [back, title(v.skill || S.route.part), h("div.card", {}, h("p.none", {}, "This skill is gone"))];
  const edit = () => { S.skill = { offer: { name: v.skill, session: "", turn: 0 }, saved: true, name: v.skill, description: v.description, body: v.text }; render(); };
  const sample = v.state === "none"
    ? [h("div.card", {}, h("div.setting", {}, h("div.about", {}, h("b", {}, v.examples.length ? "Pick a piece of work as its sample" : "No sample yet"),
        h("span", {}, v.examples.length ? "Then you can try the skill again on copies of the files, whenever it or the model changes" : "Once a bot has used this skill in a session, you can keep that here and try the skill again whenever it or the model changes"))),
        v.examples.map((one) => h("div.setting", { key: `${one.session}-${one.turn}` }, h("div.about", {}, h("b.cut", {}, one.title), h("span", {}, `${nameOf(one.bot)}, ${agoWords(one.at_ms)}`)), small("Use this", () => tendTrial("sample", { bot: one.bot, session: one.session, turn: one.turn }), false, Boolean(page().busy)))))]
    : [result(v), label("Its sample", word("Take it away", undefined, () => tendTrial("drop"))),
      h("div.card.sample", {}, h("p", {}, v.ask), h("small", {}, [`From “${v.title}”`, v.files.length && count(v.files.length, "file", "files"), v.left && `${count(v.left, "file was", "files were")} too large to keep`].filter(Boolean).join(" · ")),
        v.files.length > 0 && h("ul.paths", {}, v.files.slice(0, 6).map((file) => h("li.cut", {}, file)), v.files.length > 6 && h("li", {}, `and ${v.files.length - 6} more`)))];
  return [back, title(v.skill, v.description), label("Does it still work?"), sample, label("What it says", word("Share a copy", undefined, () => openShare(`skills/${v.skill}`)), word("Delete", undefined, () => deleteSkill(v.skill)), word("Edit", "pen", edit)), h("div.card.told.work", {}, h("div.said", {}, passages(v.body)))];
}
