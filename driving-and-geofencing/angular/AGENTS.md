# AGENTS.md — Angular Standalone Geofencing & Audit Router

This repository implements the **Field Workforce Geofenced Attendance & Site Audit Router** using **Angular 22 Standalone Components**, **`@angular/google-maps`**, **`@googlemaps/js-api-loader` v2**, and **Terra Draw**.

## Modern Google Maps Platform APIs Used

All Maps integrations in this project strictly adhere to the zero-deprecation standard:

- **Dynamic Library Loader:** `@googlemaps/js-api-loader` v2 functional API (`setOptions()` + `importLibrary()`).
- **Interactive 2D Vector Map:** `@angular/google-maps` `GoogleMap` (`<google-map>`) configured with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Markers & Pins:** `@angular/google-maps` `MapAdvancedMarker` (`<map-advanced-marker>`) backed by `google.maps.marker.AdvancedMarkerElement` and `google.maps.marker.PinElement` (`glyphText`, never deprecated `glyph` or `.element`).
- **Geofence Containment:** `google.maps.geometry.poly.containsLocation()` (`importLibrary('geometry')`) against `MapPolygon` (`<map-polygon>`) and Terra Draw GeoJSON polygons.
- **Interactive Geofence Drawing:** `TerraDraw` + `TerraDrawGoogleMapsAdapter` (`terra-draw` and `terra-draw-google-maps-adapter`) with `TerraDrawPolygonMode` and `TerraDrawSelectMode`.
- **Reverse Geocoding:** `google.maps.Geocoder` (`importLibrary('geocoding')`) via `geocoder.geocode({ location })`.
- **Live Site Discovery:** `google.maps.places.Place.searchByText()` (`importLibrary('places')`) with explicit `fields` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Optimized Multi-Stop Routing:** `google.maps.routes.Route.computeRoutes()` (`importLibrary('routes')`) with `optimizeWaypointOrder: true`, `travelMode: 'DRIVING'`, `routingPreference: 'TRAFFIC_AWARE'`, and `MapPolyline` (`<map-polyline>`).

## Strict Prohibitions for Future Agents

NEVER introduce any legacy, deprecated, or banned Google Maps Platform APIs or packages:

- NEVER use `google.maps.Marker` or `<map-marker>` (`MapMarker`).
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the `gmp-placeselect` event.
- NEVER use `google.maps.DirectionsService`, `DirectionsRenderer`, `<map-directions-renderer>`, `MapDirectionsService`, or `google.maps.DistanceMatrixService`.
- NEVER use `google.maps.drawing` or `google.maps.visualization.HeatmapLayer` (`<map-heatmap-layer>`).
- NEVER use `@googlemaps/extended-component-library` (`<gmpx-*>`), `google-map-react`, `@react-google-maps/api`, or `@googlemaps/js-api-loader` v1 `new Loader()`.
- NEVER hardcode `GOOGLE_MAPS_API_KEY` in source files, `environment.ts`, or `.env.example`. Always inject it at runtime via `/env-config.js` served by [`serve-dist.mjs`](serve-dist.mjs).
- NEVER call `places.googleapis.com`, `routes.googleapis.com`, or `geocode.googleapis.com` directly from browser `fetch()`.

## Key Implementation Files

- [`src/app/app.ts`](src/app/app.ts) — Root Angular 22 standalone component coordinating signals, Terra Draw lifecycle, and `@angular/google-maps` overlays.
- [`src/app/app.html`](src/app/app.html) — Split-screen header, Operations Sidebar (3 cards), floating `#terra-draw-toolbar`, and `<google-map>` canvas.
- [`src/app/app.css`](src/app/app.css) — Viewport-locked layout and responsive mobile styles.
- [`src/app/services/google-maps-loader.service.ts`](src/app/services/google-maps-loader.service.ts) — `@googlemaps/js-api-loader` v2 initialization using runtime `window.__ENV__.GOOGLE_MAPS_API_KEY`.
- [`src/app/services/workforce-maps.service.ts`](src/app/services/workforce-maps.service.ts) — `Geocoder`, `Place.searchByText`, `Route.computeRoutes`, and `geometry.poly.containsLocation` wrappers.
- [`src/app/data/austin-seed.data.ts`](src/app/data/austin-seed.data.ts) — Pre-seeded Austin geofence polygons and simulated worker GPS presets.
- [`src/app/models/workforce.models.ts`](src/app/models/workforce.models.ts) — Shared TypeScript interfaces and types.
- [`serve-dist.mjs`](serve-dist.mjs) — Loopback (`127.0.0.1`) static server with `/env-config.js` runtime API key injection and security headers.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `driving-and-geofencing` — Field Workforce Geofenced Attendance & Site Audit Router (Logistics, Dispatch & Tracking)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `terra-draw`
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.html`](./src/app/app.html), [`src/app/app.ts`](./src/app/app.ts)
- **Places, Routes & Geo Services:** [`src/app/services/workforce-maps.service.ts`](./src/app/services/workforce-maps.service.ts)
- **App Entry & Config:** [`serve-dist.mjs`](./serve-dist.mjs)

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
