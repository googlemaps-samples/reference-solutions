# Agent Guidelines — Seattle EV & Roadside Dispatch (`angular`)

This standalone repository implements **On-Demand Local Services & EV Roadside Dispatch** using **Angular Standalone Components + TypeScript (`@angular/google-maps`)** and strictly modern, non-deprecated Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **Loader:** `@googlemaps/js-api-loader` v2 (`setOptions()` + parallel `importLibrary()` for `maps`, `marker`, `places`, `routes`, `geocoding`, `core`)
- **Attribution ID:** `gmp_git_agentsamples_v1.0.0` passed via `internalUsageAttributionIds` on `MapOptions`, `Place.searchNearby`, `Place.searchByText`, `PlaceAutocompleteElement`, `RouteMatrix.computeRouteMatrix`, and `Route.computeRoutes`
- **Map & Markers:** `@angular/google-maps` `GoogleMap` (`mapId: 'DEMO_MAP_ID'`), `MapAdvancedMarker` (`AdvancedMarkerElement`, `PinElement` with `glyphText`), `MapCircle`, `MapPolyline`, `MapInfoWindow`
- **Places API (New):** `PlaceAutocompleteElement` (`gmp-select` event + `event.placePrediction.toPlace()` + `place.fetchFields()`), `Place.searchNearby`, `Place.searchByText`, `evChargeOptions`, `regularOpeningHours`
- **Routes API:** `RouteMatrix.computeRouteMatrix` (ETA sorting) and `Route.computeRoutes` (dispatch polyline, viewport, and `legs[0].steps`)
- **Geocoding API:** `Geocoder` reverse geocoding on driver pin drag, map click, or map recenter

## Key Implementation Files

- [`package.json`](package.json) — Angular 22+, `@angular/google-maps`, `@googlemaps/js-api-loader` v2, and TypeScript 6 dependencies
- [`angular.json`](angular.json) — Angular application build configuration (`@angular/build:application`)
- [`serve-dist.mjs`](serve-dist.mjs) — Loopback-only (`127.0.0.1`) static server injecting `.env` `GOOGLE_MAPS_API_KEY` at `/env-config.js` with `nosniff` and `SAMEORIGIN` headers
- [`src/index.html`](src/index.html) — Loads runtime `env-config.js` without third-party CDN scripts
- [`src/app/models/dispatch.models.ts`](src/app/models/dispatch.models.ts) — Typed dispatch domain models (`ServiceProvider`, `ActiveRouteInfo`, `EvConnectorBadge`)
- [`src/app/services/google-maps-dispatch.service.ts`](src/app/services/google-maps-dispatch.service.ts) — Google Maps Platform service wrapper (`searchNearby`, `computeRouteMatrix`, `computeRoutes`, `Geocoder`)
- [`src/app/app.component.ts`](src/app/app.component.ts) — Standalone root component with `CUSTOM_ELEMENTS_SCHEMA` and Signals state
- [`src/app/app.component.html`](src/app/app.component.html) — Viewport-locked split-screen dispatch dashboard template
- [`src/app/app.component.css`](src/app/app.component.css) — Full-viewport split layout and responsive mobile styles

## Strict Rules for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
   - NEVER use `google.maps.Marker` or `<map-marker>` -> use `MapAdvancedMarker` (`AdvancedMarkerElement`) with `mapId: 'DEMO_MAP_ID'`.
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` -> use `PlaceAutocompleteElement`, `Place.searchNearby`, `Place.searchByText`, or `AutocompleteSuggestion`.
   - NEVER listen to `gmp-placeselect` -> always listen to `gmp-select`.
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` -> use `Route.computeRoutes` and `RouteMatrix.computeRouteMatrix`.
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()`.
   - NEVER use `PinElement.element` or `PinElement.glyph` -> pass `PinElement` directly and configure `glyphText` / `glyphSrc`.
   - NEVER call beta-only `place.isOpen()` or `gmp-click` when loading the `weekly` channel; evaluate `regularOpeningHours.periods` and use `(mapClick)` (`'click'`).
2. **NEVER use banned wrapper packages** (`@googlemaps/extended-component-library` / `<gmpx-*>`, etc.).
3. **NEVER call `places.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com/maps/api/geocode` via browser `fetch()`** (CORS-blocked); always use the official Maps JS SDK libraries.
4. **NEVER hardcode API keys** in source files, `public/env-config.js`, or `.env.example`.
5. **NEVER bind servers to `0.0.0.0`**; always bind strictly to `127.0.0.1`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ev-charging-map-and-dispatch` — On-Demand Local Services & EV Roadside Dispatch (Local Discovery & Storefronts)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.component.html`](./src/app/app.component.html)
- **Places, Routes & Geo Services:** [`src/app/app.component.ts`](./src/app/app.component.ts), [`src/app/services/google-maps-dispatch.service.ts`](./src/app/services/google-maps-dispatch.service.ts)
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
