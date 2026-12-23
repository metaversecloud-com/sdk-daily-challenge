# Claude Development Guidelines

> This file is auto-loaded by the Claude Code CLI (and similar agentic tools) when a session opens in this directory. It exists to **point at the real rules** — not to duplicate them.
>
> **Source of truth: [`.ai/rules.md`](.ai/rules.md).** If anything in this file ever contradicts `.ai/rules.md`, `.ai/rules.md` wins.

## Stack

- React + TypeScript (client), Node + Express (server)
- SDK: [`@rtsdk/topia`](https://metaversecloud-com.github.io/mc-sdk-js/index.html)
- Baseline repository: https://github.com/metaversecloud-com/sdk-ai-boilerplate

## Read these before making any change

1. **[`.ai/rules.md`](.ai/rules.md)** — architecture, SDK usage policy, shared types, data-object pattern, `getVisitor` utility, real-time updates (SSE), response schema, testing, workflow, deliverable format, definition of done. **Read this first.**
2. **[`.ai/sdk-fundamentals.md`](.ai/sdk-fundamentals.md)** — protocol-level reference: Interactive Keys, JWT signing, iframes vs webhooks, session credentials, dropped-asset operations, backend validation. Read once early; come back when something is unclear about _why_ the SDK works the way it does.
3. **[`.ai/style-guide.md`](.ai/style-guide.md)** — CSS cascade-layer setup (`index.css` / `index.html` / `tailwind.config.js`), SDK class catalog, custom CSS conventions, component structure pattern, checklists.
4. **[`.ai/accessibility.md`](.ai/accessibility.md)** — WCAG 2.1 AA patterns required for every UI change: semantic elements, icon-button labeling, form labels, modal dialog contract, focus management, contrast, motion, testing flow.
5. **[`.ai/examples/`](.ai/examples/)** — specific patterns: badges, inventory cache, dropped assets, data-object scoping, locking, leaderboards, world activity, visitor interactions, analytics tracking, etc.
6. **[`.ai/templates/plan.md`](.ai/templates/plan.md)** — finalization checklist when wrapping up an app.

## Standard files & patterns — reuse them, keep their contracts

These are shared building blocks across every SDK app. They are **not locked** — change them when an app needs it — but keep each one's contract and never replace it with a parallel mechanism. Edit them with care: additive changes (a new route, a restyled header) are expected, but their core behavior stays the same. Full table (contract + expected changes) in `.ai/rules.md` → `STANDARD FILES & PATTERNS`.

- `client/src/App.tsx` — interactive params + `backendAPI` setup + `<Routes>`. Add one route per drawer.
- `client/src/components/PageContainer.tsx` / `AdminIconButton.tsx` / `AdminView.tsx` — page shell + the standard admin toggle; `AdminView`'s body is app-specific.
- `client/src/utils/backendAPI.ts` — all client → server calls; injects credentials.
- `client/src/utils/setErrorMessage.ts` — errors into GlobalContext.
- `server/utils/getCredentials.ts`, `server/utils/errorHandler.ts` — credential validation and standardized errors.

`client/topiaInit.ts` must exist; its exports may be adjusted.

**Routing:** each clickable world asset opens its own path route (`/` for the key asset, `/fort`, `/trophy`, …) declared in `App.tsx` — never `?view=` search params or `uniqueName` switching. See `.ai/examples/routing.md`.

## Workflow (one-liner)

Plan → implement → test → validate styling + accessibility → finalize (cleanup, README, tests) → deliver. The full workflow with deliverable format is in `.ai/rules.md` under `WORKFLOW` and `DELIVERABLE FORMAT`.

## When blocked

Stop. Propose a minimal stub, list assumptions, ask one concise question. If no answer, proceed with the safest assumption and mark TODOs. See `.ai/rules.md` → `IF BLOCKED`.

---

## App-specific context

When forking this boilerplate into a new app, replace this section with anything specific to your app (game mechanics, required dropped-asset unique names, ecosystem badge names, etc.). Everything else stays in `.ai/`.
