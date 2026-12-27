# OpenFriday

A personal AI assistant that lives on your desktop. You talk to one agent; behind it, several models can work together. **Friday** is the main one. **Jarvis** and **Ultron** are alternatives, each with its own character, method, memory, voice and colours.

It runs with local models through Ollama, with Gemini (including Gemini Live for voice and text), with NVIDIA's hosted models, or with any OpenAI-compatible API. It works on Linux and Windows, in English and Italian.

[Download](https://github.com/sp4c3dr4g0n2/OpenFriday/releases/latest) · [Leggi in italiano](README.it.md) · [Credits](NOTICE.md)

![OpenFriday's main window: the agent's core in the centre, the chat on the right](docs/friday.jpg)

## Credits

OpenFriday was inspired by two open source projects, both under the Apache 2.0 licence:

- **[OpenJarvis](https://github.com/open-jarvis/OpenJarvis)**, "Personal AI, On Personal Devices";
- **[OpenUltron](https://github.com/codeWithNitish01/OpenUltron)**, a voice assistant for Windows and Android built on OpenJarvis.

The ideas come from there, and so do the names of two of the agents. The code does not: OpenFriday was rewritten from scratch. It is an independent project, not affiliated with either of them. Third-party models are listed in [NOTICE.md](NOTICE.md).

## Install

Get the file for your system from the [latest release](https://github.com/sp4c3dr4g0n2/OpenFriday/releases/latest).

**Windows 10 and 11 (64-bit).** Run `OpenFriday-Setup-….exe`. It installs for your user only and does not ask for administrator rights. The file is not signed, so SmartScreen may warn you: choose *More info*, then *Run anyway*. If you want to check the download first, compare it with `SHA256SUMS.txt`. At the first start Windows Firewall may ask whether to let OpenFriday use the network: it is for opening it from your phone at home, and you can refuse.

**Linux (Debian, Ubuntu, 64-bit).** Install `openfriday_…_amd64.deb`. Window, mouse and shortcut control is built for KDE Plasma on Wayland; the rest works on other desktops too.

**From 3.22.** Up to that version the name was misspelled "OpenFryday". Install the new one over it: the old copy is removed, and chats, memory and settings move over the first time it starts. On Linux, close the old one first.

You need at least one of these:

| Model source | What to do |
|---|---|
| [Ollama](https://ollama.com) | Install it and pull a model. Nothing leaves your PC |
| Gemini | Create a free key in Google AI Studio and paste it in Settings → Models. Needed for voice |
| NVIDIA | Create a key on build.nvidia.com and paste it in Settings → Models |

Some features use other programs, if they are there:

| For | Windows | Linux |
|---|---|---|
| Reading PDFs | Git for Windows, or poppler | `poppler-utils` |
| Audio and video files | `winget install Gyan.FFmpeg` | `ffmpeg` |
| Previews of Word, Excel and PowerPoint files | LibreOffice | LibreOffice |

**Language.** A new installation starts in English. Change it in Settings → Appearance.

## What it does

- **It keeps the thread.** In a new chat, "carry on" or "did you finish it?" continue what you were saying, by voice and from the deck too. "The thing we talked about" is searched in past chats.
- **Dashboards.** "Make me a dashboard with the total of expenses.csv": numbers, charts, files, programs and goals, read from the real data each time and marked when something is missing or looks made up. Each has a button on the deck.
- **Chat and voice.** Write, talk, or call it like a phone call. It answers to a wake word, and you can train your own in about a minute, on your PC.
- **Neural map.** Every agent has its own: a flat map with the agent in the middle and four base modules around it (reasoning, research, code, memory), plus the ones you make. A director splits every request worth splitting among several modules before the answer is written. You see each part working, and you can stop it, redo it or hand it to another model.
- **It learns from you.** Say "too long" or "nothing arrived", and it draws a short rule and follows it in later chats. You can read, edit and delete every rule.
- **It checks before answering.** Programs are run, not just written. Answers with figures taken from files are redone by the critic role and compared.
- **Your PC.** It opens programs, arranges windows across monitors, uses mouse and keyboard, reads what is on the screen, runs commands, and creates and edits files. Every changed file keeps its previous version.
- **Web.** It searches, reads pages with their sources, and uses websites like a person would, in a browser of its own.
- **Documents.** It reads PDF, Word, Excel, PowerPoint and code, and it produces Word, PDF, Excel and PowerPoint files that are ready to hand over.
- **Library.** Choose some folders and ask questions about them. Answers cite the file and the passage.
- **Agenda, goals and automations.** Reminders, scheduled tasks, long jobs carried on in stages, and rules such as "when a file arrives, do this".
- **Protocols.** A named sequence of actions: say "cinema protocol" and it runs, without going through a model.
- **Memory.** It remembers what matters and tidies itself up at night. Every memory can be read, edited and deleted.
- **Skills and connectors.** Built-in skills, skills learned from finished jobs, skills from official collections, and MCP servers.
- **Google.** Gmail, Calendar, Drive, Docs, Sheets, Slides, Forms, Tasks, Contacts and YouTube, with one or more accounts. The key is yours: you create it for free and nothing passes through our servers. Settings → Google has the three steps.
- **Craft apps.** If the [ArtCraft](https://getartcraft.com/apps) Craft apps are installed, Friday works with them without opening windows: images, vector drawing, video, audio, 3D, CAD, spreadsheets, PDF and more. It finds the ones you have by itself.
- **Deck.** A full-screen dashboard on every monitor: the PC, the bridge, the day.
- **Companion.** The core in miniature, always on top. One click opens a small chat, and it can look at what you are looking at.
- **Phone, Telegram, Discord.** The same assistant from the browser on your phone, installable as an app, or from a bot. A light version opens inside the Telegram chat, from any network: chat, PC remote control, agenda and voice.
- **Real phone calls, for free.** With a VoIP app such as Linphone, Friday rings your phone on any network, even with the screen locked, and you can call it back. You are the one who hangs up: silence never ends the call, and long texts are read to the end unless you speak. It can also call on its own when it needs a decision, when something is wrong with the PC or when a long job is done: at most three times a day unless you remove the limit, never in quiet hours, and you choose the reasons.

![The neural map: Friday in the middle, the modules around it, and the threads that connect them](docs/neural-map.jpg)

Every element of the scene means something. The rings show context, video memory and Gemini tokens. The 24 sectors are the hours of the day, and the regions of the brain are the roles, with the model working in each.

![The deck's bridge view](docs/deck.jpg)

## Explore, the map and the modules

**Explore.** When you haven't used Friday for ten minutes, it tries new things on its own: new connections between the parts of the brain, new modules, better instructions, skills, other models, its own code. It also does everyday jobs: checks its tools, tidies its memories, prepares tomorrow, goes back over an answer. Every trial is measured: what works better stays, the rest is thrown away.

- **If you are at the PC it works light**: no mouse, no windows, no video card. Heavy jobs wait until you leave. As soon as you write, it stops.
- **Everything is in the Entropy tab**: what it is trying now, what it kept and why, the ideas in the queue, the rules. Change it with the buttons, or ask Friday: "explore more", "tonight try to improve research", "leave the code alone". Every trial it kept can be undone.
- **A random module, now and then**: a loose module appears, with a model picked at random from the ones you have. Friday is told about it, tries it and chooses whether to connect it or destroy it. You can decide first.
- **How far it goes**: out of the box, its effects stay inside the program and its working folder. With "Effects outside" it can also create files and use the programs on your PC. In no case does it write to other people, buy anything, delete your files for good, or touch permissions, keys and data.
- **Expand**: after 45 seconds without a question it gets a light push. A new module introduces itself to another one picked at random, two nearby parts join up, one that is no use goes away. Pushes come further and further apart, and stop as soon as you write.
- **Entropy inside entropy**: the rules it experiments with change too, in small steps. If the new ones do worse than the old ones, it goes back. A rule you touch stays put until you release it. You, or Friday, adjust everything in Entropy → Advanced, where you can also invent new kinds of trial.
- **What it uses**: only a part of Gemini's free limit, which you choose, so there is always room for you.

**The map.** The brain is a map: one dot for each module, one thread for each connection. Every agent has its own, and what Jarvis adds or learns does not touch Friday. It starts from four modules; tools, skills and new modules appear once they are used or connected. Critic and Vision work behind the scenes, and are ready in "New module" if you want them on the map. A part can use a tool only if there is a thread between them. Drag from one dot to another to connect them; press a thread to cut it or lock it. You can change the map, Friday can when you ask, and so can Explore when it tries something. A thread you removed does not come back on its own, and every change can be undone from a list that says who made it and why. **Go back to base**, in the Entropy tab, returns one agent or all of them to the four modules; the previous network is set aside and can be restored.

**Modules** are parts of the brain made for one job, with their own task, model and tools. Create one from the map, from Ctrl+K or in chat: "create a module that checks the accounts". Then call it by name, or let Friday use it when the job is its kind.

**Stop everything**: "stop everything" in chat, by voice or on Telegram (`/ferma_tutto`), or `Ctrl+Alt+Esc` twice. Explore, heartbeat, goals, automations and calls all stop, and nothing starts on its own until you say "resume". It still answers you.

## Linux and Windows

OpenFriday was born on Linux and is used there every day. The Windows version is new: it is tested automatically on a Windows machine at every change, but it has seen far less real use. If something is wrong, please [open an issue](https://github.com/sp4c3dr4g0n2/OpenFriday/issues).

| | Linux (KDE Plasma) | Windows 10 and 11 |
|---|---|---|
| Chat, voice, neural map, memory, documents, web, phone, bots | Yes | Yes |
| Windows, monitors, mouse, keyboard, global shortcuts | Yes | Yes, except in programs running as administrator |
| Buttons and fields read from programs | AT-SPI | UI Automation |
| Agent's commands | bash | PowerShell |
| Media control | Play, pause, skip, and the title | Play, pause and skip, without the title |
| Rewriting its own code | Yes, in a sandbox | No: the sandbox does not exist there |
| KRunner | Yes | No |

## Before you start: autonomy and privacy

Read this part. The defaults favour convenience.

- **Full autonomy is on by default.** The agent writes files, runs commands and uses the desktop without asking. It still asks before permanent deletions, disk operations, administrator commands, anything involving credentials or programs that start at login, and most requests that arrive from Telegram or Discord. You can choose a stricter level in Settings → Autonomy.
- **Your home network is trusted by default.** From another device on the same local network, OpenFriday opens without a password, and whoever opens it can command your PC. Addresses outside private networks are refused. If you share your network with others, set a password or turn it off in Settings → Remote access.
- **A web page can contain hidden instructions** aimed at the agent. With full autonomy that is a real risk.
- **Your data stays on your PC**: `~/.local/share/openfriday` on Linux, `%APPDATA%\OpenFriday\dati` on Windows. What you write goes to the services you choose as models. To keep everything local, assign an Ollama model to the agent and to every role in the neural map.
- **The Telegram Mini App is off by default.** When you turn it on, OpenFriday downloads `cloudflared` and opens a temporary Cloudflare address for that page only. Only the Telegram IDs you authorised get in, checked with Telegram's signature. Cloudflare runs the connection and can technically read the traffic. Settings, keys and room recordings cannot be reached from there, except for connecting the VoIP phone. An authorised person can also turn the page on and off from the bot (`/apri`, `/spegni_app`).
- **With Google connected, the text of your mail and files reaches the model you are using**: Gemini, NVIDIA or a local one. The keys stay on your PC, in the settings file. Emails, invitations and sharing go out by themselves only if you just asked for them, to someone you know, and nothing written by others was read first; otherwise you see them before they leave. You can make this stricter or looser in Settings → Google. Emails and files are moved to the bin, never deleted for good. Home devices that came in without a password cannot use Google unless you allow it.
- **VoIP calls** go through the SIP service you choose. Friday can call only your address and answers only that one. Audio is encrypted when the app allows it; you can require it.
- **There is no telemetry.**

## Build from source

You need Node.js 24.

```bash
git clone https://github.com/sp4c3dr4g0n2/OpenFriday.git
cd OpenFriday
npm install
npm start
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests. Many of them need Linux |
| `npm run deb` | Builds the Debian package in `release/` |
| `npm run exe` | On Windows, builds the installer in `release/` |
| `npm run ui && npm run server` | Runs only the engine, without the desktop window |

How the code is laid out:

| Folder | Contents |
|---|---|
| `server/` | The engine: agents, models, tools, memory, automations |
| `server/windows/` | The Windows side: a small native helper in C# and the code that talks to it |
| `ui/` | The interface, in plain JavaScript and Three.js |
| `desktop/` | The Electron window and the tray icon |
| `lingue/` | Translations. The Italian text in the code is the key |
| `test/` | The tests |

Names and comments in the code are in Italian. Issues and pull requests are welcome in English or Italian.

## Known limits

- The free web search handles about eight searches in a row, then slows down. With your own SearXNG server this limit disappears.
- Double-checking the data reduces mistakes but does not rule them out. Before an important decision, open the sources.
- Google Photos, Keep, Chat and Maps are not included: Google does not open them to a personal account in the same way.
- The Google integration passes its tests against a simulated Google and has had little use with real accounts.
- The Mini App uses a free Cloudflare service with no uptime guarantee. If it drops, the program opens it again and updates the button.
- Dictation and transcription need a Parakeet speech model on the PC. Settings → Dictation tells you whether one was found.

## Licence

[MIT](LICENSE). Third-party material keeps its own licence: see [NOTICE.md](NOTICE.md).
