// A small mail server to connect, for trying out mail without an account. It speaks only as much IMAP as Bloody needs.
//
//   node tools/fake-mail.mjs PORT [FOLDER]    login anna@example.com, password "open sesame". What is saved goes to FOLDER, if there is one.
//
// It prints every command, so that one sees that nothing was marked as read, sent or deleted.
import { createServer } from "node:net";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [port = "1143", folder] = process.argv.slice(2);
const day = (back) => new Date(Date.now() - back * 86400000).toUTCString().replace("GMT", "+0000");
const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VEVENT", "UID:walk@example.com", "DTSTART;TZID=Europe/Vienna:20270114T100000", "DTEND;TZID=Europe/Vienna:20270114T110000", "SUMMARY:Handover of the flat", "LOCATION:Lindengasse 4", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
const mail = (headers, body) => `${headers.join("\r\n")}\r\nMIME-Version: 1.0\r\n${body}`.replace(/\r?\n/g, "\r\n");
const readable = (raw) => raw.replace(/(?<!\?)=\r?\n/g, "").replace(/=\?([^?]+)\?(.)\?([^?]*)\?=/g, (_, set, how, text) => Buffer.from(how.toUpperCase() === "B" ? Buffer.from(text, "base64") : text.replaceAll("_", " ").replace(/=(..)/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))), "latin1").toString("utf8")).replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
const plain = (text) => `Content-Type: text/plain; charset=utf-8\n\n${text}\n`;
const BOXES = {
  INBOX: [
    { uid: 101, flags: ["\\Seen"], raw: mail(["From: Penny <news@penny.example>", "To: anna@example.com", "Subject: Offers of the week", `Date: ${day(9)}`, "Message-ID: <1@penny.example>"], plain("Butter 1.99\nCoffee 5.49")) },
    { uid: 104, flags: [], raw: mail(["From: =?UTF-8?B?" + Buffer.from("Müller Hausverwaltung").toString("base64") + "?= <office@mueller.example>", "To: Anna <anna@example.com>", "Subject: =?utf-8?Q?K=C3=BCndigung_and_handover_of_the_flat?=", `Date: ${day(2)}`, "Message-ID: <4@mueller.example>"],
      `Content-Type: multipart/mixed; boundary="cut"\n\n--cut\nContent-Type: text/plain; charset=iso-8859-1\nContent-Transfer-Encoding: quoted-printable\n\nDear Anna,\n\nwe confirm that the lease ends on 31 January 2027. Please tell us by 10 January who is t=\nhere for the handover. The deposit is 1.200 =A4.\n\nGr=FC=DFe\nM. M=FCller\n--cut\nContent-Type: text/calendar; charset=utf-8; name="handover.ics"\nContent-Disposition: attachment; filename="handover.ics"\n\n${ics}\n--cut--\n`) },
    { uid: 107, flags: [], raw: mail(["From: Ben <ben@example.org>", "To: anna@example.com", "Subject: Dinner on Friday?", `Date: ${day(0)}`, "Message-ID: <7@example.org>"], `Content-Type: multipart/alternative; boundary="b"\n\n--b\n${plain("Hi Anna,\n\nare you free on Friday at 19:00? I would book a table for four.\n\nBen")}--b\nContent-Type: text/html; charset=utf-8\n\n<p>Hi Anna,</p><p>are you free on <b>Friday at 19:00</b>? I would book a table for four.</p><p>Ben</p>\n--b--\n`) },
  ],
  Entw_AOw: [], Sent: [], Trash: [],
};
const NAMES = { INBOX: ["INBOX", "\\HasNoChildren"], Entw_AOw: ["Entw&APw-rfe", "\\HasNoChildren \\Drafts"], Sent: ["Sent", "\\HasNoChildren \\Sent"], Trash: ["Trash", "\\HasNoChildren \\Trash"] };
const boxOf = (name) => Object.keys(NAMES).find((key) => NAMES[key][0].toLowerCase() === name.toLowerCase());
const words = (text) => text.match(/"(?:[^"\\]|\\.)*"|\([^)]*\)|[^\s]+/g)?.map((one) => (one.startsWith('"') ? one.slice(1, -1).replace(/\\(.)/g, "$1") : one)) ?? [];

createServer((socket) => {
  let box, begun = "", open = false, held = Buffer.alloc(0), wait;
  const say = (line) => socket.write(`${line}\r\n`);
  const ids = (set, all) => set.split(",").flatMap((part) => { const [a, b = a] = part.split(":"); const last = all.at(-1)?.uid ?? 0, from = a === "*" ? last : Number(a), to = b === "*" ? last : Number(b); return all.filter((one) => one.uid >= Math.min(from, to) && one.uid <= Math.max(from, to)); });
  say("* OK [CAPABILITY IMAP4rev1 AUTH=PLAIN SASL-IR UIDPLUS] Ready");
  const run = (line) => {
    console.log(line.replace(/(LOGIN \S+ ).*/i, "$1…").replace(/(AUTHENTICATE PLAIN ).*/i, "$1…"));
    const [tag, first = "", ...more] = line.split(" "), verb = first.toUpperCase(), rest = more.join(" "), all = box ? BOXES[box] : [];
    const login = (user, pass) => { open = user === "anna@example.com" && pass === "open sesame"; say(open ? `${tag} OK Logged in` : `${tag} NO [AUTHENTICATIONFAILED] Invalid credentials`); };
    const sasl = (text) => { const [, user, pass] = Buffer.from(text, "base64").toString().split("\0"); login(user, pass); };
    if (verb === "CAPABILITY") { say("* CAPABILITY IMAP4rev1 AUTH=PLAIN SASL-IR UIDPLUS"); say(`${tag} OK Done`); }
    else if (verb === "AUTHENTICATE") { const [, start] = words(rest); if (start) sasl(start); else { wait = (text) => { wait = undefined; sasl(text); }; say("+ "); } }
    else if (verb === "LOGIN") login(...words(rest));
    else if (verb === "LOGOUT") { say("* BYE"); say(`${tag} OK Bye`); socket.end(); }
    else if (verb === "NOOP") say(`${tag} OK Done`);
    else if (!open) say(`${tag} NO Log in first`);
    else if (verb === "LIST" || verb === "LSUB") { for (const [name, flags] of Object.values(NAMES)) say(`* ${verb} (${flags}) "/" "${name}"`); say(`${tag} OK Done`); }
    else if (verb === "SELECT" || verb === "EXAMINE") { box = boxOf(words(rest)[0]); if (!box) { say(`${tag} NO No such mailbox`); return; } say(`* ${BOXES[box].length} EXISTS`); say("* FLAGS (\\Seen \\Draft)"); say("* OK [UIDVALIDITY 77] Ok"); say(`${tag} OK [READ-${verb === "SELECT" ? "WRITE" : "ONLY"}] Done`); }
    else if (verb === "APPEND") {
      const size = Number(/\{(\d+)\+?\}$/.exec(line)?.[1] ?? 0), into = boxOf(words(rest)[0]);
      if (!into) { say(`${tag} NO [TRYCREATE] No such mailbox`); return; }
      const flags = /\(([^)]*)\)/.exec(rest)?.[1].split(" ") ?? [];
      wait = { size, done: (raw) => { const uid = 900 + BOXES[into].length; BOXES[into].push({ uid, flags, raw }); if (folder) { mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, `${uid}.eml`), raw, "latin1"); } console.log(`saved ${uid} in ${NAMES[into][0]} ${flags.join(" ")}`); say(`${tag} OK [APPENDUID 77 ${uid}] Done`); } };
      say("+ Go on");
    }
    else {
      const by = verb === "UID", [what, ...args] = by ? words(rest) : [verb, ...words(rest)], act = what.toUpperCase();
      if (act === "SEARCH") {
        if (process.env.PLAIN_ONLY && /[\x80-\xff]/.test(line)) return say(`${tag} BAD Only letters from a to z`);
        const left = args.map((one) => Buffer.from(one, "latin1").toString("utf8")).filter((one) => !/^(CHARSET|UTF-8)$/i.test(one)); let found = all;
        for (let i = 0; i < left.length; i++) {
          const key = left[i].toUpperCase(), next = () => left[++i] ?? "", has = (one, part) => readable(one.raw).toLowerCase().includes(part.toLowerCase());
          if (key === "UNSEEN") found = found.filter((one) => !one.flags.includes("\\Seen"));
          else if (key === "TEXT" || key === "BODY") { const part = next(); found = found.filter((one) => has(one, part)); }
          else if (["FROM", "TO", "SUBJECT"].includes(key)) { const part = next(), line = new RegExp(`^${key}: .*`, "im"); found = found.filter((one) => (line.exec(readable(one.raw))?.[0] ?? "").toLowerCase().includes(part.toLowerCase())); }
          else if (key === "SINCE") { const from = Date.parse(next()); found = found.filter((one) => Date.parse(/^Date: (.*)$/im.exec(one.raw)[1]) >= from); }
          else if (key === "BEFORE") { const to = Date.parse(next()); found = found.filter((one) => Date.parse(/^Date: (.*)$/im.exec(one.raw)[1]) < to); }
        }
        say(`* SEARCH ${found.map((one) => (by ? one.uid : all.indexOf(one) + 1)).join(" ")}`); say(`${tag} OK Done`);
      }
      else if (act === "FETCH") {
        const some = by ? ids(args[0], all) : all.filter((_, i) => ids(args[0], all.map((_, k) => ({ uid: k + 1 }))).some((one) => one.uid === i + 1)), want = rest;
        for (const one of some) {
          const parts = [`UID ${one.uid}`]; if (/FLAGS/i.test(want)) parts.push(`FLAGS (${one.flags.join(" ")})`); if (/RFC822\.SIZE/i.test(want)) parts.push(`RFC822.SIZE ${one.raw.length}`);
          socket.write(`* ${all.indexOf(one) + 1} FETCH (${parts.join(" ")}`);
          const body = /BODY(\.PEEK)?\[([^\]]*)\]/i.exec(want);
          if (body) {
            const head = one.raw.slice(0, one.raw.indexOf("\r\n\r\n") + 4), fields = /HEADER\.FIELDS \(([^)]*)\)/i.exec(body[2])?.[1].toLowerCase().split(" ");
            const text = fields ? `${head.trim().split(/\r\n(?!\s)/).filter((line) => fields.includes(line.split(":")[0].toLowerCase())).join("\r\n")}\r\n\r\n` : /HEADER/i.test(body[2]) ? head : one.raw;
            const cut = /BODY\.PEEK\[[^\]]*\]<(\d+)\.\d+>/i.exec(want);
            socket.write(` BODY[${body[2]}]${cut ? `<${cut[1]}>` : ""} {${Buffer.byteLength(text, "latin1")}}\r\n`); socket.write(Buffer.from(text, "latin1"));
            if (!body[1] && !one.flags.includes("\\Seen")) { one.flags.push("\\Seen"); console.log(`MARKED AS READ ${one.uid}`); }
          }
          say(")");
        }
        say(`${tag} OK Done`);
      }
      else if (act === "STORE") { console.log("STORE!"); say(`${tag} OK Done`); }
      else say(`${tag} BAD What?`);
    }
  };
  socket.on("data", (bytes) => {
    held = Buffer.concat([held, bytes]);
    for (;;) {
      if (wait?.size !== undefined) { if (held.length < wait.size) return; const raw = held.subarray(0, wait.size).toString("latin1"), { done } = wait; held = held.subarray(wait.size); wait = undefined; done(raw); continue; }
      const end = held.indexOf("\n"); if (end < 0) return;
      let line = held.subarray(0, end).toString("latin1").replace(/\r$/, ""); held = held.subarray(end + 1);
      // A piece with its length in front goes on in the next line. It becomes a word between quotes here.
      const piece = !/ APPEND /i.test(line) && /\{(\d+)\+\}$/.exec(line);
      if (piece) { const size = Number(piece[1]); begun = `${line.slice(0, piece.index)}"${held.subarray(0, size).toString("utf8")}"`; held = held.subarray(size); continue; }
      line = begun + line; begun = "";
      if (typeof wait === "function") wait(line); else if (line) run(line);
    }
  });
  socket.on("error", () => {});
}).listen(Number(port), "127.0.0.1", () => console.log(`Mail at imap://127.0.0.1:${port}`));
