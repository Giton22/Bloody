// The yes to something that nobody can take back, on a phone: slide it to the end, or press twice. Everything else stays one tap.
import { button, h, icon } from "/kit.js";
import { S, phone, render } from "/app.js";

/** Whether this question gets it. Core decides that, see `Question.ends`. A wide page keeps its button. */
export const ends = (question) => Boolean(question.ends) && phone();

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const WORDS = "Press again to confirm";

/** Follows one finger. Only the end of the way counts, and only once the finger lets go there. */
function follow(event, act) {
  const track = event.currentTarget, knob = track.querySelector(".knob"), from = event.clientX, way = track.clientWidth - knob.offsetWidth - 8;
  if (event.button !== 0 || track.dataset.slides || way <= 0) return;
  let far = 0;
  const move = (next) => {
    if (next.pointerId !== event.pointerId) return;
    far = Math.min(Math.max(next.clientX - from, 0), way);
    const there = far >= way - 2;
    if (there && !track.dataset.there) navigator.vibrate?.(12);
    track.style.setProperty("--far", `${far}px`);
    if (there) track.dataset.there = "yes"; else delete track.dataset.there;
  };
  const end = (last) => {
    if (last.pointerId !== event.pointerId) return;
    for (const [name, what] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) track.removeEventListener(name, what);
    const there = last.type === "pointerup" && far >= way - 2;
    delete track.dataset.slides; delete track.dataset.there;
    // A finger that went somewhere did not press. The click that may follow is not a press either.
    if (far > 6) track.dataset.slid = String(Date.now());
    track.style.removeProperty("--far");
    if (there && track.isConnected) act();
  };
  track.dataset.slides = "yes";
  track.setPointerCapture(event.pointerId);
  for (const [name, what] of [["pointermove", move], ["pointerup", end], ["pointercancel", end]]) track.addEventListener(name, what);
}

/** Whether something that the bot had read really speaks to a bot. Then “Don’t” is the button that stands out, and Ctrl Enter says no yes. A copy of `Question.wary` in the core. */
export const wary = (question) => Boolean(question.flag?.orders?.length);

/** The same for Ctrl Enter: whether this press was only the first one. */
export function onlyFirst({ id, question }) {
  if (wary(question)) return true;
  if (!ends(question) || S.sure === `slide-${id}`) { S.sure = ""; return false; }
  S.sure = `slide-${id}`; render();
  return true;
}

/** `id` belongs to one question, so that a second press never answers another one. */
export function slide({ id, question, act }) {
  const key = `slide-${id}`, sure = S.sure === key, still = calm.matches || !S.home.config.motion;
  if (sure || still) return button({ key: `${key}-press`, class: "big yes last-step", "aria-label": sure ? `${WORDS}: ${question.ends}` : undefined, ref: sure ? (node, fresh) => { if (fresh) { node.since = Date.now(); node.focus({ preventScroll: true }); } } : undefined,
    // Two quick taps are one that slipped.
    onclick: (event) => { if (!sure) { S.sure = key; render(); } else if (Date.now() - (event.currentTarget.since ?? 0) > 450) { S.sure = ""; act(); } } }, sure ? WORDS : question.yes);
  return button({ key, class: "slide", "aria-label": `${question.yes}: ${question.ends}. Press twice`, onpointerdown: (event) => follow(event, act),
    onclick: (event) => { if (Date.now() - Number(event.currentTarget.dataset.slid ?? 0) < 400) return; S.sure = key; render(); } },
    h("i.fill"), h("span.knob", {}, icon("arrow", 20)), h("span.to.cut", {}, `Slide to ${question.ends}`));
}
