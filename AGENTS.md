# Working on Bloody

`core` holds all behaviour. `cli`, `gateway`, `desktop` and `web` only show it and collect input. Put new behaviour in `core` with a test.

## How a turn runs

1. A front end makes a `Turn` and hands it to `send`, which claims the session or puts the message in its queue. One `work` call runs the claimed ones and the helpers, `SEATS` at a time. A turn that waits for an answer gives its seat away, and at most `OPEN_TURNS` are open.
2. `run_with` in `core/turn.blood` builds the messages from the bot's instructions, its session, the notes and the list of skills, then calls `genai.stream_agent`.
3. `DeskTools` in `core/tools.blood` runs the tools. `Front.approve` is asked inside `run_tool`, so no front end can skip it. `run_watched` ends a command, and all it started, as soon as the turn is stopped. `weigh` in `core/rules.blood` answers first where a rule fits, and says why in `Question.because`. A rule with "never" always wins.
   A message with `now` goes into the turn that runs. `Watch.steer` takes it from the board after a step, and `Watch.delivery` says whether the model got it. In the session it is an entry with `told`, which is no prompt, so it never begins a turn.
4. `Board` holds what is live: steps, open questions, queues, news and helpers. The front ends read it several times a second. `stop_help` stops one helper: every check for a stop passes the branch that it stands in, so `Front.cancelled(branch)` is true for that one only.
5. `core/view.blood` turns saved entries and live steps into what a person sees: Markdown, names of tools, times. The window, the browser and the terminal draw the same, so change wording there. `Tail` holds the open turn, so the window draws it many times a second without reading the session again.
   `core/places.blood` says what the file tools may do where. Every new tool that opens a file goes through `permit_read`, which returns the path to open, and every change through `leave_to_change`. Both follow links first, because only the real path counts. The places are read from the bot's file for each call. `save_bot` never changes them, `add_place` and `drop_place` do.
   `core/github.blood` is the way to GitHub, `core/octo.blood` the tools on top of it. A bot names things, and only core builds the path, the method and the arguments of `gh`. Every part of a path goes through `escaped` or `repo_of`. The token goes to `curl` on its input, never as an argument. `github_write` is the only one that sends anything, always with `strict`. Test against the stand-in in `core/github_tests.blood`, never with a real login.
   `core/mailbox.blood` is the way to a mail server, through `curl` with the password on its input, and `core/post.blood` has the tools on top. Nothing there may send, mark as read, move or delete: reading uses `BODY.PEEK`, and the one thing that writes is `APPEND` into the drafts, always with `strict`. `curl` takes no line breaks in a command and decodes every "%" in it. `core/ics.blood` reads and writes calendar files, and changes to them are compared as readable dates.
   `core/servers.blood` has the connected MCP servers: it reads what a person pastes, keeps the tools of each and what bots may do with them, and `use_server` is the only way to call one. The names of their tools always have a "__", which no tool of Bloody may have. It checks the input itself and asks with `strict` unless the choice is "allow", which only counts while the person is there. For jobs a bot needs "away" for that one tool, and what changes something stays a draft all the same. A tool with a schema that it cannot check has a `trouble` and stays off, and one that changed has a `before` and rests. `core/pipes.blood` runs the programs. A turn never talks to one: it puts a `ServerCall` on the board, and one of the `mind_servers` workers takes it.
   `core/sources.blood` knows when each source last worked. A tool that looks outside of its session calls `tried` with how that went, or `tried_site`, which only counts sites that the person named. `TurnView.missed` comes from there and never from what a model says.
   `core/calls.blood` decides with `rings` whether a notification may tell of something. Take news from `news_for`, not from the board. A tool that changes something outside of this computer refuses while `desk.alone`, and says that the bot should draft it.
   `core/filing.blood` deletes and moves files by exact paths, in a loop that asks again if a file changed while the person decided. Only what stood in `Question.items` is touched. `core/bin.blood` puts things into the Recycle Bin by a rename on the same drive, so that it knows where they are and can bring them back. `Question.ways` are other ways to say yes, such as "Try one first".
6. `note_change` keeps the old text of a file before a tool changes it. `undo_changes` puts it back, for one turn or for all, unless somebody else changed the file since. A move or a deletion is a `Change` with `moved`. Undoing goes backwards through the list, and `things_in` follows a file through its names. `core/rewind.blood` goes back to an earlier message: `go_back` keeps the whole session as a copy, so that `return_from` can undo it, and `fork_session` leaves the session as it is. What a person writes about a line is a `Remark`, and `with_remarks` puts it behind their message or their "no". `web/app.js` has a copy of it. `core/undo_tests.blood` tries random work and takes it back: after a change here run it with `--release --seeds 0:3000`.
7. `core/unsent.blood` keeps drafts of the window in `unsent.json` and messages that wait in `waiting.json`. The browser keeps its own drafts. After a stop, a failure or a restart a waiting message is `held`: it goes only when the person says so. Never send one by itself.
8. What a bot learns stands below its answer. `remember` puts the note into its step, and `offer_skill` keeps a skill in `offers.json` until the person saves or drops it. `dress_turns` adds both to the turns, with the words that a note has today. Nothing there asks a question or holds a turn up.
   `core/trials.blood` keeps the sample of a skill and tries it. A trial is a normal turn with `Turn.trial`, in `trials/NAME`: `reach_at` lets it use nothing else, `pretend` answers for every tool that reaches outside, and a command always asks. A new tool that sends, saves or changes something elsewhere belongs into `outside_kind` or `SAVING`, or a trial would really do it.
9. `core/papers.blood` turns documents into pages of Markdown, once per file and change, and keeps them in `papers/`. `check_file` says what will happen to a file before it is sent. An answer names its place with a link such as `[Lease · p. 4](source:ID#4 "words")`, which `open_source` finds again. Text that leaves Bloody goes through `without_sources`.
   `core/scans.blood` is for pages that are only pictures. A helper process, Windows PowerShell with nothing but what Windows brings, draws the pages of a PDF and reads the words in them, ten pages at a time, with a limit for time and memory. `Paper.seen` says which pages came from a picture, and everything that shows such words says it, too. Pages go as pictures only to a model that is known to see them or that asks with `look`, and the drawings go away as soon as they were sent. Elsewhere than on Windows `can_scan` is false and such pages stay unread.
   `core/voice.blood` asks Hex, a program of its own, to listen and to write, and gets its installer. Only `check_setup` says whether that may be opened, and only a click begins it, never a bot. Hex has to outlive the order that starts it, so it runs with `stays`, and the window opens the installer itself: whatever `run_watched` starts otherwise ends with it. `desktop/voice.blood` has the microphone and one worker, which ends what it began, also when the window closes. In a trial, `tools/window.ps1` hides an installed Hex; put a stand-in into `TRIAL/AppData/Roaming/hex/bin/hex.com`. It also keeps `curl` on this computer, or "Install Hex" would fetch and open the real one.
   `core/sheets.blood` writes new Excel files, for a table in an answer and for `write_spreadsheet`. It never writes one that exists, except what the same session wrote and nobody touched since. `as_number` makes a number only of what plainly is one, and a text that begins like a formula never runs, also not in CSV or from the clipboard (`unready`, and its copy in `web/talk.js`). A file that is no text is a `Change` that moved, with its hash in `after`.
   `core/words.blood` opens text files, also old ones that are not in UTF-8, and says in `charset` which letters it took. `edit_file` changes such a file only with the `charset` named, and only if every byte comes back the same. `Change.charset` lets Undo write it the same way.
   `core/photos.blood` sends pictures without place and camera: only the parts of the file that draw it go out, and what it does not know makes it draw the picture again. If that fails, the picture stays here. `photo_details` tells a bot the day of a photo, and the place after a yes.
   `core/sight.blood` lets a bot see pictures in a folder. Not every provider takes a picture as the result of a tool, so `steer` brings them in a message right behind it, which the session does not keep. `ModelInfo.blind` is a model whose list says that it takes none: it gets words instead.
   `core/web.blood` searches and reads web pages. Each site needs a yes or a site rule, and never beats a yes. `curl` only gets addresses that were looked up and checked before, and every redirect is checked again, so no page can point a bot at the home network. Pages are kept like documents, under an id that starts with `w`, and `number_pages` numbers them per turn. `core/webtext.blood` finds the main part of a page.
   `core/leaks.blood` looks through every text on its way to a model. New ways out have to go through it: `sift` asks the person and looks at a whole text before it is cut, `cover` is for jobs that never need a key, such as titles and summaries. `Desk.to` is empty for a model on this computer. Never put a real-looking key into a test, put it together from pieces.
   `core/goes.blood` says where a message goes. If something new leaves the computer, add a line there. `Terms` is what a person chose for one session, as a note in its file. A session with `brief` is moved to `trash/brief` when they leave it, and `sweep` removes it for good a few minutes later.
   `core/fold.blood` keeps long sessions going. Once a session is over `history_chars`, `make_room` asks the model for short jobs for a summary of the older half and puts it as a note in front of the new message. `unfolded` is what the model gets, and the view marks the turn where it begins to read. If the summary fails, those messages are left out and the next turn tries again.
   `core/find.blood` finds things again. `search_everything` gives the best message of each session with its turn, `find_in` marks words in the turns and names each place, such as `turn-3/answer/2`, and `rank_groups` orders names for every list with a search field, so that the window and the browser agree. All of it goes through `fold`, but never use that to check a quote: `core/papers.blood` is strict on purpose.
   `core/browser.blood` has the tools for the browser of a bot and weighs each step (`weigh_press`). `core/lasts.blood` says which links and addresses may be a last step. The words are whole and few, so that other links stay free: add a word with a test for both sides. Such links are remembered for the session (`Front.note_last`), so that their address asks the same. `core/edge.blood` drives Edge over its own port: `do_move` is one step, `weigh_request` stops what a page may not load, and "leave" cuts every connection so that the person is alone with the page. `core/eyes.blood` runs in the page, in a world of its own, and gives each thing a number. A yes to a press holds only while `about` still says the same. Pictures of a page live on the board (`show_page`), never in a file. In tests set `BLOODY_BROWSER_WINDOW` to `none` for no window, or to a place such as `-2600,100`. `PageView.ready` names the button that is left to the person. A page that `holds` is never closed by a bot, and moves to `EdgeTab.kept` when another session needs the browser.
   `core/shelf.blood` finds passages in notes and documents with BM25, over words without accents and endings, for bots (`search_notes`) and for the person in Ctrl K. `files_below` walks a folder for every search and leaves out what a bot may not read. A `Shelf` lives in memory only. The text of documents is kept in `papers/`, so reading them is slow once.
   `core/finder.blood` is the search of a provider: a short model call of its own that `search_web` makes first, with Exa behind it. A page counts only if the search itself named its address.
   `core/searches.blood` has a description for every other search: the address, where the words, the number and the key go, and where the answer has its pages. The blanks are values and never pieces of text, and there are no conditions. A description never chooses an address in the home network. It leaves it empty (`yours`), and the person types it. What such a search finds goes through `sift_value`, and is kept under a name of its own instead of the page's. Exa as a help has a yes of its own, `permit_instead`.
   `core/parts.blood` has the parts of Bloody that bring tools: web, GitHub, mail, browser and connected programs. Each `Part` says which tools it has, which are its own, what a step is called and how it runs, and a person can switch each one off for every bot (`parts_off`). `Config.fitted` takes them from a bot before a turn, and `run_tool` looks once more before each call. A new group of tools becomes a `Part`. What every bot always has stays in `own_tools`. The rights are not part of it: asking, rules and limits stay where they are.
   `core/diagrams.blood` turns a ```mermaid block into a `Drawing`: lines, boxes and words with a `Tone` instead of a colour. `desktop/diagrams.blood` and `picture` in web/talk.js draw it, and a new tone needs its colour in both. What it cannot read stays code.
   `core/shown.blood` has pictures for the person. An answer names one as `![What it is](path)`, and it shows below the words. A new picture that an answer only names shows too. One from the net is never loaded, only linked. In the window, `want_shots` asks a thread of its own for them. `may_show` lets a browser open the pictures of its session and nothing else.
10. `offer_date` keeps an event or a reminder in `plans.json` until the person decides. A reminder is a job with the days "once" that goes on `into` its session.
   `core/goals.blood` keeps the goals of a bot in `goals.json`, one for a session at most. A model can offer one and note what moved, but it cannot close one: that takes the person or a `Check` that is right.
   `core/trace.blood` keeps `sessions/ID.now.json` while a turn runs: the open questions, and every step with an effect from before it begins (`Doing`). `recover` turns what a closed program left into the end of that turn. A lock in `running/` tells whether that program still runs. The same deed (`deed_of`) needs a new yes after that, whatever the settings say.
11. `core/inbox.blood` makes the list of what waits for the person. A turn leaves a file in `ended/` when it begins, which says that it was cut short, and its end takes the place of that. `see` removes the file when somebody looks, so every front end agrees on what is new. `Turn.once` gives one turn another model than the settings say. A failed turn that already changed files or ran commands is never sent again: `retry_turn` goes on from there, and `TurnView.happened` says what was done. `look_at_end` is `see` for a session that is open: it leaves the file alone while a turn runs, or closing Bloody then would go unnoticed. `core/gone.blood` lists what lies in `trash/`; next to a session stands `ID.bot`, which says whose it was.

`core/jobs.blood` has what bots do by themselves. `slot_of` names the last time a job was due, and `last` the one it ran for, so a missed job runs once and a day whose clock changes runs none twice. A job with the days "other" keeps a cron line in `every`, which the person reads in words and never has to write. Its turn carries `Turn.job`, and `job_began` and `job_ended` keep what came out of it.

`core/cheaper.blood` lets a job do without a model. A bot names what to look at in a `Lookout`, which has fixed kinds and is never a script, and nothing changes before the person takes it (`settle_cheaper`). `run_claimed` calls `look_first` before a run: nothing new ends the run without a session, news or trouble go to the bot with the text of the job. What the bot last heard of lies in `watches/`. Another text of the job drops the offer. A job also hears its own last answer (`last_told`), so that it need not search for it.

`core/firsts.blood` has the first useful things of the start page: what each one needs, the look at that place in plain lines (`first_look`), the message that begins it and the weekly job. Nothing is sent before the person presses the button, and a new one is an entry in `firsts` with its message.

`core/copies.blood` puts everything into one file and brings it back. `may_come` lists the paths that a copy may have: add new files of a bot there and to `OWN_FILES` or `SHARED_FILES`, or they are lost with the computer. Whatever starts something or allows something comes back switched off, and nothing that came in may overwrite newer work without saying so in its row. If an older Bloody would misread what a new one writes, raise `FORMAT`, and `mind_format` makes a copy before the first start.
`core/movein.blood` reads the files of other assistants and never writes there. Test it with folders of your own through `CLAUDE_CONFIG_DIR`, `CODEX_HOME` and `HERMES_HOME`, not with the ones of a person.

`core/pause.blood` stops all bots with a file, `paused.json`, so that every process obeys the same pause. `send` and `start_jobs` refuse while it is there. A turn that it ended has the state "cut" with an error of its own, and nothing goes on by itself afterwards.

`core/proof.blood` makes the lines below an answer when a turn closes, from the recorded steps and from looking at the files. The tool `check_work` only names what to look at. Every sentence of a checked line is written there, and the words of a bot only ever stand under “Not checked”. `check_again` adds a note to the session, and the last one counts.

`core/limits.blood` stops a turn that costs too much or gets nowhere. The meter is on the board, one per turn, and the helpers of a turn count on the same one. `Watch` in `core/turn.blood` looks at it before each step and asks a normal question of the kind "limit" or "stuck", so every front end can answer. A job's own limits come before those of its bot, and a bot's before the general ones.

`core/bots.blood` has the bots. A `Home` opened with `of(bot)` points at the files of that bot.

## Models and keys

- `core/services.blood` has a description for each provider, in the form that a file could have. It says what is there and never what it may do. No other code asks for a provider by its name: ask its description through `config.service(choice)`. What a description cannot say goes through a reader in the core that it names, such as the one for the usage of OpenCode Go, and every description could name it.
- What a person adds is in `own_services` of the config: a server of their own or a second account. Its ID stays the same for as long as it is there, and its address is a part of the name of its key, so another address never gets the key. A `Choice` with "compatible" and an address is how older versions wrote down their one server, and it goes on working.
- `near_of` is the only place that says whether a model runs on this computer, from the host that `http.parse_url` finds. The check for keys is off for such a model, so never decide it from the beginning of a text, and never let a description say it. Without https an address has to be there or in the home network, and a person has to have typed it.
- `Road` and `Lane` send a request to the address of the service, since the library has fixed ones for three of its four ways to speak. They refuse a request that was meant for another address.
- Bloody asks a service by itself only if `asks_itself` says so. A key that lies in the environment is no reason to call anybody.
- `core/providers.blood` keeps the keys. `core/catalog.blood` reads the models and the usage and checks the key.
- A saved key comes before the environment variable.
- `core/vault.blood` gives the keys to the Credential Manager of Windows, and `keys.json` then only says so. A key leaves the file only after it was read back. The names there have the folder of the home in them. Every program that you start for a test needs `BLOODY_KEYS=file`, or it leaves entries behind. Take away every `*_API_KEY` too, since the keys in your environment are real. Only `main` can provide `Vault.Windows`, tests use `Vault.File`.
- Never send a key to a front end. `KeyState` holds its last four characters at most.
- `work` reads the settings and the key for each turn, so a change needs no restart.
- OpenCode Go refuses a request without `x-opencode-session`. Its description has it. `free_header` keeps a description from setting the header of the key, the host or the connection.
- `stream_retries` in `core/turn.blood` is set because genai-blood keeps a model's thoughts only then. DeepSeek and others refuse a conversation whose thoughts are missing.

## Plans that run through a maker's program

- A provider with `runs` in its description has no address to call. `core/programs.blood` knows the programs: where they are, how somebody is signed in, and what the page says about it. `Service.engine()` says what runs a turn, `Config.pay` how it is paid.
- `core/speech.blood` is what all of them have in common, `core/claude.blood` and `core/codex.blood` are the lines that each one speaks, and `core/talks.blood` keeps their processes. A program gets our tools and nothing else, and each call goes through `genai.Tools.execute` like that of any other model.
- The session is the truth. A process that knows it already is a shortcut, for as long as `Asking.mark` and `said_mark` still fit. After a rewind, an edit, another model or a restart a new one begins and hears the history as words.
- Nothing is sent before the program has said how it pays and which tools it has. If either is wrong or missing, stop and say so. Never read, copy or change what a program knows about a sign-in, and never fall back to another way of paying.
- A result is kept before the program hears it, and a call ID that is done already gives the same result again. What was running when Bloody ended may or may not be done, and the history says that.
- `core/payers.blood` decides whose plan pays. A program of a maker hears nothing without a `Pass`, and `pass_for` gives one only to a person who wrote or pressed something, to a job that the person allowed for that plan, or to what `entrance` lets in. Every new way to begin a turn names its `Cause`; the default pays for nothing.
- `Halt` in `core/back.blood` says why a turn stopped, for what a person can do something about: a limit, a sign-in, or a program that would pay in another way. A session goes on by itself only after a tap, with the same model, and only if nothing is unclear about the last step.
- Codex takes one turn at a time for each login. A turn that waits for a helper gives its place away.
- A maker with `itself` stays whole: Antigravity keeps its loop, its tools and its settings, and is a bot of its own (`core/agents.blood`). It speaks the Agent Client Protocol (`core/acp.blood`, for any such program), and what only Antigravity says is in `core/antigravity.blood`. It works in one folder that a person chose, never where Bloody keeps its things, and never by itself. No other bot gets its models. The tools that Bloody lends it (`core/bridge.blood`) are carried by a second Bloody that it starts as its MCP server. They run in the turn, through `DeskTools.execute` like every other call, and nothing runs once the turn is over.
- Nothing about the files of such a program is believed. `core/ledger.blood` remembers the folder before a turn, and a change can be taken back only if its old text is what was there and its new text is what lies there now. Everything else is shown as `locked`.
- Never try this with your own plan. `node tools/fake-maker.mjs install FOLDER` writes stand-ins, FOLDER goes first on the `PATH`, and its first lines say how to make them fail. `window.ps1` and `smoke.mjs` do that by themselves.

## The window

- `state.blood` holds the state and the messages, `actions.blood` answers them, and the other files only draw. Slow things go through `chores.blood`.
- `items.blood` says what the menus and the search offer. The keyboard and the pointer use the same list.
- `frame.blood` holds the Windows calls. Bloody draws its own title bar, and what takes clicks at the top has to be told to `keep_clear`. Other systems keep their bar.
- With `Config.tray`, `WM_CLOSE` hides the window and Bloody goes on next to the clock. A second start finds the first by `sign_window` and shows it with `wake_other`.
- `quick.blood` is the bar over other programs, a second window with its own scene. The loop in `main.blood` makes it hidden, puts it on the right screen, shows it and only then gives it the keyboard. It says how high it is with `quick_high`, since a window cannot grow with what is in it.
- `bloody-desktop` has no terminal, so printed text is lost. Show a start-up error with `report`.
- `porch.blood` runs the gateway inside the window while Web access is on. After a change in the window call `touch`, so that browsers hear of it.

## The browser

- `app.js` holds the state and talks to the gateway, `talk.js`, `firsts.js`, `inbox.js`, `shown.js`, `menus.js`, `servers.js` and `pages.js` draw, and `kit.js` has the small parts. There is no build step.
- The page asks for `/api/pulse` all the time. `touches` says that something changed, `began` that Bloody was started again.
- Under 720 wide it is a phone: menus come from below, Enter makes a new line, and `hold` gives the back button something to close.
- Under 960 the sidebar of the browser lies over the page and closes again (`docked`). Every page needs a button that shows it. Rules in `@container` stand after the rules they change, because both count the same.

## Look

- Red is for the drips, for a bot that works or waits, and for the button that says yes. Everything else is grey.
- The start page shows 28 days as drips, with the bot at the end of today's. A bot is one flat shape with two eyes: the shape says who, the colour says busy or not, the eyes say what.
- The colours are in `desktop/theme.blood` and at the top of `web/style.css`, with the same values. Do not add others, and no gradients.
- `tools/fonts.py` makes the typefaces, the icons and the bots of the window. A new icon goes there and into `web/kit.js`.
- Words on screen are short and plain, without a full stop at the end of a label. Whatever can be undone gets an Undo instead of a question.

## Checks

```sh
blood test core/turn_tests.blood     # while you work
blood check core cli gateway desktop
blood lint
blood test core/*_tests.blood cli/*_tests.blood gateway/*_tests.blood
node tools/smoke.mjs dist/bloody-gateway.exe
```

`tools/fake-model.mjs` stands in for a model, and its first lines say what it understands. Try a change where a person would see it:

- `pwsh tools/window.ps1` uses the window without a mouse, off the screen, and takes pictures of it.
- `node tools/fake-server.mjs` is a small MCP server to connect. Its first lines say what makes it change, fail or stop.
- `node tools/fake-mail.mjs PORT FOLDER` is a mail server with three mails, for anna@example.com with the password "open sesame" and the server 127.0.0.1:PORT. Never try mail out with a real account.
- `node tools/browser.mjs` does the same for the browser, wide or as a phone.
- `node tools/seed.mjs FOLDER` fills a folder with bots and sessions. Never try things out in `~/.bloody`.

## Traps

- The front ends run their workers inside `std.sys.Env.Snapshot`, because a worker cannot use an environment that may change.
- A `genai.Model` cannot cross threads. Pass the settings and the key, and build the model in the worker.
- The package `ui.desktop` does not link on Windows with Blood 0.0.23. `browse` in `desktop/frame.blood` opens a web page instead.
- The toolkit's text field has one line only. `desktop/area.blood` is the one for several, and `desktop/flow.blood` draws text with bold words and links.
- `std.path.parent` only knows `/`. Replace the backslashes in a Windows path first.
- An icon has no name for a screen reader. Put it over a `button_box` whose label has font size 0, as `control` in `desktop/sidebar.blood` does.
- A package from outside is pinned to a commit and gets only the `caps` that it needs. Read its code first, and add its licence to `docs/licences.txt`.
- Copy what you need from the state before you change it. A view into it must not be alive then.
- Run one `blood` command at a time. Parallel builds of changed source stop each other, and a program that runs cannot be built over.
- `std.sys.Env.arg(0)` is the first argument, not the program.
- Windows commands run in Windows PowerShell 5.1. `shell` in `core/tools.blood` sets UTF-8 for output and for `>`.
- The lint reports many findings in `http`, `tls` and `ui`. Only those in this repository's own folders are ours. Do not keep notes about library problems here.
