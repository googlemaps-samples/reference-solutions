# AGENTS.md — Angular Standalone Implementation Guide

This repository implements the **Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router** (`complete-heatmap`) using **Angular 22 Standalone Components**, **`@angular/google-maps`**, **`@googlemaps/js-api-loader` v2**, and **deck.gl**.

## Modern Google Maps Platform APIs Used

- **Maps JS Loader (`@googlemaps/js-api-loader` v2)**: `setOptions()` + `importLibrary()` (`core`, `maps`, `marker`, `places`, `routes`, `geocoding`, `elevation`, `geometry`)
- **Vector Map & Attribution**: `<google-map>` (`@angular/google-maps`) with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`
- **Markers**: `<map-advanced-marker>` (`AdvancedMarkerElement`) + `PinElement` with `glyphText`
- **Heatmap**: `@deck.gl/aggregation-layers` `HeatmapLayer` + `@deck.gl/google-maps` `GoogleMapsOverlay` (with graceful 2D Canvas fallback when WebGL2 is unavailable)
- **Places API (New)**: `Place.searchByText` (`importLibrary('places')`)
- **Routes API**: `Route.computeRoutes` (`importLibrary('routes')`) with explicit `fields` mask and `via: true` perimeter waypoints
- **Geocoding & Elevation**: `Geocoder` (`importLibrary('geocoding')`) and `ElevationService` (`importLibrary('elevation')`)
- **Geometry**: `google.maps.geometry.poly.containsLocation` & `isLocationOnEdge` (`importLibrary('geometry')`)
- **Weather API**: `https://weather.googleapis.com/v1/currentConditions:lookup`

## Key Implementation Files

- [`package.json`](package.json) — Angular 22, `@angular/google-maps`, deck.gl 9.4, `@googlemaps/js-api-loader` v2, TypeScript 6.0
- [`angular.json`](angular.json) — `@angular/build:application` build config
- [`serve-dist.mjs`](serve-dist.mjs) — Loopback-only (`127.0.0.1`) static server serving `dist/` and runtime `/env-config.js` from `.env`
- [`src/index.html`](src/index.html) — Loads `/env-config.js` before Angular bootstrap
- [`src/app/models/hazard.models.ts`](src/app/models/hazard.models.ts) — Domain interfaces
- [`src/app/data/miami-hazard-seed.ts`](src/app/data/miami-hazard-seed.ts) — Miami flood-hazard zone polygons & simulated incident telemetry seed points
- [`src/app/services/gmp-loader.service.ts`](src/app/services/gmp-loader.service.ts) — Dynamic Maps JS `importLibrary()` loader
- [`src/app/services/hazard-api.service.ts`](src/app/services/hazard-api.service.ts) — Geocoding, Elevation, Weather, Places Search, and Flood-Bypass Routing
- [`src/app/app.component.ts`](src/app/app.component.ts) — Standalone root component, map lifecycle, deck.gl overlay & 2D fallback
- [`src/app/app.component.html`](src/app/app.component.html) — Split-screen UI template

## Strict Zero-Deprecation & Security Rules for Future Agents

1. **NEVER introduce deprecated GMP APIs**:
   - NEVER use `google.maps.Marker` or `<map-marker>` (use `<map-advanced-marker>` / `AdvancedMarkerElement` with `mapId`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` with `gmp-select`, `Place.searchByText`, `Place.searchNearby`, or `AutocompleteSuggestion`).
   - NEVER listen to retired `gmp-placeselect` (use `gmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` (use `setOptions()` + `importLibrary()`).
   - NEVER access `PinElement.element` or `PinElement.glyph` (pass `PinElement` directly and use `glyphText` / `glyphSrc`).
   - NEVER install `@gmpx-*` (`@googlemaps/extended-component-library`).
2. **Preserve `gmp_git_agentsamples_v1.0.0`** in `internalUsageAttributionIds`.
3. **Never hardcode `GOOGLE_MAPS_API_KEY`** in source files or `.env.example`; keep it loaded via `/env-config.js` in `serve-dist.mjs` bound strictly to `127.0.0.1`.
4. **Never use `innerHTML` / `outerHTML` / `document.write` / `insertAdjacentHTML`**; keep all rendering declarative in Angular templates.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `complete-heatmap` — Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router (Environmental & Civic Intelligence)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client JS SDK + Browser CORS REST
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `elevation`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `deck.gl`
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.component.html`](./src/app/app.component.html), [`src/app/app.component.ts`](./src/app/app.component.ts)
- **Places, Routes & Geo Services:** [`src/app/services/hazard-api.service.ts`](./src/app/services/hazard-api.service.ts)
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
