# Bloody on a server at home

Your bots run on a computer that is always on, and you reach them from your phone and every browser of yours. Jobs go on while your own computer sleeps.

## What to know before

- The server is a Bloody of its own, with its own bots, memory, sessions, jobs and keys. It shares nothing with the Bloody on your PC, except for what you switch on under [Your assistant](#your-assistant).
- The bots read and write only in the folders that you name. They run no commands and start no programs, so MCP servers work only if they are on the web. A model comes over a key, from a server of your own such as Ollama, or with [your plan at Claude or ChatGPT](#claude-code-and-codex).
- What a bot reads goes to the provider of its model. Name only folders for which that is fine.
- Bloody never opens a port in your router, and you should not open one for it. Your devices come in through [Tailscale](https://tailscale.com), or through a proxy with https that you run already.
- It needs little: about 5 MB of memory when it rests, and 150 MB on the disk. Claude Code and Codex need more, if you add them: about 330 MB on the disk each, and 100 MB of memory for each session that is going on. Only if you build it yourself, that takes 10 to 30 minutes and 2 GB of memory.

There are two files to begin with:

| Your server | Take |
| --- | --- |
| It has Docker, and Tailscale or a proxy runs on it already | [`server/compose.yml`](../server/compose.yml) |
| TrueNAS, or Docker without Tailscale | [`server/compose.tailscale.yml`](../server/compose.tailscale.yml), which brings a Tailscale of its own |

Both take the finished image `ghcr.io/giton22/bloody`, which GitHub builds from this repository for each release. The processor can be an old one, x86-64 or arm64. The first release with an image is the one after 0.1.0. Where there is none, Docker Compose builds Bloody from its source by itself. To always do that, see [Your own build](#your-own-build).

## Tailscale, once

1. In the [admin console](https://login.tailscale.com/admin/dns), open DNS and switch on MagicDNS and HTTPS certificates.
2. Note the name of your tailnet there, such as `tail1234.ts.net`. Your server becomes `https://bloody.tail1234.ts.net`.
3. Install Tailscale on your phone and sign in with the same account.

Names of machines with https stand in a public list of certificates, so do not put anything private into one. Nobody gets in with the name alone.

## A server with Docker and Tailscale

1. Copy `server/compose.yml` into an empty folder and go through the lines that begin with "Change". `BLOODY_HOSTS` is the name of the server in your tailnet, such as `server.tail1234.ts.net`.
2. Make the folders and give them to the user from the file: `mkdir data work agents && sudo chown 1000:1000 data work agents`
3. Start it: `docker compose up -d`
4. Let Tailscale hand it out over https: `sudo tailscale serve --bg 7717`. This stays after a restart of the server.
5. Go on with [the first device](#the-first-device).

With a proxy such as Caddy instead of Tailscale, `BLOODY_HOSTS` is the name that your proxy uses, and the whole Caddy part is:

```
bloody.example.com {
    reverse_proxy 127.0.0.1:7717
}
```

The line for notifications in the Android app stays open and says something every two minutes. Caddy and Tailscale pass that on at once. Another proxy must not collect answers first, and has to leave a quiet connection open for at least three minutes.

Keep that name inside your home network or your VPN. If the proxy runs in a container, put both into one Docker network and send it to `bloody:7717`. Then the file needs no `ports` at all.

## TrueNAS

This is for the versions that run apps with Docker. The names of the buttons are those of 25.10.

1. **Datasets.** Under Datasets, Add Dataset, make `bloody` with the preset Apps, and in it `data`, `work`, `agents` and `tailscale`, also with that preset. The preset lets the group 568 change things, and 568 is the user of apps in the file. For a dataset that you have already and that the bots shall read, choose Edit at Permissions, Add Item, User `apps`, Read. The user also needs Traverse on the datasets above it.
2. **The file.** Copy `server/compose.tailscale.yml` and change what is before the colon in the volumes to your datasets, for example `/mnt/tank/bloody/data:/data`. Change `TZ` and `BLOODY_HOSTS` too. If you want a build of your own, or there is no release with an image yet, first do what stands under [Your own build](#your-own-build): TrueNAS ends the installation of an app after 20 minutes, which a small processor can need for the build alone.
3. **Install.** Under Apps, Discover Apps, the menu with the three dots, Install via YAML: the name `bloody`, then the file, then Save.
4. **Let it into your tailnet.** Open the logs of `bloody-tailscale` in the Workloads part of the app. There is an address after "To authenticate, visit". Open it and sign in. Then, in the admin console, open the menu of the new machine and choose Disable key expiry, or you do this again after some months.
5. Go on with [the first device](#the-first-device). The shell of the app is the button next to its logs.

More folders for the bots: one line for each under `volumes`, such as `/mnt/tank/papers:/papers:ro`, and its name in `BLOODY_FOLDERS`, such as `/work:/papers`. With `:ro` nobody can change anything there, whatever a bot tries.

The app from the TrueNAS catalog called Tailscale works too, but it has no switch for this. The one in the file belongs to Bloody alone and comes back by itself after an update.

## The first device

```sh
docker compose exec bloody bloody-gateway pair
```

In the shell of the container itself, as in TrueNAS, it is only `bloody-gateway pair`.

It shows a code for the camera of your phone, an address and a short code to type. It works once and for five minutes. On an iPhone or an Android phone, "Add to Home Screen" makes an app of the page. Every other device comes in from the page itself: Settings, Web access, Add a device.

Then connect a model under Settings, Models. For an Ollama on the same server, take the address of the server in your home network and not `localhost`, which is the inside of the container.

When a bot waits for you, Bloody can send a push to your phone: Settings, General, Reach my phone.

## Your phone answers for your PC

A bot on your PC may need a yes, and you may be on the sofa. Connect the PC with the server, and the question comes to your phone.

1. On the server, open Settings, Web access, and choose Add a device. Copy the link.
2. In Bloody on the PC, open Settings, Home server, and paste it.
3. Choose there which phones may answer for this computer. Until then the server hears nothing of what is asked on it.

The question then stands under "Waiting on you" on the phone, with the whole command or change, the folder and the name of the PC. So does what a bot wrote for GitHub, word for word, and somebody there whom it does not listen to by itself. A yes counts once. "Always allow" is only on the PC, and so are questions that are too long for a phone or need a hand in the browser. If you answer on the PC first, the question goes away on the phone, and the PC lists every answer that came from a phone. While the PC sleeps or Bloody is closed there, the phone says so.

The PC calls the server over https, so no port is open on it. It has a key of its own that opens nothing else on the server, and the PC itself checks each answer: that it is for exactly the question that it asks right now, and from a phone that you chose. It cannot check whether the server tells the truth about the phone, so whoever controls your server could then also allow things on your PC.

## Your assistant

The first bot on the server is your assistant. It has one chat that never ends, and you find it at the top of the page, on every device. Another bot can take over: open the page of that bot and switch on "Your assistant".

1. Connect the PC [as above](#your-phone-answers-for-your-pc). "Chat" then also stands at the top of the window on the PC.
2. If it should know you, open Settings, Home server on the PC and switch on "Knows your shared memory". It gets the notes about you and your work, nothing else.
3. If it should work in a project, open Settings, Projects on the PC, choose Change and switch on "Open for your home server".

Then write "In pump, make the tests faster". The PC makes a worktree and does the work there, with the model of the project. The report, the checks and the whole change come back into the chat. "Bring it in" puts the change into your checkout. It works from the PC, and from a phone that may answer for the PC. A main branch and a pull request wait for you.

- What you ask for starts at once, with a Stop button. If the bot read a web page in that turn or it was its own idea, it asks first.
- If the PC is off, the job waits and the chat says so. After a day it asks whether you still want it.
- What it does in the worktree runs without questions, also the commands of the project, with all of your rights on the PC. A worktree is no wall. Whoever controls your server could run commands on your PC through an open project, so open only what you need.
- Files go into this chat from the browser and the phone, not yet from the window.

If the chat uses your plan at Claude, it draws on the same limits as your PC.

### Morning brief

Open the page of the assistant and switch on "Morning brief". It comes into the chat at the time that you choose, once nobody is talking there. It says what needs you, what happened while you were away, and, if you leave the two switches on, your dates and the mail that counts. While it writes, the bot has no tool but the ones that read there. "Send one now" shows you what it looks like.

### Mail and calendar

Under Settings, Connections, press Connect next to Gmail or Google Calendar, from a browser that is at `https://YOUR-SERVER.YOUR-TAILNET.ts.net`. Google lets in only programs that somebody announced there, so you do this once:

1. Open Google's page with the button. It asks for a project and switches on what is needed. Take the type “Web application”, and leave “Use this client for an AI-powered agent” on.
2. Under “Authorized redirect URIs” add the address that Bloody shows. It is the one of your server with `/connect/back` behind it.
3. Download the JSON file, copy everything in it, paste it into Bloody and sign in.

Bloody asks for reading and for drafts, and it throws a sign-in away that could do more. The calendar takes the same client. Only the bot of the chat gets them until you say otherwise, and a coding job never does. In the window on your PC take the type “Desktop app” instead, which needs no address.

## A bot asks one on your other machine

The papers are on your PC, and you talk with a bot on the server. It can ask a bot on the PC for you, and the answer comes back into the same session. The same works from the PC to the server.

1. Connect the PC as above. On the PC, open Settings, Home server, and switch on each bot that may be asked. For the other direction, open Settings, Web access on the server.
2. If a bot may read a folder for that without a question, open its page, then the menu of the folder under Places, and choose "Open for errands".
3. Tell the bot what you want, such as "Ask Patch on my PC when the lease ends".

What a bot can do in such an errand is less than what it can do for you:

- It starts without your notes and old chats. It cannot remember anything, make jobs or skills, search the web or ask further bots.
- It reads freely only in folders that are open for errands. Everything else asks you each time, also if the bot acts by itself otherwise, or after an earlier "Always allow". What you never allow stays forbidden. On a server it runs no commands at all.
- You see each answer before it goes back, and you can write your own instead. With "Answers by itself" that falls away for a bot that read only in open folders. An answer that is long, or one where Bloody took out something like a key, always waits for you.
- Only text goes back, without the steps and without where your folders are.
- At most 5 errands wait, and no more than 10 an hour and 40 a day are done. "Pause all bots" stops them too.

If the PC sleeps, the errand waits for up to a day, and the session says so. If Bloody closes in the middle of one, the other side hears that nobody knows how much was done, and nothing is done twice. A bot on the PC asks you before it sends an errand to the server, unless it acts by itself.

What an errand reads goes to the model of the bot that does it, and the answer goes to the model of the bot that asked. The settings name the first one. Bots that run whole programs, such as Claude Code or Antigravity as a chat of its own, cannot be asked.

## Claude Code and Codex

If you have a plan at Claude or ChatGPT, the bots on your server can use it. That goes through the program of its maker, Claude Code or Codex, and these run in a container of their own, `bloody-agents`. It has none of your folders, keys and sessions. It has only the program, its sign-in, and a small part of Bloody that starts it. The program gets the tools of the bot and no others, and if it does not confirm that, Bloody stops it.

1. Under Settings, Models, "Use a plan you already have", choose Add. The container gets the program from its maker, checks its sum and tries whether it runs. Bloody never brings it along, and a newer one comes only when you press "Look for a newer one".
2. Sign in:
   - **Codex:** press Sign in. You see a page and a short code for any device. If ChatGPT says that codes are off, allow them in its settings under Security first.
   - **Claude Code:** open the shell of `bloody-agents` and type `bloody-gateway sign-in claude`. With Docker it is `docker compose exec agents bloody-gateway sign-in claude`. It shows an address. Sign in there and paste the code that you get back into that shell, never into Bloody.
3. Press "Use it", then pick one of its models for a bot.

Claude Code also works there without a plan, and then you pay for each use. Put `--console` behind the line above to sign in at the Anthropic Console, or give `bloody-agents` a key of your own as `ANTHROPIC_API_KEY` under `environment`. The button then says "Use it as it is set up", and nothing is paid that way before you press it. If there is a plan too, the row shows the plan and the key stays away from it.

What each plan costs beyond its limits and which work may use it is the same as on your PC, and a job on a plan asks you once. The folder `agents` holds the sign-ins, so treat it like a password. To sign out, delete `agents/claude` or `agents/codex` and end the session on the page of Claude or ChatGPT.

Without this container: take the part `agents` and the lines with `meet` out of the file.

## GitHub starts a bot

A bot on your server can review a pull request a minute or two after somebody opens it, also while your PC is off. The server asks GitHub about once a minute, so it needs no address on the internet and no open port.

1. In Settings, Connections, make your GitHub bot and choose its repositories.
2. Open the page of a bot, "Event triggers", and say what it waits for.

GitHub keeps for three days what happened. Bloody reads that after a restart, then compares the lists, and says so if something is lost.

**From an older version.** Bloody tells GitHub to forget the address that you made for events. Close it yourself: `sudo tailscale funnel --https=8443 off`, or the part with port 8443 in `compose.tailscale.yml`, or the name in your proxy. The line with port 7718 in your compose file can go as well.

## Later

**Update.** Nothing updates by itself. Read [what changed](https://github.com/Giton22/Bloody/releases), then get the newest release: `docker compose pull`, then `docker compose up -d`. On TrueNAS, run `sudo docker pull ghcr.io/giton22/bloody:latest` in System, Shell, then stop and start the app. If the new version keeps its files in another way, it first puts a copy of yours into `data/copies`.

**Stay with a version, or go back to one.** Write its number instead of `latest` in the file, such as `ghcr.io/giton22/bloody:1.2.3`, and start it again. An older version may not read what a newer one wrote, so take a snapshot of `data` before you update.

### Your own build

You can build the image from the source instead, for a version that is not released or if you want no finished one:

```sh
sudo docker build -t bloody:local -f server/Dockerfile "https://github.com/Giton22/Bloody.git#main"
```

What follows `#` is a tag, a branch or a commit. Then write `image: &bloody bloody:local` in the file and take out the part with `build`. The other container takes the same image by itself. In a Docker folder, `docker compose up -d` starts it. On TrueNAS, change the file under Edit of the app. If TrueNAS shows the name of the image twice there, change both.

**From your own build to the finished image** it is the same line the other way: `image: &bloody ghcr.io/giton22/bloody:latest`, or the whole file from this repository with your changes in it. Then update as above. Your bots, sessions, keys and devices are in the folders and not in the image, so they stay in both directions. The image must not be older than your build, so with a build of `main` wait for the next release.

### The rest

**Back up.** Everything but the sign-ins of Claude Code and Codex is in the `data` folder, also the keys, so treat the copy like a password. A snapshot of the dataset is enough. Settings, Backups makes a copy without keys.

**Take a device away.** Settings, Web access. A PC is on that list too. "Remove all devices" ends every device at once, and `bloody-gateway pair` lets you in again.

**Stop everything.** "Pause all bots" in the list of commands, or stop the container. A question that was open is there again after the start.

## If something does not work

| You see | Do this |
| --- | --- |
| `Bloody cannot write into /data` in the logs | The folder belongs to somebody else. Give it to the user in the file, here 568:568: `sudo chown -R 568:568 the-folder`, or add that user to the permissions of the dataset. |
| "Bloody does not know the name" | The name in the address is not in `BLOODY_HOSTS`. Write the whole name there, without `https://`, and start it again. |
| The browser does not find the name | Tailscale is off on this device, or it uses another account. |
| The browser finds the name but warns or does not connect | HTTPS certificates are off in the admin console, or the first certificate is still on its way. Wait a minute. |
| `bloody-tailscale` asks to sign in again | Its folder is not kept or belongs to nobody it can use. It has to be owned by root. |
| Nothing answers after `bloody-tailscale` alone was started again | Start both: `docker compose up -d --force-recreate`, or stop and start the app. |
| "The container of Claude Code and Codex does not answer" | Look into the logs of `bloody-agents`. Most often the folder `agents` belongs to somebody else. Give it to the user in the file, like `data`. |
| "does not run on this server" after adding one | Its maker builds it for newer processors than yours. A key works all the same. |
| Jobs run at the wrong hour | Set `TZ`, such as `Europe/Budapest`. The page of a bot says so when the clock of the server differs from yours. |

Tried so far, always with images built from the source: both files with Docker Compose on x86-64 in front of Podman, the containers as another user with a read-only disk, and the build for old and for arm64 processors in an emulator. GitHub starts each image with `compose.yml` before a release, also on an arm64 processor. Claude Code and Codex were downloaded, updated and started that way, and everything after a sign-in was tried with stand-ins for them. A real TrueNAS (25.10, x86-64) runs it with `compose.tailscale.yml`, and the way in through Tailscale works there, also after a stop and a start. Not tried yet: the finished image on a real server, a real arm64 board, and a real sign-in at Claude or ChatGPT on a server.
