Bots that work on your computer. Each one has its own instructions, memory, model and permissions, and asks before it changes something.

## New

- **Coding jobs.** Tell a bot what to change in a project. It works in a copy of its own, Bloody runs the checks, and you bring the work in or open a pull request.
- **An assistant on your home server.** One chat that never ends, on every device, with a morning brief, and coding jobs that run on your PC.
- **Gmail and Google Calendar.** Your assistant reads them and writes drafts. It never sends.
- **An app for Android**, as a trial. It has the chat with the assistant, its questions and its coding jobs.
- **Other programs in your chats.** A new chat with any bot can work with Codex, OpenCode, Pi or Antigravity, with their own tools. Claude Code is a bot of its own.
- **Steadier turns.** A bot goes on after a broken connection, asks you short questions with answers to tap, keeps a list of its steps, and can come back to a session by itself.
- **A terminal of your own** below a session, answers read out loud, and Undo for what a command changed.
- The Discord bot is gone, and plugins come only from your own bots.

## Install

| For | Take |
| --- | --- |
| Windows 11 | `Bloody-Setup.exe`, or `Bloody.zip` without an installer. It needs a processor with AVX2 |
| A Mac with an Apple chip, macOS 15 or newer | `Bloody.dmg` |
| An Android phone, Android 11 or newer | `Bloody.apk`. It needs a Bloody on a home server |
| A server with Docker | The image `ghcr.io/giton22/bloody`, see [the guide](https://github.com/Giton22/Bloody/blob/main/docs/homelab.md). The two files `bloody-server` are the same image for a server without internet |

You also need a model: a plan you already have at Claude or ChatGPT, a key from a provider, or a server of your own such as Ollama. [What works](https://github.com/Giton22/Bloody#bring-a-model)

## Good to know

- **The files for Windows and the Mac are not signed.** Windows may say that it protected your PC: "More info", then "Run anyway". A Mac refuses the first start: System Settings, Privacy & Security, "Open Anyway".
- **Take a trial of the Android app off your phone first**, if you built one yourself. The one here has another key.
- The window for the Mac was hardly tried by a person. Nobody has tried Bloody on Windows 10, or on a real server with arm64.
- Gmail, Google Calendar and signing in at other services were tested against stand-ins only, not yet with the real ones.
- The image for servers is ready a few minutes after this release.
