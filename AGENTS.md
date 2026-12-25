# Working on Bloody

`core` holds all behaviour. `cli`, `gateway` and `desktop` only show it and collect input. Put new behaviour in `core` with a test.

## How a turn runs

1. A front end makes a `Turn`. The CLI calls `run_streaming`. The gateway and the desktop put it on a channel, and `work` runs it through `run_on_board`.
2. `run_with` builds the messages from the session file, the memory notes and the list of skills, then calls `genai.stream_agent`.
3. `DeskTools` runs the tools. `Front.approve` is asked inside `run_tool`, so no front end can skip it.
4. `Board` holds the live state that the gateway and the desktop read: progress, the open question and errors.

Files under `BLOODY_HOME`: `config.json`, `sessions/*.jsonl`, `memory/*.md`, `skills/*/SKILL.md`, `gateway.token`.

## Checks

```sh
blood test core/turn_tests.blood     # while you work
blood check core cli gateway desktop
blood lint
blood test core/*_tests.blood cli/*_tests.blood gateway/*_tests.blood desktop/*_tests.blood
node tools/smoke.mjs dist/bloody-gateway.exe
```

Name the test files as above. A bare `blood test` also runs genai-blood's own suite.
`tools/fake-model.mjs` is a free stand-in for a model. Point `base_url` at it to try any front end.

## Traps

- genai-blood is a Git submodule and a workspace member, because it does not compile as a Git dependency yet. See [docs/genai-blood-issues.md](docs/genai-blood-issues.md), and add new library problems there.
- After an edit, run one `blood` command before you start several at once. Parallel builds of changed source stop each other.
- A `genai.Model` cannot cross threads. Pass the config and the key, and build the model in the worker.
- `std.sys.Env.arg(0)` is the first argument, not the program.
- Windows commands run in Windows PowerShell 5.1. `shell` in `core/tools.blood` sets UTF-8 for output and for `>`.
- `Cmds.animate` with `.Scroll` does not move a `v.scroll`. `follow` in `desktop/window.blood` moves it through the scene.
- The lint reports many findings in `http`, `tls` and `ui`. Only those in this repository's own folders are ours.
