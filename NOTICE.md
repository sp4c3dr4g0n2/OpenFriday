# Credits and third-party material

## Projects that inspired OpenFriday

| Project | Authors | Licence |
|---|---|---|
| [OpenJarvis](https://github.com/open-jarvis/OpenJarvis) | the OpenJarvis authors | Apache 2.0 |
| [OpenUltron](https://github.com/codeWithNitish01/OpenUltron) | codeWithNitish01 | Apache 2.0 |

OpenFriday started from the ideas of these two projects and was then rewritten from scratch. It contains none of their code. The alternative agents "Jarvis" and "Ultron" are a nod to them. OpenFriday is an independent project, not affiliated with or endorsed by their authors.

## Models shipped with the program

| What | Source | Licence |
|---|---|---|
| `modelli/orecchio/melspectrogram.onnx`, `embedding_model.onnx` | Google's "Speech embedding", converted by [openWakeWord](https://github.com/dscripka/openWakeWord) v0.5.1 | Apache 2.0 |
| `modelli/orecchio/parlato.bin` | Numeric fingerprints computed from Facebook AI Research's Multilingual LibriSpeech (MLS) corpus | CC BY 4.0 |
| `modelli/sveglia/` | `sherpa-onnx-kws-zipformer-gigaspeech-3.3M-2024-01-01`, from [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) | Apache 2.0 |

Licence texts: [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Programs downloaded only if you turn on a feature

| What | When | Licence |
|---|---|---|
| [cloudflared](https://github.com/cloudflare/cloudflared) 2026.12.2, from its official releases, with its checksum verified | When you turn on the Telegram Mini App | Apache 2.0 |

Voice calls use [opusscript](https://github.com/abalabahaha/opusscript) (MIT), which contains [libopus](https://opus-codec.org/) (BSD 3-Clause).

The libraries the program uses are listed in `package.json` and are downloaded by `npm install`, each under its own licence.

Names such as Gemini, NVIDIA, Ollama, Telegram, Discord, Cloudflare, Linphone, Windows and KDE belong to their owners.
