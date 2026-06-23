# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

matrix.to is a clientside URL redirection service / landing page for the Matrix ecosystem. Given a fragment like `#/#room:server.org`, it parses the entity, previews it, and helps the user open it in a Matrix client — all in the browser. The link target lives in the URL **fragment** (after `#`) specifically so it is never sent to the server, preserving privacy. This repo is Novaloop's fork (`Novaloop-AG/healthchat-matrix.to`) of upstream `matrix-org/matrix.to`; the `release/healthchat` branch is the deployment branch.

## Commands

```bash
yarn            # install dependencies
yarn start      # dev server at http://localhost:5000 (scripts/serve-local.js)
yarn build      # production build into build/ (scripts/build.js)
```

There is **no test suite, no lint script, and no storybook** despite `docs/developers.md` mentioning storybook — that doc is stale. An `.eslintrc.js` exists but eslint is not installed as a dependency.

## Dev vs. build — important distinction

- **Dev (`yarn start`)** serves the repo root as static files with caching disabled. `index.html` imports `src/main.js` as a **native ES module** directly in the browser — there is no transpilation or bundling. What you edit is what runs.
- **Build (`yarn build`)** is a different pipeline entirely: rollup bundles everything to a single IIFE, babel transpiles down to **IE 11** (`@babel/preset-env`, core-js 3, polyfills from `src/polyfill.js`), terser minifies, postcss bundles CSS. All output assets are content-hashed (xxhash) for cache-busting; `index.html` is rewritten via cheerio to point at the hashed bundle names. It also generates `.well-known/apple-app-site-association` from the clients' `appleAssociatedAppId` fields.

Because dev runs raw ES modules and build targets IE 11, code that works in `yarn start` can still break the build (e.g. unsupported syntax, CommonJS interop). Run `yarn build` to verify changes that touch module structure.

## Architecture

Custom MVVM with zero framework dependencies. Two base classes drive everything:

- **`src/utils/ViewModel.js`** — ViewModels hold state and emit `change` events. `childOptions()` propagates shared dependencies (request, platforms, preferences, origin) down the tree.
- **`src/utils/TemplateView.js`** — a hand-rolled reactive template engine. Views subscribe to their ViewModel's `change` event and update bound DOM nodes. Renders once, then applies fine-grained bindings (attributes, text, event handlers, className maps, subviews). See `src/utils/html.js` for the tag/attribute helpers.

Every feature is a `*ViewModel.js` + `*View.js` pair.

**Routing** lives in `src/RootViewModel.js#updateHash`. `src/main.js` wires up `RootViewModel`, listens to `hashchange`, and dispatches on the fragment:
- `#`, `#/`, or empty → `CreateLinkViewModel` (the create-a-link landing page)
- `#/policy/<server>` → `LoadServerPolicyViewModel`
- `#/disclaimer/` → disclaimer view
- a parseable entity → `OpenLinkViewModel`
- anything else → `InvalidUrlViewModel`

**Link parsing** is in `src/Link.js`. It recognizes Matrix identifier kinds (room id `!`, room alias `#`, user `@`, group `+`) via regex, and parses optional query params: `client`, `via`, and `web-instance[<clientId>]`. The `LinkKind`/`IdentifierKind` enums (from `src/utils/enum.js`) classify what kind of entity/link is being shown.

**Clients** (`src/open/clients/`) are the core extensibility point. Each file (Element, SchildiChat, Nheko, Fluffychat, Cinny, …) is a class describing one Matrix client: its platforms, install links, deep-link/URL scheme for opening an entity, and `appleAssociatedAppId`. `src/open/clients/index.js#createClients()` is the single registry — add a new client class there. `Element.js` additionally maintains a `trustedWebInstances` allowlist used to validate the `web-instance[]` param.

**Platform detection** (`src/Platform.js`) guesses applicable platforms from the user agent so the right install links / clients are shown.

`src/preview/` fetches and renders entity previews (this is where homeserver requests happen, controlled by the privacy opt-out in `src/Preferences.js`, persisted to localStorage). `src/policy/` handles server policy loading. CSS lives in `css/` (one file per feature area, assembled via `@import` in `css/main.css`).

## Conventions

- All source files carry the Apache 2.0 license header — preserve it on new files.
- Contributions require a DCO sign-off (`git commit -s`); see `CONTRIBUTING.md`.
