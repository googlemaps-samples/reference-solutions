# AGENTS.md — Coding Agent Instructions (`sveltekit`)

This repository implements the **Dallas Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard** in **SvelteKit v3 + Svelte 5 + Vite 8 + TypeScript**.

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API (`@googlemaps/js-api-loader` v2 `setOptions` + `importLibrary`):**
  - `Map` with `mapId: 'DEMO_MAP_ID'`, `clickableIcons: false`, and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`
  - `AdvancedMarkerElement` + `PinElement` (passing `PinElement` via `marker.append(pin)`, using `glyphText`)
  - `InfoWindow`, `Polyline`, `TrafficLayer`
  - `google.maps.geometry.encoding.decodePath` (`importLibrary('geometry')`)
- **Places API (New):**
  - `PlaceAutocompleteElement` (`gmp-select` event + `event.placePrediction.toPlace()` + `place.fetchFields(...)`)
  - `Place.searchByText` (`importLibrary('places')`) and BFF proxy `places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`
- **Routes API:**
  - `Route.computeRoutes` / `RouteMatrix.computeRouteMatrix` (`importLibrary('routes')`)
  - BFF proxies `routes.googleapis.com/directions/v2:computeRoutes` and `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` with `X-Goog-FieldMask`
- **Roads API:**
  - BFF proxy `roads.googleapis.com/v1/snapToRoads` (`interpolate=true`, `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0`)

## Key Implementation Files

- [`vite.config.ts`](vite.config.ts) — SvelteKit 3 Vite plugin configuration (`adapter-auto`, `vitePreprocess`, `127.0.0.1` binding).
- [`src/hooks.server.ts`](src/hooks.server.ts) — Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).
- [`src/lib/types.ts`](src/lib/types.ts) — Shared TypeScript interfaces.
- [`src/lib/fleetData.ts`](src/lib/fleetData.ts) — Dallas fleet vehicles, raw GPS traces, and formatting/haversine helpers.
- [`src/lib/server/gmpProxy.ts`](src/lib/server/gmpProxy.ts) — Server-side environment key resolution and validation.
- [`src/routes/api/places/search/+server.ts`](src/routes/api/places/search/+server.ts) — Places API (New) Text Search BFF proxy.
- [`src/routes/api/roads/snap/+server.ts`](src/routes/api/roads/snap/+server.ts) — Roads API Snap to Roads BFF proxy.
- [`src/routes/api/routes/compute/+server.ts`](src/routes/api/routes/compute/+server.ts) — Routes API Compute Routes BFF proxy.
- [`src/routes/api/routes/matrix/+server.ts`](src/routes/api/routes/matrix/+server.ts) — Routes API Compute Route Matrix BFF proxy.
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Full-viewport split-screen dispatch dashboard and Maps JS client orchestration.

## Mandatory Zero-Deprecation & Security Rules

Future coding agents editing this repository MUST adhere to these constraints:
1. **NEVER** introduce deprecated/disabled APIs: `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.visualization.HeatmapLayer`, `google.maps.drawing`, `@googlemaps/js-api-loader` v1 `new Loader()`, `PinElement.element`, `PinElement.glyph`, or `gmp-placeselect`.
2. **NEVER** install banned wrappers (`@googlemaps/extended-component-library`, `svelte-google-maps`, `@beyonk/svelte-google-maps`).
3. **NEVER** hardcode API keys or use `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `document.write`.
4. **ALWAYS** guard all browser Maps JS loading inside Svelte's `onMount` lifecycle, preserve `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`, and keep `127.0.0.1` server host binding.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `logistics-and-routing` — Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard (Logistics, Dispatch & Tracking)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Roads API)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Backend API Proxy:** [`src/routes/api/places/search/+server.ts`](./src/routes/api/places/search/+server.ts), [`src/routes/api/roads/snap/+server.ts`](./src/routes/api/roads/snap/+server.ts), [`src/routes/api/routes/compute/+server.ts`](./src/routes/api/routes/compute/+server.ts), [`src/routes/api/routes/matrix/+server.ts`](./src/routes/api/routes/matrix/+server.ts)
- **App Entry & Config:** [`src/hooks.server.ts`](./src/hooks.server.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npm run check
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4174 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
