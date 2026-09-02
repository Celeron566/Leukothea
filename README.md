<p align="center">
  <img src="src/res/logo-128.png" alt="Leukothea logo" width="128" height="128">
</p>

<h1 align="center">Leukothea</h1>

<p align="center">
  Browser extension for private, on-device selection and text translation under your control.
</p>

This repository is a [fork](https://github.com/nichbar/linguist) of [translate-tools/linguist](https://github.com/translate-tools/linguist). Selection and text translation are the core workflow. The only translator is a configurable OpenAI-compatible LLM backend.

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

# Not in this fork

These upstream capabilities were removed and are not supported here:

- Full-page translation (engine, popup tab, auto-translate site/lang prefs, page-translate context menu)
- Built-in commercial / offline translator stacks: Google, Microsoft/Bing, Yandex, Bergamot
- Custom translation modules in settings (LLM is the only translator)
- Firefox XPI / Chrome CRX packaging in the release path (Chromium zip is the default artifact)

# Changes in this fork

Compared to upstream [translate-tools/linguist](https://github.com/translate-tools/linguist):

### Added
- Built-in LLM translator with OpenAI-compatible endpoint (`apiKey`, `apiUrl`, `model`, automatic `/chat/completions` resolution)
- Configurable LLM system prompt (`{from}` / `{to}` / `{title}` placeholders) with dictionary behavior for single words
- Model suggestions loaded from the provider API
- Include page title toggle for LLM context
- Fixed source language option in settings
- In-page Quick Translate popup dialog (`Alt+Q` / swap direction)
- In-page Quick Grammar Check dialog (`Alt+C` in page or editable fields)
- Selection bookmark button to save translations to Dictionary
- Selection popup opacity setting (default `0.95`)
- Option to hide the selection popup when text matches **Your language**
- Redesigned compact selection TextTranslator card
- Selection popup placement relative to the selected text (prefer top/bottom)
- Context menu selection translation enabled across all modes
- Static destination hub in toolbar popup (replaces heavy inline translator)
- Hard FIFO cap (100 entries) on translation history
- Light / dark / auto theme mode with high-contrast dark palette
- WebDAV bidirectional AppConfig and Dictionary sync (with 3-way merge, tombstones, and gzip compression)

### Removed / simplified
- Full-page translation and related settings / menus
- Built-in Google, Microsoft/Bing, Yandex, and Bergamot translators
- Custom translator modules and translator-module selection from settings
- Release artifacts beyond Chromium zip (no CRX / Firefox XPI packaging in CI)

### Fixes
- Prevent unstyled flash on shadow-DOM popup open
- Discard stale popup button after cancelled selection
- Serialized WebDAV sync metadata writes to avoid race conditions
- Keep the selection translate popup open when clicking the floating icon
- Apply opacity to the loading popup state
- Avoid duplicate translate requests on selection-popup init
- More reliable selection-popup init/error handling with retry

Version line: upstream is at `7.0.5`; this fork is at `7.0.28`.

# Installation

Use a package from the [GitHub Releases page](https://github.com/nichbar/linguist/releases) or a local build, then load it unpacked:

1. Build or download the Chromium package
2. Open `chrome://extensions` (or Chromium equivalent)
3. Enable **Developer mode**
4. **Load unpacked** → select `build/chromium` (or extract a release zip)

# Development

This fork’s default load-unpacked target is Chromium:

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
