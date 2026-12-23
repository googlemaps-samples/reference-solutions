# AGENTS.md — Coding Agent Guidelines (`sveltekit`)

## Modern Google Maps Platform APIs Used

This standalone SvelteKit 3 + TypeScript application strictly uses modern, non-deprecated Google Maps Platform APIs and libraries:

- **Loader:** `@googlemaps/js-api-loader` v2 (`setOptions()` + `importLibrary()`)
- **2D Map & InfoWindow:** `google.maps.Map` (`importLibrary('maps')`) with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`
- **Markers & Pins:** `AdvancedMarkerElement` & `PinElement` (`importLibrary('marker')`) using `PinElementOptions.glyphText` directly
- **Places (New):** `Place.searchByText` & `PlaceAutocompleteElement` (`importLibrary('places')`) listening to `'gmp-select'` + `event.placePrediction.toPlace()` + `place.fetchFields()`
- **Routes (New):** `Route.computeRoutes` (`importLibrary('routes')`) with `optimizeWaypointOrder: true`, `routingPreference: 'TRAFFIC_AWARE'`, explicit `fields` mask, and `route.createPolylines()`
- **Geocoding & Geometry:** `Geocoder` (`importLibrary('geocoding')`) for reverse geocoding and `google.maps.geometry.poly.containsLocation` (`importLibrary('geometry')`) for polygon containment
- **Polygon Drawing:** `terra-draw` (`TerraDraw`, `TerraDrawPolygonMode`, `TerraDrawSelectMode`) + `terra-draw-google-maps-adapter` (`TerraDrawGoogleMapsAdapter`)

## Key Implementation Files

- [vite.config.ts](vite.config.ts) — SvelteKit 3 Vite plugin config (`sveltekit({ adapter: adapter() })`) and `127.0.0.1` server/preview binding
- [src/app.html](src/app.html) — HTML document shell
- [src/app.css](src/app.css) — Viewport-locked split-screen layout and operational styling
- [src/env.ts](src/env.ts) — Dynamic public `PUBLIC_GOOGLE_MAPS_API_KEY` declaration (`defineEnvVars`) for `$app/env/public`
- [src/hooks.server.ts](src/hooks.server.ts) — Server hook adding `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`
- [src/lib/austinData.ts](src/lib/austinData.ts) — Pre-seeded Austin geofence polygons, worker GPS presets, TypeScript interfaces, and formatting utilities
- [src/routes/+layout.svelte](src/routes/+layout.svelte) — Svelte 5 root layout
- [src/routes/+page.svelte](src/routes/+page.svelte) — Main interactive geofencing, Terra Draw, reverse geocoding, Places search/autocomplete, and Route optimization workspace

## Mandatory Zero-Deprecation Rules for Future Edits

NEVER introduce any of the following legacy/disabled APIs or insecure patterns:

1. NEVER use `google.maps.Marker` (use `AdvancedMarkerElement`).
2. NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` with `'gmp-select'`, `Place.searchByText`, or `AutocompleteSuggestion`).
3. NEVER listen to retired `gmp-placeselect` (use `gmp-select`).
4. NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`).
5. NEVER use `google.maps.drawing` or `google.maps.visualization.HeatmapLayer` (use Terra Draw for drawing).
6. NEVER use `@googlemaps/js-api-loader` v1 `new Loader().load()` or third-party Svelte wrappers (`svelte-google-maps`, `@beyonk/svelte-google-maps`).
7. NEVER use `PinElement.element` or `PinElement.glyph` (pass `PinElement` directly and use `glyphText`).
8. NEVER use `svelte.config.js` or `$lib` imports in SvelteKit 3 (pass config in `vite.config.ts` and use relative imports).
9. NEVER use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`; build DOM nodes with `document.createElement()` and `textContent`.
10. NEVER hardcode API keys; always read `PUBLIC_GOOGLE_MAPS_API_KEY` dynamically via `$app/env/public` (`src/env.ts`) inside `onMount`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `driving-and-geofencing` — Field Workforce Geofenced Attendance & Site Audit Router (Logistics, Dispatch & Tracking)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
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
