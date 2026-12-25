# Bloody

A personal AI agent that runs on your computer, written in [Blood](https://github.com/anomalyco/blood).
It is an alternative to Hermes Agent: it keeps sessions, remembers notes, learns skills and works with your files and shell.
Models come through [genai-blood](https://github.com/Giton22/genai-blood).

Bloody is an early version. It has been run on Windows 11 only.

| Part | Folder | Written in |
| --- | --- | --- |
| Agent, tools, memory, skills, sessions | `core/` | Blood |
| Terminal program | `cli/` | Blood |
| HTTP gateway | `gateway/` | Blood |
| Desktop window | `desktop/` | Blood |
| Web client, served by the gateway | `web/` | HTML, CSS, JavaScript |

## Build

You need Blood 0.0.22 and Clang 16 or newer. On Windows, see Blood's own notes on Visual C++ and the Windows SDK.

```sh
git clone --recurse-submodules <this repository>
cd Bloody
blood pkg fetch
blood build bloody.cli.main -o dist/bloody.exe
blood build bloody.gateway.main -o dist/bloody-gateway.exe
blood build bloody.desktop.main -o dist/bloody-desktop.exe
```

Leave out `.exe` on macOS and Linux. The model requests go through `curl`, which has to be on your `PATH`.

## Set up

`bloody init` writes `~/.bloody/config.json`. Set `provider` and `model` there:

| `provider` | API key read from |
| --- | --- |
| `openai`, `responses` | `OPENAI_API_KEY` |
| `anthropic` | `ANTHROPIC_API_KEY` |
| `gemini` | `GEMINI_API_KEY` |
| `compatible` | no key, unless `api_key_env` names a variable |

`compatible` talks to any OpenAI-compatible server at `base_url`, such as Ollama or OpenRouter.
Bloody never writes a key to disk. `api_key_env` holds the name of a variable, not the key.

Set `BLOODY_HOME` to keep everything in another folder than `~/.bloody`.

## Use

```sh
bloody                      # chat in the terminal
bloody ask "What is here?"  # one question
bloody sessions             # earlier sessions
bloody-desktop [folder]     # the window, working in that folder
bloody-gateway              # prints the address of the web client
```

The folder you start in is the workspace. File tools cannot leave it.

## Safety

- Bloody asks before it runs a command, writes a file or changes a skill. Set `approvals` to `auto` to turn that off.
- A command you allow has all of your own rights. The workspace limit applies to file tools, not to commands.
- The gateway listens on 127.0.0.1 only, and the API needs the token in the address it prints. Anyone with that address can use the agent.
- Blood's cryptography and TLS are unaudited. Do not put the gateway on a network.

## Not there yet

- Messaging apps, scheduled jobs, subagents and MCP servers.
- A mobile app. The web client fits a phone screen, but the gateway does not accept connections from other devices.
- When you stop a turn or it fails, the text and tool calls of that turn are not saved.
- Context compression. Older messages are left out once a session passes `history_chars`.

## Work on it

[AGENTS.md](AGENTS.md) describes the layout, the checks and the traps.
