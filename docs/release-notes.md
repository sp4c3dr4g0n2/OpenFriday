**Set up phone calls while you are away from the PC.**

- **`/telefono` in the bot** guides you through connecting Linphone, and opens the form inside Telegram. It tells you at once whether the name and password are right.
- **`/apri` turns the Mini App on** if it is off, after asking you. `/spegni_app` turns it off.
- **No limit on calls, if you want.** Settings → Calls has "No limit" next to the daily number, and quiet hours can be removed with one button or by asking.

New in 3.25:

- **Real calls, without Tailscale.** Connect a VoIP app such as Linphone (free): Friday rings your phone on any network, even with the screen locked, and you can call it back. Settings → Calls walks you through it. It can call only your address and answers only that one.
- **It can call on its own**, at most three times a day and never in quiet hours: when a goal is stuck until you decide, when something is wrong with the PC, when a reminder goes off while you are away, when a long job is done. You choose the reasons. Say "don't call me for this" and it stops.
- **OpenFriday inside Telegram.** A light version opens in the chat with your bot, from any network: chat, photos, approvals, PC remote control, agenda, lists and voice. Off by default. Only the IDs you authorised get in, and settings and keys cannot be reached from there. It uses a temporary Cloudflare address: Cloudflare can technically read that traffic.
- **New bot commands**: `/apri` (open), `/stato` (status), `/schermate` (screenshots).
- **Pause works with Firefox installed as a snap**, which used to refuse the command. It now pauses every player that is playing.

Install it over the previous version: chats, memory and settings stay.

- **Windows 10 and 11**: `OpenFriday-Setup-….exe`. It is not signed, so SmartScreen may warn you: choose *More info*, then *Run anyway*. The Windows version passes its tests on a Windows machine, but it has had little real use.
- **Linux**: `openfriday_…_amd64.deb`, built for KDE Plasma on Wayland.

You need Ollama, a Gemini key or an NVIDIA key. A new installation starts in English; Italian is in Settings → Appearance.

Before you start, read [Autonomy and privacy](https://github.com/sp4c3dr4g0n2/OpenFriday#before-you-start-autonomy-and-privacy): by default the agent has full autonomy, and devices on your home network do not need a password.

Inspired by [OpenJarvis](https://github.com/open-jarvis/OpenJarvis) and [OpenUltron](https://github.com/codeWithNitish01/OpenUltron), and rewritten from scratch.
