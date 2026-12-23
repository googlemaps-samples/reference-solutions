# AGENTS.md — Angular Environmental Dashboard Engineering Guidelines

## Modern Google Maps Platform APIs Used

This repository uses **zero-deprecation** Google Maps Platform APIs and Angular 22 standalone primitives:

- **Maps JavaScript API (`@googlemaps/js-api-loader` v2 + `@angular/google-maps`)**:
  - `setOptions(...)` and `importLibrary('core' | 'maps' | 'marker' | 'places' | 'geocoding')`
  - `<google-map>` with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`
  - `<map-advanced-marker>` wrapping `AdvancedMarkerElement` + `PinElement` (`glyphText`, never deprecated `.element` or `.glyph`)
  - `<map-rectangle>` for Solar building bounding-box highlights
  - `google.maps.ImageMapType` on `map.overlayMapTypes` for WebGL-free `US_AQI` raster heatmap tiles
  - `google.maps.Geocoder` for map-click reverse geocoding
- **Places API (New)**:
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`
  - `Place.searchByText` (and server-side `places:searchText` proxy with `X-Goog-FieldMask`)
- **Environmental Web Services (proxied via `serve-dist.mjs`)**:
  - **Weather API**: `currentConditions:lookup` and `forecast/days:lookup`
  - **Air Quality API**: `currentConditions:lookup` and `mapTypes/US_AQI/heatmapTiles/{z}/{x}/{y}`
  - **Pollen API**: `forecast:lookup`
  - **Solar API**: `buildingInsights:findClosest`

## Key Implementation Files

- [package.json](package.json) — Angular 22 (`^22.3.x`), `@angular/google-maps`, `@googlemaps/js-api-loader` v2, TypeScript `~6.0.x`
- [serve-dist.mjs](serve-dist.mjs) — `127.0.0.1`-bound server providing `/env-config.js`, security headers, and `/api/*` BFF proxies
- [src/index.html](src/index.html) — Loads `/env-config.js` at runtime without hardcoding credentials
- [src/app/models/environmental.models.ts](src/app/models/environmental.models.ts) — Typed interfaces for all environmental API responses
- [src/app/services/google-maps-loader.service.ts](src/app/services/google-maps-loader.service.ts) — Dynamic `importLibrary` loader, `Place.searchByText`, `Geocoder`, `PinElement`, and `ImageMapType`
- [src/app/services/environmental-api.service.ts](src/app/services/environmental-api.service.ts) — Abortable client for `/api/*` endpoints
- [src/app/app.component.ts](src/app/app.component.ts) — Main dashboard component with `CUSTOM_ELEMENTS_SCHEMA`
- [src/app/app.component.html](src/app/app.component.html) — Viewport-locked split layout and environmental telemetry cards
- [src/app/app.component.css](src/app/app.component.css) — Desktop `100vh` split-screen shell and responsive mobile layout

## Strict Rules for Future Agents

NEVER introduce any of the following deprecated, disabled, or insecure patterns:

1. NEVER use `google.maps.Marker` or `<map-marker>` — always use `AdvancedMarkerElement` / `<map-advanced-marker>` with a valid `mapId`.
2. NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect` — always use `PlaceAutocompleteElement` (`gmp-select`), `Place.searchByText`, or `Place.searchNearby`.
3. NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — always use `Route.computeRoutes` or Routes API v2.
4. NEVER use `google.maps.visualization.HeatmapLayer`, `<map-heatmap-layer>`, or `google.maps.drawing`.
5. NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` — always use v2 `setOptions()` + `importLibrary()`.
6. NEVER use `PinElement.element` or `PinElement.glyph` — pass `PinElement` directly and use `glyphText` / `glyphSrc`.
7. NEVER hardcode `GOOGLE_MAPS_API_KEY` in source files, `environment.ts`, or `.env.example`.
8. NEVER call `places.googleapis.com` or `routes.googleapis.com` directly via browser `fetch()`.
9. NEVER remove `gmp_git_agentsamples_v1.0.0` usage attribution.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `environmental-dashboard` — Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard (Environmental & Civic Intelligence)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client + Local Server Proxy (`serve-dist.mjs`)
- **API Key Tier:** Billed Google Cloud key required (Air Quality API, Pollen API, Solar API)
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/air-quality/current`, `/api/air-quality/tiles`, `/api/air-quality/tiles`, `/api/places/search-text`, `/api/pollen/forecast`, `/api/solar/building-insights`, `/api/weather/current`, `/api/weather/forecast`
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.component.html`](./src/app/app.component.html), [`src/app/app.component.ts`](./src/app/app.component.ts), [`src/app/services/google-maps-loader.service.ts`](./src/app/services/google-maps-loader.service.ts)
- **Places, Routes & Geo Services:** [`src/app/services/environmental-api.service.ts`](./src/app/services/environmental-api.service.ts), [`src/app/services/google-maps-loader.service.ts`](./src/app/services/google-maps-loader.service.ts)
- **Backend API Proxy:** [`serve-dist.mjs`](./serve-dist.mjs)
- **App Entry & Config:** [`src/app/app.component.ts`](./src/app/app.component.ts)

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
