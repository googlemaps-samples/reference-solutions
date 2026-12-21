# AGENTS.md — Next.js Fleet Telematics & Dispatch Dashboard

This repository implements the **Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard** (`logistics-and-routing`) using Next.js App Router, React 19, TypeScript, and `@googlemaps/react`.

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API (Vector Map & Overlays):** `<gmp-map>` (`mapId="DEMO_MAP_ID"`), `innerMap.setOptions({ clickableIcons: false })`, `google.maps.Polyline`, `google.maps.TrafficLayer`, `google.maps.InfoWindow`
- **Markers Library:** `<gmp-advanced-marker>` (`AdvancedMarkerElement`, `gmpClickable`, `ongmp-click`)
- **Places Library & Places API (New):**
  - Client: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`, `ongmp-select`, `event.placePrediction.toPlace()`, `place.fetchFields()`)
  - Server BFF: `POST https://places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`
- **Roads API:** `GET https://roads.googleapis.com/v1/snapToRoads` via server BFF (`interpolate=true`, `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0`)
- **Routes API v2:**
  - `POST https://routes.googleapis.com/directions/v2:computeRoutes` via server BFF with `X-Goog-FieldMask` and optional `optimizeWaypointOrder`
  - `POST https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` via server BFF with `X-Goog-FieldMask`
- **Geometry Library:** `google.maps.geometry.encoding.decodePath()`
- **Usage Attribution:** `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` in `<MapsSetup>`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` on `<gmp-map>` and `<gmp-place-autocomplete>`, and `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0` on server proxy requests.

## Key Implementation Files

- [`app/layout.tsx`](app/layout.tsx) — `force-dynamic` root layout rendering self-closing `<MapsSetup />` with runtime `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.
- [`app/page.tsx`](app/page.tsx) — `force-dynamic` entry page passing key availability into the dashboard.
- [`app/globals.css`](app/globals.css) — Viewport-locked split-screen layout (`height: 100vh; overflow: hidden`) and responsive mobile styling.
- [`components/FleetDispatchDashboard.tsx`](components/FleetDispatchDashboard.tsx) — Main client console coordinating status filters, vehicle selection, Roads API snap metrics, and multi-stop dispatch & matrix views.
- [`components/DispatchMapCanvas.tsx`](components/DispatchMapCanvas.tsx) — `<gmp-map>`, `<gmp-advanced-marker>`, `TrafficLayer`, decoded `Polyline` layers, and DOM-safe `InfoWindow`.
- [`components/HubAutocomplete.tsx`](components/HubAutocomplete.tsx) — `<gmp-place-autocomplete>` wrapped in `<MapsLibraryLoader>` and `<MapsErrorBoundary>`.
- [`components/MapsErrorBoundary.tsx`](components/MapsErrorBoundary.tsx) — React Error Boundary for Maps library loading failures.
- [`app/api/places/search/route.ts`](app/api/places/search/route.ts) — Places API (New) Text Search BFF proxy.
- [`app/api/roads/snap/route.ts`](app/api/roads/snap/route.ts) — Roads API Snap to Roads BFF proxy.
- [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) — Routes API v2 `computeRoutes` BFF proxy.
- [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) — Routes API v2 `computeRouteMatrix` BFF proxy.
- [`lib/fleet-data.ts`](lib/fleet-data.ts) — Dallas fleet telemetry dataset and geospatial/duration formatting utilities.
- [`lib/server-maps.ts`](lib/server-maps.ts) — Server-side API key lookup and sanitized error responses.
- [`lib/types.ts`](lib/types.ts) — Shared TypeScript domain models.

## Strict Guardrails for Future Coding Agents

1. **NEVER introduce deprecated Google Maps APIs:** Do not use `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.visualization.HeatmapLayer`, `google.maps.drawing`, `PinElement.element`, `PinElement.glyph`, or retired `gmp-placeselect`.
2. **NEVER install banned wrapper packages:** Do not install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **NEVER call CORS-restricted `googleapis.com` endpoints from client-side `fetch()`:** Always route REST calls through Next.js Route Handlers under `app/api/`.
4. **NEVER hardcode API keys or use `innerHTML`:** Read keys exclusively from environment variables (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` / `GOOGLE_MAPS_API_KEY`), and build DOM nodes with `document.createElement()` and `.textContent`.
5. **Preserve `@googlemaps/react` React 19 patterns:** Keep `<MapsSetup />` self-closing, wrap `<gmp-*>` elements in `<MapsLibraryLoader>` + `<MapsErrorBoundary>`, use camelCase JSX props (`mapId`, `internalUsageAttributionIds`), and pass module-scope/memoized object & callback references to custom elements.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `logistics-and-routing` — Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard (Logistics, Dispatch & Tracking)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Roads API)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`components/DispatchMapCanvas.tsx`](./components/DispatchMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`components/FleetDispatchDashboard.tsx`](./components/FleetDispatchDashboard.tsx), [`components/HubAutocomplete.tsx`](./components/HubAutocomplete.tsx)
- **Backend API Proxy:** [`app/api/places/search/route.ts`](./app/api/places/search/route.ts), [`app/api/roads/snap/route.ts`](./app/api/roads/snap/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts), [`app/api/routes/matrix/route.ts`](./app/api/routes/matrix/route.ts)
- **App Entry & Config:** [`app/page.tsx`](./app/page.tsx), [`next.config.ts`](./next.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx next start --hostname 127.0.0.1 --port 4173
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
