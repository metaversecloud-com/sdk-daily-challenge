# Routing: one path per drawer

Apps with more than one clickable world asset (key asset, trophy, sign, …) give **each asset its own path route**. This is the standard across all SDK apps.

| Asset            | Iframe link in the world | Route     | View                  |
| ---------------- | ------------------------ | --------- | --------------------- |
| Key asset        | `{appUrl}/`              | `/`       | Main drawer (`Home`)  |
| Trophy           | `{appUrl}/trophy`        | `/trophy` | Leaderboards + badges |
| Any other drawer | `{appUrl}/{path}`        | `/{path}` | That drawer's page    |

Topia appends the interactive params (`assetId`, `interactiveNonce`, `visitorId`, …) as a query string to whatever link the asset has, so `App.tsx` reads them the same way on every route.

## Don't

- ❌ `?view=trophy` search params to choose the view
- ❌ Switching on the clicked asset's `uniqueName` to choose the view
- ❌ Navigating without carrying `location.search` (the next page loses its session params and shows "Missing Interactive Parameters")

## 1. Declare the routes in `App.tsx`

`App.tsx` is a standard file; adding routes is the expected change. Keep the interactive-params + `setupBackendAPI` logic as is and only touch the imports and `<Routes>`:

```tsx
// pages
import { Error, Fort, Home, Trophy } from "./pages";

// …unchanged interactive params / backend setup…

return (
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/fort" element={<Fort />} />
    <Route path="/trophy" element={<Trophy />} />
    <Route path="*" element={<Error />} />
  </Routes>
);
```

Export each page from `client/src/pages/index.ts`. Each page wraps its content in `PageContainer` and fetches its own payload when `hasInteractiveParams` becomes true (same pattern as `Home.tsx`).

## 2. Switch drawers in place

Buttons like "See the Snow Fort" / "Go fishing" navigate between routes inside the same drawer. Always pass `search`:

```tsx
import { useLocation, useNavigate } from "react-router-dom";

export const Home = () => {
  const navigate = useNavigate();
  const { search } = useLocation();

  return (
    <PageContainer isLoading={false} headerText="Ice Fishing">
      <button className="btn" onClick={() => navigate({ pathname: "/fort", search })}>
        See the Snow Fort
      </button>
    </PageContainer>
  );
};
```

If the switch should instead close this drawer and open the _other asset's_ drawer (different `assetId`, different drawer title), do it server-side with `visitor.closeIframe(assetId)` + `visitor.openIframe({ droppedAssetId, link, shouldOpenInDrawer: true })`. See `sdk-monster-mash/server/utils/iframes/transitionToDrawer.ts`.

## 3. Server

Nothing to add: `server/index.ts` already serves `client/build/index.html` for every non-`/api` path in production, and Vite's dev server does the same locally.

## 4. Document the links

List every asset's iframe link in the README "Required Assets with Unique Names" table so world builders configure each asset correctly:

| Unique Name Pattern      | Iframe link       | Description                         |
| ------------------------ | ----------------- | ----------------------------------- |
| `Fishers&Forts_keyAsset` | `{appUrl}/`       | Fishing Shack, opens Ice Fishing    |
| `Fishers&Forts_fort`     | `{appUrl}/fort`   | Fort Sign, opens the Snow Fort      |
| —                        | `{appUrl}/trophy` | Trophy, opens Leaderboards + Badges |

Reference implementation: `sdk-fishers-and-forts` (`client/src/App.tsx`, `client/src/pages/`).
