# AGENTS.md — Coding Agent Instructions for `complete-heatmap/sveltekit`

This standalone repository implements the **Miami Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router** using **SvelteKit 3 + Svelte 5 + TypeScript**.

## Modern Google Maps Platform APIs Used

All map, marker, place, routing, geocoding, elevation, geometry, and weather integrations strictly use current, non-deprecated Google Maps Platform APIs:

- **Loader:** `@googlemaps/js-api-loader` v2 (`setOptions()` + `importLibrary()`) inside Svelte `onMount`.
- **Attribution ID:** `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` set on `MapOptions`, `PlaceAutocompleteElement`, `SearchByTextRequest`, and `ComputeRoutesRequest`.
- **Map & Vector Overlays:** `google.maps.Map` with `mapId: 'DEMO_MAP_ID'`, `Polygon`, `Polyline`, `InfoWindow`, `Circle` (WebGL2 fallback), and `geometry.poly` (`containsLocation`, `isLocationOnEdge`).
- **Heatmap Layer:** `HeatmapLayer` (`@deck.gl/aggregation-layers`) via `GoogleMapsOverlay` (`@deck.gl/google-maps`) with graceful WebGL2 availability detection and 2D fallback.
- **Markers:** `AdvancedMarkerElement` and `PinElement` (`glyphText`, `background`, `borderColor`, `glyphColor`, appended directly via `marker.append(pin)`).
- **Places API (New):** `Place.searchByText` with explicit `fields` mask, and `PlaceAutocompleteElement` listening to `gmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`).
- **Routes API:** `Route.computeRoutes` with explicit `fields` mask, `createPolylines()`, and `via: true` intermediate perimeter bypass waypoints.
- **Geocoding & Elevation:** `Geocoder.geocode({ location })` and `ElevationService.getElevationForLocations({ locations })`.
- **Weather API:** `https://weather.googleapis.com/v1/currentConditions:lookup`.

## Key Implementation Files

- `package.json` — Latest SvelteKit 3, Svelte 5, Vite 8, TypeScript, `@googlemaps/js-api-loader` v2, `@deck.gl/*`, and `@types/google.maps`
- `vite.config.ts` — SvelteKit 3 Vite plugin (`sveltekit({ adapter: adapter() })`) bound to `127.0.0.1`
- `tsconfig.json` — Extends `$app/tsconfig` with strict TypeScript checking
- `src/app.html` — Root HTML document shell (zero unpinned third-party CDN scripts)
- `src/app.css` — Viewport-locked split-screen dashboard layout (`height: 100vh; overflow: hidden`)
- `src/env.ts` — SvelteKit 3 `defineEnvVars` declaration exposing `PUBLIC_GOOGLE_MAPS_API_KEY` via `$app/env/public` (`static: false`)
- `src/routes/+layout.svelte` — Root Svelte 5 layout importing `../app.css`
- `src/routes/+page.svelte` — Main interactive dashboard, `onMount` Google Maps + deck.gl initialization, `$app/env/public` key loading, and reactive UI controls
- `src/lib/mapsClient.ts` — Strongly typed Google Maps Platform API wrappers
- `src/lib/geoUtils.ts` — `geometry.poly` polygon intersection checks and bypass waypoint generation
- `src/lib/miamiData.ts` — Miami flood-hazard polygon definitions and seed storm/flooding incidents
- `src/lib/types.ts` — Shared TypeScript interfaces

## Non-Negotiable Rules for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
   - NEVER use `google.maps.Marker` (use `AdvancedMarkerElement` + `PinElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` with `gmp-select`, `Place.searchByText`, `Place.searchNearby`).
   - NEVER listen to retired `gmp-placeselect` (always use `gmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing` (use `@deck.gl/aggregation-layers` `HeatmapLayer` via `GoogleMapsOverlay`).
   - NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` (always use `setOptions` + `importLibrary`).
   - NEVER use `PinElement.element` or `PinElement.glyph` (pass `PinElement` to `marker.append(pin)` and use `glyphText` / `glyphSrc`).
   - NEVER call `place.isOpen()` when using the default `weekly` channel (inspect `regularOpeningHours?.weekdayDescriptions` instead).
   - NEVER install legacy Svelte wrappers (`svelte-google-maps`, `@beyonk/svelte-google-maps`, `@googlemaps/extended-component-library`).
2. **Security & SSR Hygiene:**
   - NEVER hardcode API keys anywhere in source code or `.env.example`. Always read `PUBLIC_GOOGLE_MAPS_API_KEY` via `$app/env/public` (declared in `src/env.ts`).
   - NEVER touch `window` or `document` outside `onMount` or browser event handlers.
   - NEVER use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`. Build DOM nodes safely via `document.createElement()` and `textContent`.
   - NEVER configure SvelteKit 2's removed `svelte.config.js` or `$lib` alias unless explicitly configured; SvelteKit 3 configures adapters in `vite.config.ts`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `complete-heatmap` — Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router (Environmental & Civic Intelligence)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Client JS SDK + Browser CORS REST
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `elevation`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `deck.gl`

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/lib/mapsClient.ts`](./src/lib/mapsClient.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **App Entry & Config:** [`src/routes/+page.svelte`](./src/routes/+page.svelte), [`vite.config.ts`](./vite.config.ts)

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
