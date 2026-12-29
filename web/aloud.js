// Reading an answer out. Only voices of this computer or phone are asked, since others send the words to whoever made them.
import { S, act, render, tell } from "/app.js";

const speech = window.speechSynthesis;
const voices = () => (speech?.getVoices() ?? []).filter((voice) => voice.localService);
// Most browsers know their voices only a moment after the page is there.
speech?.addEventListener?.("voiceschanged", () => { if (S.home) render(); });

/** Which reading it is, so that the end of an older one stops nothing. */
let mine = 0;

export const canRead = () => voices().length > 0;

export function stopReading() {
  if (!S.reads) return;
  S.reads = "";
  speech.cancel();
  render();
}

export async function readOut(turn) {
  if (S.reads === turn.id) return stopReading();
  speech.cancel();
  S.reads = turn.id;
  const now = ++mine;
  // A phone lets a page speak only right after a tap, and the words come a moment later.
  speech.speak(new SpeechSynthesisUtterance(""));
  render();
  const { aloud } = (await act("aloud", { text: turn.answer_text })) ?? {};
  // Somebody stopped it or left while the words were on their way.
  if (S.reads !== turn.id || now !== mine) return;
  if (!aloud?.parts.length) { S.reads = ""; render(); if (aloud) tell("There are no words to read out"); return; }
  const all = voices(), own = (voice) => voice.lang.replace("_", "-").toLowerCase().startsWith(aloud.lang);
  const voice = (aloud.lang && (all.find((one) => own(one) && one.default) ?? all.find(own))) || all.find((one) => one.default) || all[0];
  const over = () => { if (S.reads === turn.id && now === mine) { S.reads = ""; render(); } };
  aloud.parts.forEach((part, at) => {
    const words = Object.assign(new SpeechSynthesisUtterance(part), { voice, lang: voice.lang });
    if (at === aloud.parts.length - 1) words.onend = over;
    words.onerror = over;
    speech.speak(words);
  });
}

// Some browsers go on speaking for a page that is gone.
addEventListener("pagehide", () => speech?.cancel());
