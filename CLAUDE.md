# Project Contract

Chromium MV3 browser extension for selection translation, quick input translation (`Alt+Q`), quick grammar checking (`Alt+C`), and page summarization. Fork of [translate-tools/linguist](https://github.com/translate-tools/linguist) modernized to a Chromium-only MV3 architecture: OpenAI-compatible LLM (`LLMTranslator`) is the sole translator, paired with built-in TTS (`GoogleTTS` / `LingvaTTS`). Full-page translation, legacy commercial translation backends, custom JS translators/TTS, Monaco editor, offscreen documents, and Firefox targets were removed. Package manager is **npm** (workspaces under `packages/*`). Node `>=20`.

## Build And Test

- Install: `npm install` (or `make prepare`)
- Dev (watch, Chromium): `npm run dev` or `make dev` / `make devChromium`
- Dev (Chrome store target): `make devChrome`
- Production Chromium: `make buildChromium` (`NODE_ENV=production EXT_TARGET=chromium wxt build`)
- Production Chrome: `make buildChrome` (`NODE_ENV=production EXT_TARGET=chrome wxt build`)
- Zip packs + archive check: `make packAll lintBuilds` (produces `build/chromium.zip`, `build/chrome.zip`)
- Load unpacked: Chromium/Chrome → `chrome://extensions` → Developer mode → load `build/chromium` (prod) or `build/dev/chromium` (dev watch)
- Test: `npm test` (`vitest`). Integration tests: `npm run test:all` (`TEST_TARGETS=all`)
- Lint: `npm run lint` (`prettier --check` + `eslint --max-warnings 0` + `stylelint --fix`)
- Fix style: `npm run prettify`
- Typecheck: `npx tsc --noEmit` (strict `tsconfig.json`)

WXT + Vite 7 build targets (`EXT_TARGET`): `chromium` (default), `chrome`. Output: `build/{target}` or `build/dev/{target}` in development. Entrypoints live under `src/entrypoints/`, configured via `wxt.config.ts`.

## Architecture Boundaries

- **App core** lives in `src/app/`
  - `index.ts` — `App.init()` registers MV3 event listeners (`runtime.onMessage`, `runtime.onInstalled`, `contextMenus.onClicked`, `alarms.onAlarm`) synchronously at top level and awaits lazy `App.getReadyApp()` inside callbacks
  - `Background/` — service worker core: `TranslatorManager`, built-in TTS (`TTSManager` / `TTSController`), `WebDAVSyncManager`, `Dictionary/` (IndexedDB + merge tombstones), `History/` (IndexedDB), `RecentLanguages/`, and Zod-validated RPC handlers under `Background/handlers/`
  - `ContentScript/` — page injection: `SelectTranslator`, `QuickInputTranslator` (`Alt+Q`), `QuickGrammarChecker` (`Alt+C`), `PageSummarizer`, and `PageTranslationContext`
  - `ConfigStorage/` — `appConfig` persistence + versioned migrations (`ConfigStorage.migrations.ts`, `v1`–`v27`)
  - `ContextMenus/`, `migrations/`
- **State & utilities**
  - Observable stores backed by **Zustand** (`zustand/vanilla` + `subscribeWithSelector`) via `src/lib/store/observableStore.ts` (`createObservableStore`, `selectStore`, `combineStores`, `updateNotEqualProps`)
  - Native object utilities (`deepEqual`, `getByPath`, `setByPath`) in `src/lib/utils/object.ts`
- **Cross-context RPC & events** live in `src/messaging/`
  - `protocol.ts` — Zod-typed request/response schemas (`BackgroundProtocol`, `TabProtocol`)
  - `rpc.ts` — MV3 `sendResponse` + synchronous `return true` router with wire error serialization (`__leukotheaRpc`), same-context local dispatcher, and lazy readiness queue
  - `client.ts` & `events.ts` — typed callers and broadcast helpers (`wxt/browser`)
- **Config schema + defaults**
  - Schema: `src/types/runtime.ts` (`AppConfig` Zod schema → `AppConfigType`)
  - Defaults: `src/config/index.ts` (`defaultConfig`)
  - Any config field change must update schema, defaults, options UI (`src/pages/options/.../generateTree.tsx`), and add a new migration in `ConfigStorage.migrations.ts`
- **UI & styling**
  - **React 19** + **Tailwind CSS v4** (`@tailwindcss/vite`, design tokens and dark theme variables in `src/styles/theme.css`)
  - Shared accessible primitives under `src/components/ui/` built on **Radix UI** (`Dialog`, `Select`, `Checkbox`), **Lucide** icons, and **Floating UI** (`@floating-ui/dom` in `FloatingPopup`)
  - Pages (`src/pages/`: `popup`, `options`, `dictionary`, `history` using `@tanstack/react-virtual`) render via `createRoot` (`src/lib/renderPage.tsx`)
  - Content-script overlays mount inside native closed Shadow DOM (`ShadowDOMContainerManager`) wrapped in `<ThemeScope>` (`PortalContainerContext`) so Radix portals and light/dark tokens stay scoped inside the shadow root; `@theme` spacing/typography uses `px` units so host-page root font sizes cannot distort overlays
- **Translators / TTS**
  - Built-in LLM (`src/lib/translators/llm/LLMTranslator.ts`, OpenAI-compatible chat completions) and built-in TTS (`GoogleTTS` / `LingvaTTS`) only
  - Do not reintroduce removed built-in commercial translators, custom JS translators/TTS, full-page translation, Monaco editor, or offscreen sandboxes
- **i18n**: message catalogs in `src/_locales/*/messages.json`. Source of truth for tooling is English + `packages/locales/`. Prefer `getMessage(...)` over hard-coded UI strings.
- **Entry points & manifests**: `src/entrypoints/` (`background.ts`, `content.ts`, `popup/`, `options/`, `history/`, `dictionary/`). Manifest metadata and Chromium/Chrome overrides live in `wxt.config.ts` (`history.html` mapped to `unlisted-page` to avoid `chrome_url_overrides`).

## Coding Conventions

- TypeScript (strict) + React 19 (`jsx: react-jsx`); state via Zustand (`src/lib/store/observableStore.ts`); schema validation with **Zod** (`src/lib/types.ts`)
- Style exclusively with Tailwind CSS v4 utilities and CSS custom properties from `src/styles/theme.css` (`cn()` in `src/lib/cn.ts`)
- Prefer pure helpers for data transforms; keep browser/storage/network I/O behind `src/app/Background/handlers/` or dedicated managers
- Config and user-persisted IndexedDB data need migrations when shape changes (`ConfigStorage.migrations.ts` and storage schemas); bump migration version and update tests/snapshots
- Keep content-script overlays inside closed Shadow DOM with `<ThemeScope>` and preserve outside-click guards (`overlayMouseDownRef` / `clickCloseGraceUntilRef`)
- Commits: Conventional Commits (`@commitlint/config-conventional`); husky runs `commitlint` + `lint-staged`

## Safety Rails

## NEVER

- Modify `.env`, CI secrets, or push to remote without explicit approval
- Bump or rewrite config migrations in a way that breaks upgrades from older stored `appConfig` versions
- Remove settings, feature flags, or locale keys without checking call sites and migrations
- Re-add full-page translation, legacy commercial backends, custom JS TTS, or `update_url`
- Commit without running relevant tests / lint / build verification
- Run destructive git commands (`reset --hard`, force-push, etc.) unless explicitly asked

## ALWAYS

- Keep `AppConfig` schema, `defaultConfig`, options tree, and migrations in sync when changing settings
- Add or update tests when touching storage, migrations, translators, messaging, stores, or pure data transforms
- Prefer Chromium as the default load-unpacked target (`make buildChromium`, output `build/chromium`)
- Run `npm run lint`, `npx tsc --noEmit`, `npx vitest run`, and `make clean && make buildChromium buildChrome packAll lintBuilds` before committing

## Verification

- Typecheck: `npx tsc --noEmit`
- Unit suite: `npx vitest run` (`npm run test:all` includes integration targets)
- Lint: `npm run lint` (`npm run prettify` to autofix)
- Production builds & zip verification: `make clean && make buildChromium buildChrome packAll lintBuilds`

## Quick Map

| Concern | Where |
| --- | --- |
| Default config | `src/config/index.ts` |
| Config schema (Zod) | `src/types/runtime.ts` |
| Config migrations | `src/app/ConfigStorage/ConfigStorage.migrations.ts` |
| Settings UI tree | `src/pages/options/layout/OptionsPage.utils/generateTree.tsx` |
| Theme & tokens | `src/styles/theme.css`, `src/lib/theme/` |
| UI primitives | `src/components/ui/` |
| RPC & messaging | `src/messaging/` |
| Background handlers | `src/app/Background/handlers/` |
| Selection translate | `src/app/ContentScript/SelectTranslator/` |
| LLM translator | `src/lib/translators/llm/LLMTranslator.ts` |
| Locales | `src/_locales/`, tooling `packages/locales/` |
| Build & manifest config | `wxt.config.ts`, `makefile`, `src/entrypoints/` |
