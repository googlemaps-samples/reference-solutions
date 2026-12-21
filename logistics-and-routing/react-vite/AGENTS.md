# AGENTS.md — Dallas Fleet Telematics & Dispatch (`react-vite`)

This repository is a standalone **React 19 + Vite + TypeScript** implementation using `@googlemaps/react` and modern Google Maps Platform APIs.

## Modern Google Maps Platform APIs & Attribution Used

- **Loader & Attribution**: `<MapsSetup options={MAPS_OPTIONS} />` (self-closing sibling, never wrapping children) with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, paired with `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={LIBRARIES}>`.
- **2D Vector Map**: `<gmp-map>` with `mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `clickableIcons: false`, and `google.maps.TrafficLayer`.
- **Markers & Popups**: `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable` and `ongmp-click`, plus `google.maps.InfoWindow` populated strictly via safe DOM APIs (`document.createElement`, `textContent` — never `innerHTML`).
- **Places API (New)**: `Place.searchByText` (`places` library) and `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`).
- **Routes API**: `Route.computeRoutes` (with `optimizeWaypointOrder`, `createPolylines()`) and `RouteMatrix.computeRouteMatrix` (`routes` library).
- **Roads API**: `https://roads.googleapis.com/v1/snapToRoads` proxied through `POST /api/roads/snap` in `vite.config.ts` (`configureServer` and `configurePreviewServer`) with `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0`.
- **Geometry**: `geometry.spherical.computeDistanceBetween` for raw vs. snapped offset calculations.

## Key Implementation Files

- `src/App.tsx` — Root `<MapsSetup>`, `<MapsErrorBoundary>`, and `<MapsLibraryLoader>` setup.
- `src/data/fleetData.ts` — Module-scope stable map constants (`ATTRIBUTION_IDS`, `LIBRARIES`, `INITIAL_CENTER`, `DALLAS_LOCATION_BIAS`) and Dallas fleet telemetry dataset.
- `src/components/TelematicsDashboard.tsx` — Main split-screen telematics console, live Places search, Roads API snapping overlay, and Routes API multi-stop dispatch/matrix panel.
- `src/components/FleetVehicleMarker.tsx` — Status-coded vehicle `<gmp-advanced-marker>` component.
- `src/components/HubStopMarker.tsx` — Depot and numbered drop-off hub `<gmp-advanced-marker>` component.
- `src/components/MapsErrorBoundary.tsx` — Error boundary with retry for Maps library loading.
- `src/components/UnconfiguredShell.tsx` — Setup fallback UI when `VITE_GOOGLE_MAPS_API_KEY` is unconfigured.
- `src/types/telematics.ts` — Shared TypeScript interfaces.
- `vite.config.ts` — Vite config and local `/api/roads/snap` proxy middleware.

## Strict Guardrails for Future Agents

1. **NEVER** introduce deprecated or disabled Google Maps Platform APIs:
   - Do NOT use `google.maps.Marker`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `gmp-placeselect`, `google.maps.visualization.HeatmapLayer`, or `google.maps.drawing`.
   - Do NOT install legacy wrapper packages (`@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `@googlemaps/react-wrapper`, `use-places-autocomplete`, or `@googlemaps/extended-component-library` / `<gmpx-*>`).
2. **NEVER** use kebab-case JSX props (like `map-id`) on `<gmp-*>` elements in standard `@googlemaps/react` mode — always use camelCase properties (`mapId`, `internalUsageAttributionIds`, `gmpClickable`) and module-level/memoized object references to avoid camera resets.
3. **NEVER** call `roads.googleapis.com`, `routes.googleapis.com`, or `places.googleapis.com` directly via browser `fetch()`. Always use Maps JS SDK libraries (`useMapsLibrary`) or the local `/api/...` Vite proxy.
4. **NEVER** hardcode API keys or fake place ratings/reviews/hours, and **NEVER** use `innerHTML` / `outerHTML` / `document.write` / `insertAdjacentHTML`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `logistics-and-routing` — Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard (Logistics, Dispatch & Tracking)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Billed Google Cloud key required (Roads API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/roads/snap`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/TelematicsDashboard.tsx`](./src/components/TelematicsDashboard.tsx)
- **Places, Routes & Geo Services:** [`src/components/TelematicsDashboard.tsx`](./src/components/TelematicsDashboard.tsx), [`src/types/telematics.ts`](./src/types/telematics.ts), [`vite.config.ts`](./vite.config.ts)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4172 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
