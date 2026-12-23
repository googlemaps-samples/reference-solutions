# AGENTS.md — SvelteKit Multi-Day Trip Itinerary Planner

## Modern Google Maps Platform APIs Used

This repository strictly uses current, non-deprecated Google Maps Platform APIs and SDK patterns:

- **Loader:** `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) — guarded inside Svelte `onMount` so SSR never accesses `window` or `document`.
- **Attribution ID:** `gmp_git_agentsamples_v1.0.0` passed via `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` on `Map` and `Route.computeRoutes`.
- **Map & Markers:** `google.maps.Map` (`mapId: 'DEMO_MAP_ID'`), `AdvancedMarkerElement`, `PinElement` (`glyphText`, appended directly via `marker.append(pin)`), `Polyline`, and DOM-constructed `InfoWindow` (`document.createElement` + `textContent`).
- **Places API (New):** `PlaceAutocompleteElement` (listening to `gmp-select` + `event.placePrediction.toPlace()` + `place.fetchFields()`), `Place.searchByText`, `Place.searchNearby`, `Place.regularOpeningHours.weekdayDescriptions`, and `Photo.getURI()`.
- **Routes API:** `Route.computeRoutes` with `optimizeWaypointOrder` and explicit `fields` mask (`['path', 'distanceMeters', 'durationMillis', 'legs', 'optimizedIntermediateWaypointIndices']`).
- **Street View:** `StreetViewPanorama` and `StreetViewService.getPanorama`.
- **Time Zone API:** Proxied server-side via [`src/routes/api/timezone/+server.ts`](src/routes/api/timezone/+server.ts) with graceful `Place.utcOffsetMinutes` fallback.

## Zero-Deprecation Rules for Coding Agents

NEVER introduce any of the following deprecated, disabled, or banned APIs or packages:

1. NEVER use `google.maps.Marker` — use `AdvancedMarkerElement` + `PinElement`.
2. NEVER use `PinElement.element` or `PinElement.glyph` — use `PinElement` directly with `glyphText` / `glyphSrc` and `marker.append(pin)`.
3. NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — use `PlaceAutocompleteElement` (`gmp-select`) and `Place` methods.
4. NEVER listen to retired `gmp-placeselect` — listen to `gmp-select`.
5. NEVER call `place.isOpen()` on the `weekly` channel — inspect `place.regularOpeningHours.weekdayDescriptions`.
6. NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use `Route.computeRoutes`.
7. NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` — use `setOptions` + `importLibrary`.
8. NEVER install `@googlemaps/extended-component-library` (`<gmpx-*>`), `svelte-google-maps`, or `@beyonk/svelte-google-maps`.
9. NEVER call `places.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com/maps/api/timezone/json` via direct browser `fetch()` — route REST calls through SvelteKit `+server.ts` endpoints or use Maps JS SDK libraries.
10. NEVER use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.
11. NEVER hardcode API keys; define public dynamic keys in [`src/env.ts`](src/env.ts) and read them via `$app/env/public` (`PUBLIC_GOOGLE_MAPS_API_KEY`).

## Key Implementation Files

- [`src/env.ts`](src/env.ts) — SvelteKit v3 dynamic public environment variable schema (`PUBLIC_GOOGLE_MAPS_API_KEY`).
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Main split-screen trip planner orchestrator and reactive Svelte 5 state.
- [`src/lib/maps.ts`](src/lib/maps.ts) — `@googlemaps/js-api-loader` v2 setup, Places API (New) discovery, Routes API v2 `computeRoutes`, and Time Zone helper.
- [`src/lib/types.ts`](src/lib/types.ts) — TypeScript types, Day 1/Day 2 theme metadata, and destination presets.
- [`src/lib/components/HeaderBar.svelte`](src/lib/components/HeaderBar.svelte) — Header with `PlaceAutocompleteElement`, quick destination selector, and live Time Zone Hub pill.
- [`src/lib/components/ItineraryPanel.svelte`](src/lib/components/ItineraryPanel.svelte) — Day 1 / Day 2 tabs, travel mode selector, route optimization, summary bar, and numbered stops list.
- [`src/lib/components/DiscoveryPanel.svelte`](src/lib/components/DiscoveryPanel.svelte) — Attractions / Restaurants / Hotels discovery cards with live photos, ratings, and opening hours.
- [`src/lib/components/MapWorkspace.svelte`](src/lib/components/MapWorkspace.svelte) — 2D Google Map, `AdvancedMarkerElement` pins, active-day polyline, and docked `StreetViewPanorama`.
- [`src/routes/api/timezone/+server.ts`](src/routes/api/timezone/+server.ts) — Server-side Time Zone API proxy endpoint.
- [`src/hooks.server.ts`](src/hooks.server.ts) — Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `itinerary-planner` — Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub (Travel, Navigation & Itineraries)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Time Zone API)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/timezone`

### Key Implementation Files

- **Map & Markers:** [`src/lib/components/MapWorkspace.svelte`](./src/lib/components/MapWorkspace.svelte)
- **Places, Routes & Geo Services:** [`src/lib/components/HeaderBar.svelte`](./src/lib/components/HeaderBar.svelte), [`src/lib/maps.ts`](./src/lib/maps.ts)
- **Backend API Proxy:** [`src/routes/api/timezone/+server.ts`](./src/routes/api/timezone/+server.ts)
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
