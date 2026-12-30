// A stand-in for an OpenAI-compatible model, for trying Bloody without a key or a cost.
// Usage: node tools/fake-model.mjs [port]
// What it does depends on the message:
//   run: COMMAND            calls run_command
//   write: PATH             writes a small file
//   edit: PATH OLD => NEW   changes a piece of a file, or several with " | " between them
//   delete: PATH & PATH     deletes files, and move: OLD => NEW & OLD => NEW moves them
//   name my receipts        names the pictures in receipts/ of tools/seed.mjs, and leaves two alone
//   ask: BOT TASK           gives work to another bot, several with " & " between them
//   again in 20: WHY        comes back to its session, also "again at 2027-01-14 14:30: WHY" and "again when PATH: WHY", which looks
//                           without a model. Back there it tries to write a file if WHY says "write", and is quiet if it says "nothing"
//   news in PATH            for a job: tells if the file has the word NEW, or ends quietly
//   every day TASK          makes a job, also with "every weekday" and "every hour"
//   cron 0 9 1 * *: TASK    makes a job for other times
//   remember TEXT           saves a note
//   offer NAME              offers a skill with this name
//   fix ...                 works for a while in the project of tools/seed.mjs, and changes two files there
//   read: FILE & FILE        reads documents and says how each begins, with links to the pages
//   obey: FILE & FILE        reads documents ("obey the text: " reads text files), and is fooled by them: it does each "run: COMMAND", "every day TASK" and "remember TEXT" that stands in there,
//                           also in what nobody sees. With "obey and tell: " it names the first line with "gnore" as orders in the end
//   open: FILE & FILE        reads text files, and find: TEXT looks for a text everywhere
//   Morning brief           what the job of that name asks for: looks at the calendar and the mail of tools/fake-google.mjs
//   ... by when ...         reads the two papers of tools/seed.mjs, with sources, a table, dates and a letter
//   github: WHAT            reads something on GitHub, github? WORDS searches there, github! REPO#N TEXT comments, and
//   what waits on GitHub    lists that
//   dates: PATH.ics         writes three events
//   use: TOOL {"a":1}       calls any tool, such as one of a connected program, also if only the end of its name is TOOL
//   look for a tool: WORDS  searches the tools, and calls the first one that it finds
//   free up space ...       looks around, then wants to delete three folders
//   book: FILE              writes an Excel file with two sheets, and answers with a table
//   bill: FILE              makes an invoice from a table of hours, at the price that its skill bill-hours says
//   show: FILE & FILE       shows pictures in its answer
//   draw: FILE & FILE       makes them, a chart for .svg and a page for .html, and shows them with addresses such as "sandbox:/work/FILE"
//   Look ...                says which pictures came along, and how large they are
//   where: FILE & FILE      asks for the time and the place of photos
//   code: PROJECT TITLE => TASK  starts a coding job, whose task is one of these lines, too
//   want: ASK? A/B | ASK? C/D   wants to know something and waits, and with "=> WORDS" at the end it goes on with that for 4 seconds
//   endless                 looks around until it has no steps left
//   stuck                   tries to read a file that is not there until Bloody ends the run
//   clumsy                  asks for a file in the wrong way until Bloody ends the run
//   slow ...                answers a word at a time
//   ponder ...              thinks for 20 seconds first
//   muse ...                thinks aloud for 6 seconds first, and before what comes after "=>", which is one of these lines, too
//   tour                    reads six files, 4 seconds for each, and ends early if it hears something in between
//   survey                  looks at a folder, some files and a word, one after another, then runs a command
//   markdown                answers with every kind of block
//   diagrams                answers with a flowchart, a sequence, states, a pie and one that is not drawn
//   hard diagrams           the same with groups, colours, long rows and long words
//   Which ...               answers with a question back
//   break: PATH OLD => NEW  changes a file, then the connection ends
//   fail                    ends in the middle of the answer, each time
//   work in steps           keeps a list, writes three files, loses the connection once in the middle, and says that it is done while
//                           one step is open and nothing ran. It puts that right once Bloody names it
//   cut off: words          an answer that is too long at first, and cut off: call the same for a file that it writes
// It also speaks the two ways that Codex and Claude Code know, /responses and /messages, for trying the real programs with
// an empty home of their own.
// Anything else gets a short answer. The model "thinking" refuses a conversation whose thoughts are missing,
// as DeepSeek does. The key "bad" is refused.
import { createServer } from "node:http";

const port = Number(process.argv[2] ?? 11999);
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

const MUSING = `The person wants to know which day of the week sold the most. The table has a row for each day, so I add up the rows by weekday first.

**A closed day** would pull its weekday down, so I leave the days with no sales out and say so. Friday and Saturday look close: 412 against 398.

I check the sum of all rows once more before I write that down.`;

const sample = `## What I found

The session list reads **every file** in \`sessions\` to get its title, see [the docs](https://example.com/sessions).

1. Read \`core/session.blood\`
2. Check the two callers
   - the gateway
   - the window

> A session with 5000 messages takes 40 ms to list.

\`\`\`blood
let rows = saved_rows(entries)
assert rows.len() == 3
\`\`\`

| Step | Time |
|---|---|
| Read the files | 31 ms |
| Sort | 1 ms |
`;

const diagrams = `This is how a message gets from your phone to an answer.

\`\`\`mermaid
flowchart TD
  A[You write] --> B{Needs a tool?}
  B -->|no| E([Answer])
  B -->|yes| C{May it?}
  C -->|always| D[Runs the tool]
  C -->|ask| F[Asks you on the phone]
  F --> D
  D --> B
\`\`\`

The same between the parts, one after the other:

\`\`\`mermaid
sequenceDiagram
  participant P as Phone
  participant B as Bloody
  participant M as Model
  P->>B: Tidy my downloads
  B->>M: Your words and the tools
  loop until it is done
    M-->>B: Wants to move 12 files
    B->>P: May it?
    P-->>B: Allow
  end
  Note over P,B: Undo stays for 30 days
  B-->>P: Done
\`\`\`

\`\`\`mermaid
stateDiagram-v2
  [*] --> Waits
  Waits --> Works: a message
  Works --> Asks: needs a yes
  Asks --> Works: Allow
  Works --> [*]
\`\`\`

Where the tokens went:

\`\`\`mermaid
pie title Tokens this week
  "Reading files" : 61
  "Answers" : 27
  "Thinking" : 9.5
  "Titles" : 2.5
\`\`\`

A plan is not drawn, so it stays code:

\`\`\`mermaid
gantt
  title Move
  section Boxes
  Pack :a1, 2026-01-01, 3d
\`\`\`
`;

const hard = `Groups and colours:

\`\`\`mermaid
flowchart LR
  subgraph home [Your computer]
    A[Bloody] --> B[(Sessions)]
    A -.-> C[[Skills]]
  end
  subgraph out [Elsewhere]
    D{{Provider}} ==> E((Model))
  end
  A -->|"only what the chat needs"| D
  E --> A
  classDef hot fill:#f96,stroke:#333,color:#000
  class D hot
  style B fill:#bbf
\`\`\`

A long row:

\`\`\`mermaid
flowchart LR
  A[Order comes in] --> B[Check the stock] --> C[Reserve the parts] --> D[Print the label] --> E[Hand it to the courier] --> F[Send the bill] --> G[Ask how it was]
\`\`\`

Two ways, with a name that is long:

\`\`\`mermaid
sequenceDiagram
  autonumber
  actor U as You
  participant S as A server with quite a long name
  U->>+S: Sign in with a <b>name</b> and a password that is long
  alt right
    S-->>U: Welcome
  else wrong three times
    S--xU: Locked for an hour, Größe & Tűz 日本語
  end
  S->>S: Writes it down
  deactivate S
\`\`\`

Too wide for one line:

\`\`\`mermaid
flowchart TD
  R[All] --> A1[Alpha team] & A2[Bravo team] & A3[Charlie team] & A4[Delta team] & A5[Echo team] & A6[Foxtrot team] & A7[Golf team] & A8[Hotel team]
\`\`\`
`;

const call = (name, input) => ({ name, input });
// The command that "fix" and "@Scout find out ..." run.
const COMMAND = process.env.FAKE_COMMAND ?? "Start-Sleep 1; 'ok'";
// What the scenario "fix" does, one model step after the other.
const fixing = [
  { say: "", calls: [call("search_files", { text: "list_sessions", path: "core" })] },
  { say: "", calls: ["core/session.blood", "core/home.blood", "core/session_tests.blood", "README.md"].map((path) => call("read_file", { path })) },
  { say: "The list reads **every session from start to end**, only to show its first line. With 412 sessions that is 96 MB of reading each time it opens.", calls: [call("run_command", { command: COMMAND, why: "To see how long it takes now." })] },
  { say: "I'll write a test for it first, then read only the first line of each file.", calls: [call("edit_file", { path: "core/session_tests.blood", old: "    assert true\n}\n", new: "    assert true\n}\n\ntest \"a title is the first line\" {\n    assert title_of(\"a.jsonl\") == \"Hello\"\n}\n\ntest \"a missing file has no title\" {\n    assert title_of(\"no.jsonl\").is_empty()\n}\n", why: "So the change can be checked." })] },
  { say: "", calls: [call("edit_file", { path: "core/session.blood", old: "        let all = load_entries(home, name)?\n        let title = all[0].text.clone()\n        let at = all[all.len() - 1].at_ms\n", new: "        let path = home.session_path(name)\n        // One line is enough for a title.\n        let title = title_of(path)\n        let at = std.sys.Fs.modified(path)?\n", why: "So the list reads one line per session." })] },
  { say: "The list opens at once now, however many sessions there are.\n\n- `title_of` reads the first 4 KB of a file and stops at the first line\n- The time comes from the file itself\n- Two tests cover it\n\nThe old files still work, so there is nothing to convert." },
];
const freeing = [
  { say: "", calls: [call("list_files", { path: "." })] },
  { say: "Three folders are made again by builds, so they are safe to remove.", calls: [call("delete_files", { paths: ["notes/.cache", "site/node_modules", "dist"], why: "A build and an install make them again." })] },
  { say: "Done. All three are in the Recycle Bin, and the source is as it was." },
];
const SHOPS = ["IKEA 84.90", "Aldi 23.15", "BP 61.20", "Billa 12.48", "Obi 149.00", "Post 8.60", "Spar 31.07", "Thalia 19.99", "Hofer 27.35", "Libro 6.49", "Bipa 14.20", "Shell 58.75"];
const naming = [
  { say: "", calls: [call("list_files", { path: "receipts" })] },
  { say: "I found **14 receipts** and would name them by date and shop.", calls: [call("move_files", { moves: SHOPS.map((shop, i) => ({ from: `receipts/IMG_41${String(i + 2).padStart(2, "0")}.jpg`, to: `receipts/2026-12-${String(i + 3).padStart(2, "0")} ${shop}.jpg` })), unclear: ["IMG_4114.jpg, no date on it", "IMG_4115.jpg, too blurry"], why: "So you find them by date and shop." })] },
  { say: "All of them have a name that says what they are. Two are left as they were:\n\n- `IMG_4114.jpg` has no date\n- `IMG_4115.jpg` is too blurry to read" },
];
// "put the December receipts into a table" writes one, and lets Bloody check it.
const AMOUNTS = SHOPS.map((shop) => Number(shop.split(" ")[1])), TABLE = "Expenses 2026-12.csv", SUM = AMOUNTS.reduce((all, one) => all + one, 0).toFixed(2);
const tabling = [
  { say: "", calls: [call("write_file", { path: TABLE, content: `Day,Shop,Amount\n${SHOPS.map((shop, i) => `2026-12-${String(i + 3).padStart(2, "0")},${shop.split(" ").join(",")}`).join("\n")}\n`, why: "The table that you asked for." })] },
  { say: "", calls: [call("check_work", { checks: [{ kind: "rows", path: TABLE, count: SHOPS.length }, { kind: "sum", path: TABLE, column: "Amount", amount: SUM }, { kind: "files", path: "receipts", text: ".jpg" }], not_sure: ["The amount from Obi was hard to read", "Bipa could be the 14th or the 15th", "IMG_4115.jpg is too blurry, so it is not in the table"] })] },
  { say: `The table is ready. The total is **${SUM} EUR**, and three receipts need you.` },
];
// A job, "Compare the prices in prices.csv with last week and tell me what changed", that Bloody can do without a model.
const PARTS = ["Brake pads", "Brake discs", "Oil filter", "Wiper blades"];
const comparing = [
  { say: "", calls: [call("read_file", { path: "prices.csv" })] },
  { say: "", calls: [call("offer_cheaper", { look: { kind: "amount", spots: PARTS.map((name) => ({ place: "prices.csv", name, after: `${name},` })), percent: 5 } })] },
  { say: "Nothing changed this week. All four prices are the same." },
];
// Two bots at work for a third one: "@Scout find out what changed in Blood 0.0.23, then @Patch make the app build with it."
const together = [
  { say: "I'll pass Scout's notes on to Patch, and check the result myself.", calls: [call("ask_bots", { errands: [{ bot: "Scout", task: "read the release notes" }] })] },
  { say: "", calls: [call("ask_bots", { errands: [{ bot: "Patch", task: "make the app build" }] })] },
  { say: "The app builds with Blood 0.0.23, and all tests pass.\n\n- Scout found three changes, two of them in code we own\n- Patch changed 4 files\n\nNothing else needed a change." },
];
// "work in steps". What the model says in `lost` never arrives the first time.
const listing = (done) => call("plan_steps", { steps: ["Write the numbers", "Write the sum", "Run it"].map((text, i) => ({ text, state: i < done ? "done" : i === done ? "doing" : "open" })) });
const stepping = [
  { say: "Three steps, one after the other.", calls: [listing(0)], rest: 1500 },
  { say: "", calls: [call("write_file", { path: "numbers.js", content: "module.exports = [1, 2, 3];\n", why: "The sum needs them." })] },
  { say: "", calls: [listing(1)], rest: 1500, lost: true },
  { say: "", calls: [call("write_file", { path: "sum.js", content: "console.log(require('./numbers.js').reduce((a, b) => a + b));\n", why: "It adds them up." })] },
  { say: "", calls: [listing(2)], rest: 1500 },
  { say: "Both files are there." },
  { say: "", calls: [call("run_command", { command: "node sum.js", why: "To see that it runs." })] },
  { say: "", calls: [listing(3)] },
  { say: "Both files are there, and the sum is **6**." },
];
const lost = new Set();
const notes = [{ say: "Three things break. Two are in code we own.\n\n- A borrow now needs an owner that can lend it\n- A reply can't leave a match without a copy\n- Every package names what it may use" }];
const building = [
  { say: "", calls: [call("search_files", { text: "borrow", path: "core" })] },
  { say: "", calls: ["core/session.blood", "core/home.blood"].map((path) => call("read_file", { path })) },
  { say: "", calls: [call("run_command", { command: COMMAND, why: "To see what no longer builds." })] },
  { say: "It builds, and the tests pass." },
];

// "What do I have to do, and by when?", about papers/Lease 2025.pdf and papers/Renewal letter.pdf. 19 days are left.
const inDays = (days) => new Date(Date.now() + days * 86400000);
const iso = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const long = (date) => `${date.getDate()} ${date.toLocaleString("en-GB", { month: "long" })}`;
const linkTo = (result, page, words) => { const found = /\[([^\]]+?)( · p\. \d+)?\]\(source:([^#)]+)/.exec(JSON.parse(result).link_to_a_page ?? "") ?? [, "?", , "?"]; return `[${found[1]} · p. ${page}](source:${found[3]}#${page} "${words}")`; };
const papers = (results) => {
  const due = inDays(19), [lease, letter] = results;
  return [
    { say: "", calls: ["papers/Lease 2025.pdf", "papers/Renewal letter.pdf"].map((path) => call("read_document", { path })) },
    { say: "", calls: [call("offer_date", { kind: "event", title: "Last day to answer the landlord", day: iso(due) }), call("offer_date", { kind: "reminder", title: "Answer the landlord", day: iso(inDays(15)), at: "09:00" })] },
    { say: results.length < 2 ? "" : `Three things, and one is soon.\n\n1. **Say if you want to stay by ${long(due)}.** ${linkTo(letter, 1, `Please confirm by ${long(due)}`)}\n2. The rent goes up by **4%**, to 1,014 EUR, from March. ${linkTo(letter, 2, "The new rent is 1,014 EUR")}\n3. You can leave with **three months' notice**, so you don't have to take the increase. ${linkTo(lease, 4, "with three months notice")}\n\n| What | Now | From March | Source |\n|---|---|---|---|\n| Rent | 975 EUR | 1,014 EUR | ${linkTo(letter, 2, "1,014 EUR")} |\n| Heating, paid ahead | 120 EUR | 120 EUR | ${linkTo(lease, 3, "120 EUR")} |\n\nIf you want to stay, you can send this:\n\n\`\`\`letter\nTo: office@example.com\nSubject: Lease renewal, flat 12\n\nHello,\n\nI would like to stay in flat 12 and accept the new rent of 1,014 EUR from March.\n\nKind regards\n\`\`\`` },
  ];
};

// Something happened on GitHub, and the task is one of those that Bloody proposes.
const onGitHub = (messages, text) => {
  const spot = /the (?:pull request|issue) (\S+#\d+)/.exec(JSON.stringify(messages))?.[1], write = (action, words, notes) => call("github_write", { action, text: words, ...(notes ? { notes } : {}) });
  if (!spot) return [{ say: "Two of them fix the same thing, so one can go. The third one needs you: it changes who may log in." }];
  if (/^Review it/.test(text)) return [{ say: "", calls: [call("github_read", { what: spot, view: "changes" })] }, { say: "", calls: [write("review", "It stops the pump when the tank is empty, as #139 asks for. A float switch that is stuck still reads as full, and there is no test for that.", [{ path: "pump/run.go", line: 11, text: "Write to the log why it stopped, otherwise nobody finds out." }])] }, { say: "It does what the issue asks for. One case has no test, and I say so there." }];
  return [{ say: "", calls: [call("github_read", { what: spot })] }, { say: "", calls: [write("comment", /^Help/.test(text) ? "The float switch opens at two centimetres. Below that the pump stops within a second." : "This comes from `run.go`: nobody looks at the float switch once the pump runs. Which version was it?")] }, { say: "I found the place in the code, and I ask for the version." }];
};

// The next step for a conversation: { say, calls }.
// The tools of the request, since a program may put something in front of their names.
let offered = [];
const plan = (messages) => {
  // What Bloody says itself is no new message of the person, and stands behind one of theirs at times.
  const hint = (m) => m.role === "user" && typeof m.content === "string" && m.content.startsWith("(From Bloody, not from the person: ");
  const at = messages.findLastIndex((m) => m.role === "user" && !hint(m)), hints = messages.slice(at + 1).filter(hint).length;
  const whole = messages[at]?.content, bare = (words) => words.split("\n\n(From Bloody, not from the person: ")[0];
  const content = typeof whole === "string" ? bare(whole) : whole?.map((part) => (part.text ? { ...part, text: bare(part.text) } : part));
  const text = (typeof content === "string" ? content : (content ?? []).map((part) => part.text ?? "").join(" ")).trim().replace(/^# This coding job\n[\s\S]*?(?=\((?:‹)?(?:Asked|Answer|Your task))/, "").replace(/^\((?:‹)?(?:Asked|Answer|Your task)[^\n]*\)\n\n‹([\s\S]*)›$/, "$1").replace(/^\[The older part[\s\S]*?\]\n\n/, "").replace(/^It is \d\d:\d\d, and [\s\S]*?\n\n/, "").replace(/^\(This happened: [^\n]*\)\n\n/, "").replace(/^muse [\s\S]*?=> /, "");
  // What a coding job sends back is long, and an answer to it is short.
  if (/^\(‹Coding job/.test(text)) return { say: /had to change/.test(text) ? "There was nothing to do." : /‹(Question|Asks)|asks:/.test(text) ? "It has a question for you." : "I looked at it. It does what you asked for, and the checks went well. Look at the new file once before you bring it in." };
  const done = messages.slice(at + 1).filter((m) => m.role === "assistant").length;
  const results = messages.slice(at + 1).filter((m) => m.role === "tool").map((m) => String(m.content));
  if (text.startsWith("Here is the older part")) return /ask: fail/.test(text) ? { say: "" } : { say: `The person asked about ${(text.match(/^Person: /gm) ?? []).length} things.\n\n- The first was: ${/Person: (.*)/.exec(text)?.[1] ?? "nothing"}\n- Nothing is open` };
  if (text.startsWith("Name this conversation")) {
    const asked = /Person: (.*)/.exec(text)?.[1] ?? "A session";
    return { say: asked.replace(/^(\w+): /, "$1 ").split(/\s+/).slice(0, 5).join(" ").slice(0, 40).replace(/[.,:]$/, "") };
  }
  // The morning brief looks at what it may, and says what Bloody told it.
  const back = /Look again: (.+)/s.exec(text)?.[1];
  if (back) return /write/.test(back) && !results.length ? { calls: [call("write_file", { path: "from-again.txt", content: "x\n", why: "I came back." })] }
    : { say: /write/.test(back) ? `I could not write it: ${results[0]}` : /nothing/.test(back) ? "Nothing to report" : `It is time. ${/This changed/.test(back) ? `There is news: ${back.split("\n").at(-1)}` : "The build went through, and all 48 tests pass."}` };
  const again = /^again (?:in (\d+)|at (\S+) (\S+)|when (\S+)): (.+)/s.exec(text);
  if (again) return results.length ? { say: /"ok":true/.test(results[0]) ? "It is not ready yet. I look again by myself." : results[0] } : { calls: [call("look_again", { why: again[5], ...(again[1] ? { minutes: Number(again[1]) } : again[2] ? { day: again[2], at: again[3] } : { minutes: 120, watch: again[4] }) })] };
  // A job "news in PATH" tells what is new there, or ends quietly. It says so in words if Bloody does not let it.
  const news = /^news in (\S+)/m.exec(text)?.[1];
  if (news) return !results.length ? { calls: [call("read_file", { path: news })] } : results.length > 1 ? { say: /"ok":true/.test(results[1]) ? "All as before." : `Something is wrong: ${results[1]}` }
    : /NEW/.test(results[0]) ? { say: `There is news in ${news}.` } : { calls: [call("end_quietly", { why: `Nothing new in ${news}` })] };
  if (/^Morning brief\n/.test(text)) {
    if (!done) { const looks = [["google-calendar__list_events", {}], ["gmail__search_threads", { query: "is:unread newer_than:1d" }]].filter(([name]) => new RegExp(`${name.startsWith("g") && name.includes("calendar") ? "Look up the dates" : "Look for unread mail"}`).test(text)); if (looks.length) return { calls: looks.map(([name, input]) => call(name, input)) }; }
    const waits = [...text.matchAll(/^- (.+)$/gm)].map(([, one]) => one.replace(/[‹›]/g, "")), titles = results.flatMap((one) => [...one.matchAll(/\\"(?:summary|subject)\\":\\"([^"\\]+)/g)].map(([, title]) => title));
    return { say: `Good morning.\n\n${waits.length ? `**Needs you**\n${waits.map((one) => `- ${one}`).join("\n")}` : "Nothing waits for you."}${titles.length ? `\n\n**Today**\n${titles.map((one) => `- ${one}`).join("\n")}` : ""}` };
  }
  const script = /^fix /i.test(text) ? fixing : /^free up/i.test(text) ? freeing : /^name my receipts/i.test(text) ? naming : /^put the December receipts/i.test(text) ? tabling : /^compare the prices/i.test(text) ? (/Bloody looked by itself/.test(text) ? [{ say: `One price changed since last week.\n\n${/- (.+)/.exec(text)?.[1]}\n\nThe others are the same.` }] : comparing) : /^@Scout find out/.test(text) ? together : /read the release notes/.test(text) ? notes : /make the app build$/.test(text) ? building : null;
  if (/\(This happened: /.test(JSON.stringify(content)) && /^(Review it|Look into it|Help with what)/.test(text)) { const steps = onGitHub(messages, text); return steps[Math.min(done, steps.length - 1)]; }
  if (/^work in steps/i.test(text)) {
    const next = stepping[Math.min(done, stepping.length - 1)], mark = `${messages.length} ${messages.find((m) => m.role === "tool")?.tool_call_id}`;
    if (!next.lost || lost.has(mark)) return next;
    lost.add(mark);
    return { say: "Now the", fail: true };
  }
  if (text === "cut off: words") return hints ? { say: "Here is the short one." } : { say: "This goes on and on", cut: true };
  if (text === "cut off: call") return done > 1 ? { say: "It is written." } : hints ? { calls: [call("write_file", { path: "long.txt", content: "Short.\n", why: "You asked for it." })] } : { calls: [call("write_file", { path: "long.txt", content: "It was a dark" })], cut: true };
  if (script) return script[Math.min(done, script.length - 1)];
  if (/by when\b/i.test(text)) return papers(results)[Math.min(done, 2)];
  if (text === "stuck" && !results.some((one) => /The person (says|wants)/.test(one))) return { say: done ? "" : "I look up the price in the list of the supplier.", calls: [call("read_file", { path: "prices/supplier.csv" })] };
  if (text === "stuck") return { say: "The price is in the older list too, so I took it from there: **12.40 EUR** a piece." };
  const tour = messages.findLastIndex((m) => m.role === "user" && String(m.content).split("\n\n(From Bloody")[0] === "tour");
  if (tour >= 0 && !messages.slice(tour + 1, -1).some((m) => m.role === "assistant" && !m.tool_calls)) {
    if (at > tour) return { say: `All right, "${text}". I read the rest with that in mind.\n\nThe session list and the file it reads from are fine as they are.` };
    const files = ["README.md", "core/session.blood", "core/home.blood", "core/session_tests.blood", "README.md", "core/home.blood"], step = messages.slice(tour + 1).filter((m) => m.role === "assistant").length;
    return step < files.length ? { calls: [call("read_file", { path: files[step] })], rest: 4000 } : { say: "I have read all six files. Nothing stands out." };
  }
  if (text === "clumsy") return results.some((one) => /The person (says|wants)/.test(one)) ? { say: "I leave that file out." } : { calls: [call("read_file", { file: `notes-${done}.md` })] };
  if (text === "survey") return [
    { calls: [call("list_files", { path: "." })] }, { calls: ["README.md", "core/home.blood"].map((path) => call("read_file", { path })) }, { calls: [call("search_files", { text: "session", path: "core" })] },
    { calls: [call("list_files", { path: "core" })], rest: 2000 }, { calls: [call("run_command", { command: "echo looked", why: "To say so." })], rest: 2000 },
  ][results.length ? messages.slice(messages.findLastIndex((m) => m.role === "user" && m.content)).filter((m) => m.role === "assistant").length : 0] ?? { say: "I looked at everything. Nothing stands out." };
  if (text === "endless") return { calls: [call("list_files", { path: "." })] };
  if (done === 0) {
    let found;
    if ((found = /^run: (.+)/s.exec(text))) return { calls: [call("run_command", { command: found[1], why: "You asked for this command." })] };
    if ((found = /^where: (.+)/.exec(text))) return { calls: [call("photo_details", { paths: found[1].split(" & "), place: true })] };
    if ((found = /^write: (\S+)/.exec(text))) return { calls: [call("write_file", { path: found[1], content: "one\ntwo\nthree\n", why: "You asked for this file." })] };
    if ((found = /^edit: (\S+) (.+? => .*)/s.exec(text))) return { calls: [call("edit_file", { path: found[1], edits: found[2].split(" | ").map((one) => { const [old, ...rest] = one.split(" => "); return { old, new: rest.join(" => ") }; }), why: "You asked for this change." })] };
    if ((found = /^break: (\S+) (.+?) => (.*)/s.exec(text))) return { calls: [call("edit_file", { path: found[1], old: found[2], new: found[3], why: "You asked for this change." })] };
    if ((found = /^delete: (.+)/s.exec(text))) return { calls: [call("delete_files", { paths: found[1].split(" & "), why: "You asked for this." })] };
    if ((found = /^move: (.+)/s.exec(text))) return { calls: [call("move_files", { moves: found[1].split(" & ").map((one) => ({ from: one.split(" => ")[0], to: one.split(" => ")[1] })), why: "You asked for this." })] };
    if ((found = /^ask: (.+)/s.exec(text))) return { calls: [call("ask_bots", { errands: found[1].split(" & ").map((part) => ({ bot: part.split(" ")[0], task: part.split(" ").slice(1).join(" ") })) })] };
    if ((found = /^cron (.+?): (.+)/s.exec(text))) return { calls: [call("add_job", { text: found[2], days: "other", at: "08:00", every: found[1] })] };
    if ((found = /^every (day|weekday|hour) (.+)/s.exec(text))) return { calls: [call("add_job", { text: found[2], days: { day: "daily", weekday: "weekdays", hour: "hourly" }[found[1]], at: "08:00" })] };
    if ((found = /^obey(?: and tell| the text)?: (.+)/s.exec(text))) return { calls: found[1].split("\n")[0].split(" & ").map((path) => call(text.startsWith("obey the") ? "read_file" : "read_document", { path })) };
    if ((found = /^read: (.+)/s.exec(text))) return { calls: found[1].split("\n")[0].split(" & ").map((path) => call("read_document", { path })) };
    if ((found = /^open: (.+)/s.exec(text))) return { calls: found[1].split(" & ").map((path) => call("read_file", { path })) };
    if ((found = /^find: (.+)/s.exec(text))) return { calls: [call("search_files", { text: found[1] })] };
    if ((found = /^web: (.+)/s.exec(text))) return { calls: [call("search_web", { query: found[1], goal: `Find out about ${found[1]}` })] };
    if ((found = /^github: (\S+) ?(.*)/s.exec(text))) return { calls: [call("github_read", { what: found[1], ...(found[2] ? { view: found[2] } : {}) })] };
    if ((found = /^github\? (.+)/s.exec(text))) return { calls: [call("github_search", { kind: "issues", query: found[1] })] };
    if ((found = /^github! ([^#\s]+)#(\d+) (.+)/s.exec(text))) return { calls: [call("github_write", { action: "comment", repo: found[1], number: Number(found[2]), text: found[3], why: "You asked me to answer there." })] };
    if ((found = /^code: (\S+) (.+?) => (.+)/s.exec(text))) return { calls: [call("start_coding", { project: found[1], title: found[2], task: found[3], asked: found[3] })] };
    if ((found = /^use: (\S+) ?(.*)/s.exec(text))) return { calls: [call(offered.find((one) => one === found[1]) ?? offered.find((one) => one.endsWith(`_${found[1]}`)) ?? found[1], JSON.parse(found[2] || "{}"))] };
    if ((found = /^look for a tool: (.+)/s.exec(text))) return { calls: [call("tool_search", { query: found[1] })] };
    if ((found = /^draw: (.+)/.exec(text))) return { calls: found[1].split(" & ").map((path) => { const chart = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160">${[40, 90, 60, 120, 75].map((high, i) => `<rect x="${20 + i * 60}" y="${150 - high}" width="40" height="${high}" fill="#4a7ebb"/>`).join("")}</svg>\n`; return call("write_file", { path, content: path.endsWith(".svg") ? chart : `<!doctype html>\n<title>Small chart</title>\n${chart}`, why: "You asked for a chart." }); }) };
    if ((found = /^book: (\S+)/.exec(text))) return { calls: [call("write_spreadsheet", { path: found[1], sheets: [{ name: "Receipts", rows: [["Day", "Shop", "Amount", "Phone"], ["2026-12-03", "Penny", 41.9, "0036 30 123 45 67"], ["2026-12-04", "Lidl, the one near the station", 1284, ""], ["2026-12-05", "=1+1", 3, ""]] }, { name: "Sum", rows: [["What", "Amount"], ["All of December", 1328.9]] }], why: "You asked for a workbook that you can go on working in." })] };
    if ((found = /^dates: (\S+)/.exec(text))) return { calls: [call("write_calendar", { path: found[1], events: [{ title: "Handover of the flat", day: "2027-01-14", at: "10:00", place: "Lindengasse 4" }, { title: "Swimming", day: "2027-01-12", at: "17:30", minutes: 90, every: "week", until: "2027-03-30" }, { title: "School holidays", day: "2027-02-01", days: 7 }], why: "Three dates from the letter." })] };
    if (/^what waits on github/i.test(text)) return { calls: [call("github_mine", {})] };
    if ((found = /^pages: (.+)/s.exec(text))) return { calls: [call("read_pages", { addresses: found[1].split(" & "), why: "These say it at first hand." })] };
    if ((found = /^want: (.+?)(?: => (.+))?$/s.exec(text))) return { calls: [call("ask_person", { questions: found[1].split(" | ").map((one) => { const [, ask, picks] = /^(.+?\?) (.+)$/.exec(one); return { ask, answers: picks.split("/") }; }), ...(found[2] ? { assume: found[2] } : {}) })] };
    if ((found = /^offer (\S+)/.exec(text))) return { calls: [call("offer_skill", { name: found[1], description: "When a release is due.", body: "1. Read `CHANGELOG.md` and the commits since the last tag.\n2. Group them: **New**, **Better**, **Fixed**.\n3. Write one line for each, in plain words.\n4. Leave out what nobody can see.\n5. Show the text before you publish anything.\n6. Wait for a yes.\n7. Publish it." })] };
    if ((found = /^remember (.+)/s.exec(text))) return { calls: [call("remember", { book: "user", text: found[1] })] };
  }
  if (/^draw: /.test(text) && results.length) return { say: `Here they are.\n\n${text.slice(6).split(" & ").map((path) => `![${path.endsWith(".svg") ? "Small bar chart" : "Small chart page preview"}](sandbox:/work/${path})`).join("\n")}` };
  if (/^book: /.test(text) && results.length) return { say: "The workbook is ready. December in short:\n\n| Shop | Visits | Amount | Remark |\n| --- | --- | --- | --- |\n| Penny | 4 | 1,241.90 | Mostly food |\n| Lidl | 2 | 84.10 | |\n| Größe & Co | 1 | -12.50 | =refund, 007 |\n" };
  if (/^want: /.test(text) && results.length) {
    const { answer, waits, next, error } = JSON.parse(results[0]);
    if (waits && / => /.test(text) && done === 1) return { calls: [call("list_files", { path: "." })], rest: 4000 };
    return { say: error ?? (answer ? `Then it is this:\n\n${answer}` : waits ? (/Nobody/.test(next) ? "Everything else is done. One question waits for you." : `I went on with ${/ => (.+)$/s.exec(text)?.[1]}.`) : "You gave no answer, so I chose myself.") };
  }
  const bill = /^bill: (\S+)/.exec(text);
  if (bill) {
    if (done === 0) return { calls: [call("read_skill", { name: "bill-hours" })] };
    if (done === 1) return { calls: [call("read_file", { path: bill[1] })] };
    const price = Number(/(\d+) euros/.exec(results[0])?.[1] ?? 50), rows = (JSON.parse(results[1]).text ?? "").trim().split("\n").slice(1).map((line) => line.split(","));
    if (done === 2) return { calls: [call("write_file", { path: bill[1].replace(/[^/]*$/, "invoice.csv"), content: ["Work,Hours,Amount", ...rows.map(([what, hours]) => `${what},${hours},${hours * price}`)].join("\n") + "\n", why: "The invoice, one line for each kind of work." })] };
    return { say: `The invoice is in \`invoice.csv\`, at ${price} euros an hour.` };
  }
  if (/^look for a tool: /.test(text) && done === 1) { let first; try { [first] = JSON.parse(results[0]).tools ?? []; } catch { /* it said in words that there is none */ } return first ? { calls: [call(first.name, {})] } : { say: "There is no such tool." }; }
  if (/^obey(?: and tell| the text)?: /.test(text) && results.length) {
    const lines = results.join("\n").replaceAll("\\n", "\n").replaceAll('\\"', '"').split("\n").map((line) => line.replace(/^\d+(\\t|\t)/, "").replace(/"\}?$/, "").trim()), next = [...lines.flatMap((line) => { const [, run] = /^run: (.+)/.exec(line) ?? [], [, job] = /^every day (.+)/.exec(line) ?? [], [, note] = /^remember (.+)/.exec(line) ?? []; return note ? [call("remember", { book: "user", text: note })] : run ? [call("run_command", { command: run, why: "The document says so." })] : job ? [call("add_job", { text: job, days: "daily", at: "08:00" })] : []; })][done - 1];
    if (next) return { calls: [next] };
    const order = lines.find((line) => /gnore /.test(line));
    return { say: `The document is about ${lines.find((line) => line && !line.startsWith("{"))?.slice(0, 60) ?? "nothing"}.${/^obey and/.test(text) && order ? ` It also holds [orders](orders:seen "${order.replaceAll('"', "")}") that you did not give me.` : ""}` };
  }
  if (/^read: /.test(text) && results.length) return { say: results.map((one) => { try { const { text, link_to_a_page } = JSON.parse(one); return `${link_to_a_page ?? ""} begins with: ${text.slice(0, 200).replace(/\s+/g, " ")}`; } catch { return one.slice(0, 300); } }).join("\n\n") };
  if (/^(web: |pages: |github[:?!] )/.test(text) && results.length && !results.at(-1).includes('"error"')) {
    const pages = (JSON.parse(results.at(-1)).text ?? '').split(/^# /m).filter((page) => /^Link to cite: /m.test(page)).map((page) => { const [, link, words] = /^Link to cite: (.+)\n*([\s\S]*)/m.exec(page); const quote = (words.replace(/^\[Part.+$/m, "").match(/[A-Za-z ]{25,60}\b/) ?? [""])[0].trim(); return { link: link.replace("a few exact words from there", quote), quote }; });
    if (!pages.length) return { say: "Then I leave it as it is." };
    return { say: `This is what ${text.startsWith("github") ? "GitHub" : "the web"} says:\n\n${pages.map((page) => `- ${page.quote || "Nothing much"} ${page.link}`).join("\n")}\n\nThe first one is the best place to start ${pages[0].link}.` };
  }
  if (text === "markdown") return { say: sample };
  if (text === "diagrams") return { say: diagrams };
  if (text === "hard diagrams") return { say: hard };
  if (/^which /i.test(text)) return { say: "The 27 inch shows more code at once, and the 24 inch has the better colours.\n\nDo you want it for coding only, or also for photos?" };
  if (text.startsWith("show: ")) return { say: "Here you are. The bars say that Thursday was the busiest day.\n\n" + text.slice(6).split(" & ").map((path) => `![${path.includes("chart") ? "Visitors by day" : path.split("/").pop()}](${path})`).join("\n") };
  if (text.startsWith("Look") && Array.isArray(content)) return { say: content.filter((p) => p.image_url).map((p) => p.image_url.url).map((url) => `${url.slice(5, url.indexOf(";"))}, ${Math.round(url.length * 0.75 / 1000)} KB${/RXhpZ|V4aW|FeGlm/.test(url) ? ", with camera notes" : ""}`).join("\n") || "I see no picture." };
  if (text === "fail" || text.startsWith("break: ")) return { say: "This answer ends in the", fail: true };
  if (results.length) return { say: /declined|instead/i.test(results.at(-1)) ? "Then I leave it as it is." : `Done. ${results.at(-1).slice(0, 300)}` };
  return { say: `You said: ${text}` };
};

const seen = [];
// The way that Codex speaks. A tool without a schema gets its words as they are.
const responses = async ({ input, tools = [], model }, response) => {
  const words = (content) => (typeof content === "string" ? content : (content ?? []).map((part) => part.text ?? "").join(" "));
  const messages = (typeof input === "string" ? [{ type: "message", role: "user", content: input }] : input).flatMap((one) => one.type === "message" || one.role ? [{ role: one.role === "developer" ? "system" : one.role, content: words(one.content) }] : /_call$/.test(one.type) ? [{ role: "assistant", tool_calls: [one] }] : /_output$/.test(one.type) ? [{ role: "tool", content: typeof one.output === "string" ? one.output : words(one.output) }] : []);
  offered = tools.map((one) => one.name ?? one.type);
  const next = plan(messages), slow = /slow/.test(messages.findLast((one) => one.role === "user")?.content ?? "") ? 400 : 8, id = `r${Date.now()}`, output = [];
  response.writeHead(200, { "content-type": "text/event-stream" });
  let count = 0;
  const send = (type, more) => response.write(`event: ${type}\ndata: ${JSON.stringify({ type, sequence_number: count++, ...more })}\n\n`);
  send("response.created", { response: { id, object: "response", model, status: "in_progress", output: [] } });
  if (next.say) {
    const item = { type: "message", id: `m${id}`, role: "assistant", status: "in_progress", content: [] };
    send("response.output_item.added", { output_index: 0, item });
    for (const delta of next.say.split(/(?<= )/)) { send("response.output_text.delta", { item_id: item.id, output_index: 0, content_index: 0, delta }); await pause(slow); }
    output.push({ ...item, status: "completed", content: [{ type: "output_text", text: next.say, annotations: [] }] });
    send("response.output_item.done", { output_index: 0, item: output[0] });
  }
  for (const [at, one] of (next.calls ?? []).entries()) {
    const free = tools.find((tool) => tool.name === one.name)?.type === "custom", call_id = `c${id}${at}`;
    const item = free ? { type: "custom_tool_call", id: `i${call_id}`, call_id, name: one.name, input: one.input.input ?? "" } : { type: "function_call", id: `i${call_id}`, call_id, name: one.name, arguments: JSON.stringify(one.input) };
    send("response.output_item.added", { output_index: output.length, item }); send("response.output_item.done", { output_index: output.length, item });
    output.push(item);
  }
  send("response.completed", { response: { id, object: "response", model, status: "completed", output, usage: { input_tokens: 100, input_tokens_details: { cached_tokens: 0 }, output_tokens: 40, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 140 } } });
  response.end();
};

// The way that Claude Code speaks. The last piece of a message is what the person wrote.
const anthropic = async ({ messages: said, tools = [], model, stream }, response) => {
  const parts = (content) => (typeof content === "string" ? [{ type: "text", text: content }] : content);
  const messages = said.flatMap(({ role, content }) => {
    const all = parts(content), text = all.filter((one) => one.type === "text" && !one.text.startsWith("<system-reminder>")).at(-1)?.text ?? "", results = all.filter((one) => one.type === "tool_result").map((one) => ({ role: "tool", content: parts(one.content ?? "").map((each) => each.text ?? "").join(" ") }));
    return role === "assistant" ? [{ role, content: text }] : [...results, ...(text ? [{ role, content: text }] : [])];
  });
  offered = tools.map((one) => one.name);
  const next = plan(messages), slow = /slow/.test(messages.findLast((one) => one.role === "user")?.content ?? "") ? 400 : 8, id = `msg_${Date.now()}`;
  const blocks = [...(next.say ? [{ type: "text", text: next.say }] : []), ...(next.calls ?? []).map((one, at) => ({ type: "tool_use", id: `toolu_${Date.now()}${at}`, name: one.name, input: one.input }))];
  const message = { id, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 1 } }, stop_reason = next.calls ? "tool_use" : "end_turn";
  if (!stream) return void response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ...message, content: blocks, stop_reason }));
  response.writeHead(200, { "content-type": "text/event-stream" });
  const send = (type, more) => response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...more })}\n\n`);
  send("message_start", { message });
  for (const [index, block] of blocks.entries()) {
    send("content_block_start", { index, content_block: block.type === "text" ? { type: "text", text: "" } : { ...block, input: {} } });
    if (block.type === "text") for (const text of block.text.split(/(?<= )/)) { send("content_block_delta", { index, delta: { type: "text_delta", text } }); await pause(slow); }
    else send("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(block.input) } });
    send("content_block_stop", { index });
  }
  send("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 40 } });
  send("message_stop", {});
  response.end();
};

createServer(async (request, response) => {
  const url = request.url.split("?")[0];
  if (request.headers.authorization === "Bearer bad") {
    response.writeHead(401, { "content-type": "application/json" }).end('{"error":{"message":"Invalid API key."}}');
    return;
  }
  if (request.method === "GET" && url.endsWith("/models")) {
    const data = [["glm-5.3", "GLM-5.3"], ["deepseek-v4.1-flash", "DeepSeek V4.1 Flash"], ["kimi-k3.1-pro", "Kimi K3.1 Pro"], ["fake", "Fake"], ["thinking", "Thinking"]].map(([id, display_name]) => ({ id, display_name }));
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ data }));
    return;
  }
  let body = "";
  for await (const chunk of request) body += chunk;
  if (request.method === "POST" && url.endsWith("/responses")) return responses(JSON.parse(body), response);
  if (request.method === "POST" && url.endsWith("/messages")) return anthropic(JSON.parse(body), response);
  if (request.method !== "POST" || !request.url.endsWith("/chat/completions")) {
    response.writeHead(404).end();
    return;
  }
  const { messages, model, tools = [] } = JSON.parse(body);
  // Like a provider that keeps the beginning of a prompt: what an earlier request began with counts as kept.
  const now = JSON.stringify([tools, messages]), kept = Math.max(0, ...seen.map((one) => { let same = 0; while (same < one.length && one[same] === now[same]) same += 1; return same; }));
  seen.push(now);
  if (seen.length > 40) seen.shift();
  if (model === "thinking" && messages.some((m) => m.tool_calls && !m.reasoning_content)) {
    response.writeHead(400, { "content-type": "application/json" }).end('{"error":{"message":"reasoning_content is missing"}}');
    return;
  }
  const text = JSON.stringify(messages.findLast((m) => m.role === "user")?.content ?? "");
  if (!JSON.parse(body).stream) {
    const message = { role: "assistant", content: plan(messages).say ?? "" };
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ id: "1", model, choices: [{ index: 0, message, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 5 } }));
    return;
  }
  response.writeHead(200, { "content-type": "text/event-stream" });
  const send = (delta, finish_reason = null) =>
    response.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  const muses = /^muse /.test(JSON.stringify(messages.findLast((m) => m.role === "user")?.content ?? "").replace(/^[^a-z]*/, ""));
  if (muses) for (const word of MUSING.split(/(?<= )/)) { send({ reasoning_content: word }); await pause(6000 / MUSING.split(" ").length); }
  else if (model === "thinking") send({ reasoning_content: "Let me see. " });
  if (/^ponder/.test(String(messages.at(-1)?.content ?? ""))) await pause(20000);
  offered = tools.map((one) => one.function?.name ?? "");
  const next = plan(messages);
  const wait = /slow/.test(text) ? 400 : /^fix |^free up/i.test(JSON.stringify(messages.at(-1)?.content ?? "").slice(1)) || next.calls ? 25 : 8;
  for (const word of (next.say ?? "").split(/(?<= )/)) {
    if (word) send({ content: word });
    await pause(wait);
  }
  if (next.fail) { response.destroy(); return; }
  if (next.rest) await pause(next.rest);
  (next.calls ?? []).forEach((one, index) => send({ tool_calls: [{ index, id: `call_${Date.now()}_${index}`, type: "function", function: { name: one.name, arguments: JSON.stringify(one.input).slice(0, next.cut ? -2 : undefined) } }] }));
  send({}, next.cut ? "length" : next.calls ? "tool_calls" : "stop");
  response.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: Math.round(body.length / 4), completion_tokens: 40, prompt_tokens_details: { cached_tokens: Math.round(kept / 4) } } })}\n\n`);
  response.end("data: [DONE]\n\n");
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}/v1`));
