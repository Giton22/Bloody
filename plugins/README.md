# Plugins for Bloody

A plugin is a folder of text files that describes something new for Bloody. It brings descriptions and never rights: Bloody decides what each thing may do, and whoever adds it sees one page first that Bloody makes from the files.

The four folders here are our own, and good to copy from:

| Folder | What it shows |
|---|---|
| `wikipedia` | A search without a key, for one place only |
| `writing` | Quick actions, which are requests with blanks such as `[text]` |
| `groq` | A service for models |
| `harbour` | Two looks |

## Writing one

`plugin.json` is in the open [Agent Plugins](https://agent-plugins.org) format. What only Bloody has stands in `io.github.giton22.bloody/`: `searches/`, `providers/`, `actions/`, `looks/` and `bots/`, one JSON file for each thing, and `plugin.json` names them. Skills are in `skills/NAME/SKILL.md`, and programs with tools in `mcp.json`.

The quickest way is to ask a bot: “Make me a plugin that searches our wiki”. It knows the format, and you can share a copy of what it made.

See at home what others would see. This adds nothing and starts nothing:

```sh
bloody plugin check ./my-plugin
```

## Getting onto the list

Settings, Plugins shows a list, which is `web/plugins.json` in this repository. Anybody can add an address by hand, so nobody needs the list. It is for plugins that somebody of us read.

1. Put your plugin into a public repository on GitHub, with plain line ends.
2. Open a pull request here that adds the line which `bloody plugin check` prints to `web/plugins.json`, with your address, the whole commit, and today as `as_of`.
3. Somebody of us reads every file of that commit. A plugin that starts something or sends words somewhere without saying so, or that tells a bot to do what the person did not ask for, does not get in.

The hash belongs to exactly these files. A newer version gets onto the list the same way. Being on the list says that we read this version, not that we answer for it.
