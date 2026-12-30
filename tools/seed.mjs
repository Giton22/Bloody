// Fills a folder with a home and a project, to try Bloody with something in it.
// Usage: node tools/seed.mjs FOLDER [model port]. It makes FOLDER/home and FOLDER/bloody.
// Set BLOODY_HOME to FOLDER/home and BLOODY_KEYS to file, and give FOLDER/bloody to the window as its folder.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const out = resolve(process.argv[2] ?? "trial");
const port = Number(process.argv[3] ?? 11999);
const home = join(out, "home");
const work = join(out, "bloody").replaceAll("\\", "/");
for (const folder of [home, work]) rmSync(folder, { recursive: true, force: true });

const put = (path, text) => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, typeof text === "string" || Buffer.isBuffer(text) ? text : JSON.stringify(text));
};
const now = Date.now();
const minute = 60000, hour = 60 * minute, day = 24 * hour;
const date = (ago) => new Date(now - ago).toISOString().slice(0, 10);

put(join(home, "config.json"), {
  provider: "compatible", model: "glm-5.3", base_url: `http://127.0.0.1:${port}/v1`,
  small_provider: "compatible", small_model: "deepseek-v4.1-flash", notify: false, capture: "off", acts: 1,
});
put(join(home, "recent.json"), { bot: "bloody", side: true, folders: [work] });
put(join(home, "rules.json"), [
  { text: "blood test", action: "allow", folder: work }, { text: "git status", action: "allow", folder: "" },
  { text: "git push", action: "ask", folder: "" }, { text: "format", action: "never", folder: "" },
]);
put(join(home, "memory", "USER.md"), `- Writes in short sentences and wants the same back (${date(20 * day)})\n- Works late, usually until 1 am (${date(9 * day)})\n- Prefers PowerShell over cmd (${date(2 * day)})\n`);
put(join(home, "memory", "WORK.md"), `- Bloody is written in Blood, the web client in plain JavaScript (${date(12 * day)})\n- Tests run with blood test, never all of them at once (${date(3 * day)})\n`);
const skill = (name, what, body) => put(join(home, "skills", name, "SKILL.md"), `---\nname: ${name}\ndescription: ${what}\n---\n\n${body}\n`);
skill("release-notes", "Write the notes for a release from the commits since the last tag", "1. List the commits since the last tag.\n2. Group them by what a person notices.\n3. Leave out what only the code notices.");
skill("blood", "Write and check Blood code", "Run blood check after each change and read the first error only.");
skill("tidy-commits", "Turn a messy branch into a few clear commits", "Look at the whole diff first, then split it by topic.");

const sizes = "| Step | Time |\n|---|---|\n| Decode two pictures | 610 ms |\n| Read the session list | 240 ms |\n| Load five typefaces | 95 ms |\n| Open the window | 70 ms |";
const slow = `The window waits for things it doesn't need yet. Loading two pictures takes most of the time.\n\n${sizes}\n\n**What I'd do**\n\n1. Show the window first and load the rest behind it.\n2. Drop both pictures. The new design draws \`drips\` instead, so there is nothing to decode.\n3. Read session titles after the first frame.\n\nThat takes it from about 1,015 ms to 165 ms. Want me to do all three?`;
const tool = (name, label, ms, more = {}) => ({ id: `${name}-${label}`.slice(0, 40), name, label, ms, over: true, ...more });

let made = 0;
const session = (bot, title, asked, answered, ago, steps = [], state = "done", before = []) => {
  const at = now - ago;
  const id = `${new Date(at).toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-")}-${(made++).toString(16).padStart(8, "0")}`;
  const earlier = [];
  // How much was done on each of the days before, for the picture on the start page.
  for (const [ago, count] of before) {
    const then = now - ago * day;
    earlier.push({ speaker: "User", at_ms: then - 9000, text: "Go on", folder: work }, { speaker: "Agent", at_ms: then, text: "That part is done." },
      { speaker: "Note", at_ms: then, end: { state: "done", ms: 9000, model: "glm-5.3", steps: Array.from({ length: count }, (_, i) => tool("read_file", `notes/${ago}-${i}.md`, 20)) } });
  }
  const lines = [
    ...earlier,
    { speaker: "User", at_ms: at - 48000, text: asked, folder: work },
    { speaker: "Agent", at_ms: at, text: answered },
    { speaker: "Note", at_ms: at, end: { state, error: state === "failed" ? "The provider's rate limit was reached. Try again in a moment." : "", ms: 48000, model: "glm-5.3", steps: [...steps, { id: "said", text: answered, over: true, at_ms: at }] } },
    { speaker: "Note", at_ms: at, title },
  ];
  put(join(bot === "bloody" ? home : join(home, "bots", bot), "sessions", `${id}.jsonl`), lines.map((line) => JSON.stringify(line)).join("\n") + "\n");
  return { session: id, ran_ms: at - 48000 };
};
const month = [22, 48, 31, 9, 4, 58, 76, 40, 63, 28, 6, 12, 44, 92, 70, 36, 55, 8, 3, 47, 66, 118];
const looked = [
  tool("search_files", "first frame", 200), tool("read_file", "desktop/main.blood", 40), tool("read_file", "desktop/picture.blood", 30), tool("read_file", "desktop/theme.blood", 30),
  tool("list_files", "web/assets", 20), tool("run_command", "Measure-Command { ./dist/bloody-desktop.exe --probe }", 3400, { output: "TotalMilliseconds : 1015.2" }),
  tool("read_file", "core/session.blood", 30), tool("search_files", "decode", 100), tool("read_file", "desktop/frame.blood", 30),
];

const bot = (id, name, shape, job, soul, more = {}) => {
  const own = id === "bloody" ? home : join(home, "bots", id);
  put(join(own, "bot.json"), { id, name, shape, job, made_ms: now - 28 * day + made++, ...more });
  put(join(own, "SOUL.md"), soul);
};
bot("bloody", "Bloody", "drop", "Anything", "You are Bloody. Say what you found first, then how you know it. Never guess about files that you can read.\n");
bot("patch", "Patch", "legs", "Code", "You write code. Read the callers before you change a function, write the test first, and keep the change small.\n", { provider: "compatible", base_url: `http://127.0.0.1:${port}/v1`, model: "kimi-k3.1-pro", folder: work });
bot("scout", "Scout", "cell", "Research", "You find things out. Give the source of every claim, and say so when sources disagree.\n", { model: "", approvals: "edits" });
bot("quill", "Quill", "puddle", "Writing", "You write texts that sound like a person. Short sentences. No filler.\n");

session("bloody", "Why is startup slow", "Why does the window take so long to show up?", slow, 2 * hour, looked);
session("bloody", "Name the settings page", "Find a better name for the page with the settings.", "Settings is the best name. People look for that word, so I kept it and changed the one link that said Preferences.", 4 * day, [tool("search_files", "Preferences", 100), tool("edit_file", "web/app.js", 30, { added: 1, removed: 1 })]);
session("bloody", "Plan the January trip", "Plan three days in Vienna in January.", "Here is a plan with short walks, because it will be cold.\n\n- **Friday**: arrive, coffee, the old town\n- **Saturday**: two museums that are next to each other\n- **Sunday**: the palace, then the train", 6 * day, [], "done", month.slice(14, 22).map((count, i) => [13 - i, count]));
session("bloody", "Compare two monitors", "Which of these two monitors is better for text?", "The 27 inch one. It has more pixels per inch, so letters are sharper.", 14 * day, [], "failed", month.slice(0, 14).map((count, i) => [27 - i, count]));
const built = session("patch", "Check against Blood 0.0.23", "Does the project still build with Blood 0.0.23?", "Yes. Two warnings are new, and both are about unused names.", 4 * hour, [tool("run_command", "blood check core cli gateway desktop", 21000, { output: "ok: check" })]);
session("patch", "Errors in the middle of a stream", "What happens if the provider fails halfway through an answer?", "The text so far stays, and the reason stands below it.", 5 * day);
session("patch", "Faster builds", "Make the builds faster.", "Building one program at a time is faster than all at once, because they share the same store.", 23 * day);
session("scout", "What changed in Blood 0.0.23", "What is new in Blood 0.0.23?", "Three things matter for this project:\n\n1. Views can be borrowed for longer.\n2. The window redraws only what changed.\n3. Builds are about a third faster.", hour);
session("scout", "Compare session formats", "How do other tools store their sessions?", "Most write one line per message, so the session file is one line per message here too.", 9 * day);

// They ran already, so none starts by itself while somebody looks around.
const today = `${date(0)} 23:59`;
put(join(home, "jobs.json"), [
  { id: "a1", text: "Look at the open pull requests and tell me which ones wait for me", days: "weekdays", at: 510, on: true, folder: work, last: today },
  { id: "a2", text: "Say if a disk is almost full", days: "sun", at: 1080, on: false },
]);
put(join(home, "bots", "patch", "jobs.json"), [{ id: "b1", text: "Run the tests and tell me only if one fails", days: "weekdays", at: 480, on: true, folder: work, last: today, ...built, outcome: "done", said: "Two warnings are new, and both are about unused names." },
  { id: "b2", text: "Look for files that grew a lot", days: "other", every: "0 9 1 * *", on: true, last: today, session: "", ran_ms: now - 26 * day, outcome: "failed", said: "The provider's rate limit was reached. Try again in a moment." }]);
put(join(home, "bots", "patch", "memory", "MEMORY.md"), `- Builds must run one after another, or they stop each other (${date(day)})\n- Blood tests run per folder, the whole suite takes too long (${date(24 * day)})\n`);
put(join(home, "memory", "MEMORY.md"), `- The build folder can be deleted, it is made again (${date(day)})\n- Settings is called Settings (${date(4 * day)})\n`);

put(join(work, "core", "session.blood"), `namespace bloody\n\npub struct Info { name: str, title: str, at: i64 }\n\npub fn list_sessions(home: Home) {\n    let found = []\n    for name in names(home)? {\n        let all = load_entries(home, name)?\n        let title = all[0].text.clone()\n        let at = all[all.len() - 1].at_ms\n        found.push(Info { name, title, at })\n    }\n    found.sort_by { a, b => b.at.cmp(a.at) }\n    found\n}\n`);
put(join(work, "core", "home.blood"), "namespace bloody\n\npub struct Home { root: str }\n");
put(join(work, "core", "session_tests.blood"), "namespace bloody\n\ntest \"sessions are listed\" {\n    assert true\n}\n");
put(join(work, "README.md"), "# Bloody\n\nAn agent with a window.\n");
put(join(work, "dist", "old.txt"), "This can be made again.\n");
// Things to delete and to name: "free up space" and "name my receipts".
put(join(work, "dist", "bloody.exe"), Buffer.alloc(21e6));
for (let i = 0; i < 40; i++) put(join(work, "site", "node_modules", `part-${i}`, "index.js"), Buffer.alloc(160000));
put(join(work, "notes", ".cache", "thumbs.bin"), Buffer.alloc(1200000));
for (let i = 0; i < 14; i++) put(join(work, "receipts", `IMG_41${String(i + 2).padStart(2, "0")}.jpg`), Buffer.alloc(9000 + i * 731, i));
// Two papers to ask about: "What do I have to do, and by when?"
const pdf = (pages) => {
  const parts = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  pages.forEach((lines, i) => {
    const words = lines.map((line, k) => `BT /F1 ${k ? 12 : 18} Tf 72 ${720 - k * 36} Td (${line.replace(/[()\\]/g, "\\$&")}) Tj ET`).join("\n");
    parts.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${words.length} >>\nstream\n${words}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const places = parts.map((part, i) => { const at = out.length; out += `${i + 1} 0 obj\n${part}\nendobj\n`; return at; }), start = out.length;
  return `${out}xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${places.map((at) => `${String(at).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${parts.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
};
const due = new Date(now + 19 * day), dueDay = `${due.getDate()} ${due.toLocaleString("en-GB", { month: "long" })}`;
put(join(work, "papers", "Lease 2025.pdf"), pdf([
  ["Lease for flat 12", "Between the owner of the house and the tenant.", "The lease begins on 1 March 2025 and has no fixed end."],
  ["1. The flat", "Three rooms, a kitchen, a bath and a cellar room.", "The tenant gets three keys to the house and two to the flat."],
  ["2. The rent", "The rent is 975 EUR a month, due on the third working day.", "Heating and water are paid ahead with 120 EUR a month.", "The real cost is worked out once a year."],
  ["7. Notice", "The tenant can end this lease at the end of any month, with three months notice.", "The notice has to be in writing. A letter or a mail is enough."],
  ["8. Repairs", "Small repairs up to 80 EUR are paid by the tenant.", "Everything else is paid by the owner."],
  ["9. The house", "Bicycles go into the cellar, not the hallway."], ["10. Pets", "Small animals are fine. Ask first for a dog."],
  ["11. Changes", "Changes to this lease have to be in writing."], ["12. Signatures", "Signed by both sides on 20 February 2025."],
]));
put(join(work, "papers", "Renewal letter.pdf"), pdf([
  ["Your lease for flat 12", "We would like you to stay for another two years.", `Please confirm by ${dueDay} ${due.getFullYear()} if you want to stay.`, "A mail to office@example.com is enough."],
  ["The new rent", "The new rent is 1,014 EUR a month from March, 4% more than now.", "Heating and water stay as they are."],
]));
console.log(`BLOODY_HOME=${home}\nfolder ${work}`);
