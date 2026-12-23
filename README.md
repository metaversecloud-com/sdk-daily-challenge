# Daily Challenges

A Topia SDK app with daily word games. Players pick a game from the menu, or a world asset can open a game directly.

| Game      | Route        | Docs                                                     |
| --------- | ------------ | -------------------------------------------------------- |
| Word Hunt | `/wordhunt`  | [server/wordhunt/README.md](server/wordhunt/README.md)   |
| WordQuest | `/wordquest` | [server/wordquest/README.md](server/wordquest/README.md) |

## Required Assets

| Asset            | Link                 | Opens              |
| ---------------- | -------------------- | ------------------ |
| Games menu (key) | `{appUrl}/`          | Menu of every game |
| Word Hunt        | `{appUrl}/wordhunt`  | Word Hunt          |
| WordQuest        | `{appUrl}/wordquest` | WordQuest          |

Each game screen has an "All games" button that returns to the menu, so a single key asset linking to `/` is enough.

## Folder layout

One rule everywhere: **anything in a folder named `wordhunt/` or `wordquest/` belongs to that game; everything else is shared.** The same layout repeats in `server/`, `client/src/`, and `shared/`.

```
server/
  routes.ts                 Health check, GET /game-state, and each game's router
  controllers/              Shared route handlers (handleGetGameState: GET /game-state?game=wordhunt|wordquest)
  utils/                    Shared helpers (getCredentials, getVisitor, getDroppedAsset, requireAdmin, inventoryCache…)
  wordhunt/  wordquest/     Each game: routes.ts, controllers/, utils/, data/, README.md
  tests/                    Shared tests, plus tests/wordhunt/ and tests/wordquest/

client/src/
  App.tsx                   Routes: /, /wordhunt, /wordquest
  pages/Home.tsx            Games menu
  pages/{wordhunt,wordquest}/
  components/               Shared components (PageContainer, AdminView, GameLayout…)
  components/{wordhunt,wordquest}/
  utils/                    Shared (backendAPI, setErrorMessage, getErrorMessage, games.ts: the list of games)
  utils/{wordhunt,wordquest}/
  styles/                   tokens.css, shared.css (shared) + wordhunt/ and wordquest/

shared/
  types/                    Shared types
  wordhunt/  wordquest/     Each game's types and client+server logic
```

### CSS prefixes

| Prefix | Scope     | Defined in                               |
| ------ | --------- | ---------------------------------------- |
| `dc-`  | Shared    | `styles/tokens.css`, `styles/shared.css` |
| `wh-`  | Word Hunt | `styles/wordhunt/wordhunt.css`           |
| `wq-`  | WordQuest | `styles/wordquest/wordquest.css`         |

Tokens follow the same prefixes (`--dc-navy`, `--wh-golden-ring`).

## Adding a game

1. Add `server/<game>/` with `routes.ts`, then mount it in `server/routes.ts` and add its state loader to `server/controllers/handleGetGameState.ts`.
2. Add `client/src/pages/<game>/`, a route in `App.tsx` wrapped in `GameLayout`, and an entry in `client/src/utils/games.ts`.
3. Put its styles in `client/src/styles/<game>/` with its own class prefix.

## Development

```bash
npm install
npm run dev               # server on :3000, client on :3001
cd server && npm test     # Jest
```

Word Hunt also has a local mock server that needs no Topia credentials (see its README).
