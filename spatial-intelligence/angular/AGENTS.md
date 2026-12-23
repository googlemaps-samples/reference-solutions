# AGENTS.md — Spatial Intelligence Angular Workbench

## Modern Google Maps Platform APIs & Conventions

This standalone Angular 22 application (`@angular/google-maps` + `@googlemaps/js-api-loader` v2) strictly enforces zero-deprecation Google Maps Platform engineering:

- **Loader:** `@googlemaps/js-api-loader` v2 functional API (`setOptions()` + `importLibrary()` for `core`, `maps`, `marker`, `places`, `elevation`).
- **Map & Attribution:** `@angular/google-maps` `<google-map>` configured with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Markers:** `AdvancedMarkerElement` via `<map-advanced-marker>` and `(mapClick)` (compatible with `v: 'weekly'`).
- **Places API (New):**
  - `PlaceAutocompleteElement` (`gmp-select` event -> `event.placePrediction.toPlace()` -> `place.fetchFields()`).
  - `Place.searchByText()` for live NYC civic reference hubs (no hardcoded place names/ratings/addresses).
- **Elevation API:** `ElevationService.getElevationForLocations()` for terrain elevation profiling across selected districts and Terra Draw polygons.
- **GeoJSON & Drawing:** Dedicated `google.maps.Data` layer for district polygons + **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter` with `isolatedData: true`) for interactive polygon study zones.
- **High-Density Visualization:** `GoogleMapsOverlay` (`@deck.gl/google-maps`) with `ScatterplotLayer` (`@deck.gl/layers`) and `HexagonLayer` (`@deck.gl/aggregation-layers`), guarded by `checkWebGL2Support()` so headless browsers emit zero console errors.

## Strict Prohibition on Legacy / Deprecated APIs

Future coding agents modifying this repository **MUST NEVER** introduce:
- `google.maps.Marker` or `@angular/google-maps` `<map-marker>`
- `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or `gmp-placeselect`
- `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / Routes API v2 if routing is added)
- `google.maps.drawing` (use Terra Draw) or `google.maps.visualization.HeatmapLayer` (use deck.gl)
- `@googlemaps/js-api-loader` v1 `new Loader(...).load()`
- `PinElement.element` / `PinElement.glyph`
- `@googlemaps/extended-component-library` (`<gmpx-*>`)
- Hardcoded API keys, `innerHTML` / `outerHTML` / `insertAdjacentHTML`, or binding servers to `0.0.0.0`

## Key Implementation Files

- `src/app/app.component.ts` — Main GIS workbench component, map initialization, GeoJSON Data layer, deck.gl overlay, Terra Draw integration, and signal-driven state
- `src/app/components/workbench-header.component.ts` — Header bar with basemap switcher, deck.gl/GeoJSON controls, and autocomplete jumper
- `src/app/components/place-autocomplete-jumper.component.ts` — Imperative `PlaceAutocompleteElement` wrapper (`gmp-select`)
- `src/app/components/analytics-sidebar.component.ts` — Analytical sidebar (Zone KPIs, Elevation Inspector, District Selector, Live Civic Hubs)
- `src/app/services/google-maps-loader.service.ts` — `@googlemaps/js-api-loader` v2 bootstrap service reading runtime `window.__ENV__`
- `src/app/services/gis-api.service.ts` — `Place.searchByText` and `ElevationService` wrappers
- `src/app/data/nyc-spatial-data.ts` — NYC District GeoJSON polygons, 2,400 deterministic sensor points, point-in-polygon & area utilities
- `src/app/utils/webgl-check.ts` — Headless-safe WebGL2 probe
- `serve-dist.mjs` — `127.0.0.1`-bound production server injecting `/env-config.js` from `.env`

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `spatial-intelligence` — Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics (Advanced Spatial Analytics & 3D)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `elevation`, `maps`, `marker`, `places`
- **Geo Libraries:** `deck.gl`, `terra-draw`
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.component.ts`](./src/app/app.component.ts)
- **Places, Routes & Geo Services:** [`src/app/components/analytics-sidebar.component.ts`](./src/app/components/analytics-sidebar.component.ts), [`src/app/components/place-autocomplete-jumper.component.ts`](./src/app/components/place-autocomplete-jumper.component.ts), [`src/app/services/gis-api.service.ts`](./src/app/services/gis-api.service.ts)
- **App Entry & Config:** [`serve-dist.mjs`](./serve-dist.mjs), [`src/app/app.component.ts`](./src/app/app.component.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit && node --check serve-dist.mjs
# Build
npm run build
# Serve (loopback 127.0.0.1)
node serve-dist.mjs --host 127.0.0.1 --port 4176
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
