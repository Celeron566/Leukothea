<p align="center">
  <img src="src/res/logo-128.png" alt="Leukothea logo" width="128" height="128">
</p>

<h1 align="center">Leukothea</h1>

<p align="center">
  Browser extension for private, on-device selection and text translation under your control.
</p>

# Why Leukothea?

Leukothea is a standalone translation system — not a thin wrapper around a commercial widget. Point it at any OpenAI-compatible chat completions endpoint (local or remote), set the model and prompt, and keep control of where text is sent.

Leukothea is free, open-source, and collects no personal data.

# Features

- **LLM translator** (OpenAI-compatible chat completions)
  - Configurable API key, URL (accepts base URLs or direct `/chat/completions`), model, and system prompt (`{from}` / `{to}` / `{title}`)
  - Optional model list loaded from the provider’s `/models` API (pick or type)
  - Optional **Include page title** context in the prompt
  - Smart default prompt: dictionary-style definition for single words, direct translation for sentences and paragraphs
- **Selection translation**
  - Floating button + compact selection popup
  - Context menu selection translation enabled across all modes
  - Popup placement above/below the selection
  - Configurable popup opacity
  - Optional fixed source language (skip detection)
  - Optional hide popup when selected text is already in **Your language**
  - One-click bookmarking to save translations to Dictionary
- **In-page quick tools**
  - **Quick Translate (`Alt+Q`)**: In-page popup to translate free-form text; press `Alt+Q` again to swap translation direction
  - **Quick Grammar Check (`Alt+C`)**: In-page grammar and rewriting dialog with diff view, usable anywhere or inside editable input/textarea fields
- **Extension hub popup**: Fast, static launcher for Settings, History, and Dictionary
- **Dictionary** for saved translations
- **History** of recent translations with automatic 100-entry FIFO pruning
- **Text-to-speech (TTS)** with optional custom TTS modules
- **Theme mode**: light, dark, or auto (follow OS / browser)
- **WebDAV sync**:
  - Bidirectional sync for both **AppConfig** and **Dictionary**
  - Entry-level 3-way merge and tombstone tracking for dictionary entries
  - Native gzip compression for remote dictionary payloads
  - Secrets stay local unless explicitly opted in

# Installation

Use a package from the [GitHub Releases page](https://github.com/nichbar/linguist/releases) or a local build, then load it unpacked:

1. Build or download the Chromium package
2. Open `chrome://extensions` (or Chromium equivalent)
3. Enable **Developer mode**
4. **Load unpacked** → select `build/chromium` (or extract a release zip)

# Development

The default load-unpacked target is Chromium:

```bash
npm install
# watch / dev
npm run build:dev
# or: make devChromium

# production Chromium (reload from build/chromium)
make buildChromium
```

Other useful commands:

```bash
npm test
npm run lint
make buildChrome   # Chrome store target, if needed
```

# Credits & Acknowledgments

Leukothea was originally founded on the codebase of [translate-tools/linguist](https://github.com/translate-tools/linguist) created by [Robert Vitonsky](https://github.com/vitonsky) and contributors. We are grateful for their work in developing the core browser extension framework.

# License

Distributed under the [BSD-3-Clause License](LICENSE).
