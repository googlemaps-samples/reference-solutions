# AGENTS.md — SvelteKit Ridesharing & Live Driver Tracking

## Modern Google Maps Platform APIs Used

This standalone SvelteKit v3 + Svelte 5 + TypeScript application exclusively uses modern, zero-deprecation Google Maps Platform APIs:

- **Maps JavaScript API Loader v2**: `setOptions()` and `importLibrary()` from `@googlemaps/js-api-loader` (`core`, `maps`, `marker`, `places`, `routes`, `geometry`).
- **2D Vector Map & Markers**: `google.maps.Map` with `mapId: 'DEMO_MAP_ID'`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`, and `google.maps.marker.AdvancedMarkerElement` (built with `document.createElement` / `document.createElementNS`, zero `innerHTML`).
- **Places API (New)**: Native `PlaceAutocompleteElement` listening to `gmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`), `Place.searchByText`, and server-side `https://places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`.
- **Routes API v2**:
  - `https://routes.googleapis.com/directions/v2:computeRoutes` (`TRAFFIC_AWARE_OPTIMAL`, `FUEL_EFFICIENT`, `FUEL_CONSUMPTION`, `X-Goog-FieldMask`)
  - `https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` (`X-Goog-FieldMask`)
  - `google.maps.routes.Route.computeRoutes` client fallback
- **Geometry Library**: `encoding.decodePath`, `spherical.computeDistanceBetween`, `spherical.computeHeading`, and `spherical.interpolate`.

## Key Implementation Files

- [`vite.config.ts`](vite.config.ts) — SvelteKit v3 Vite plugin configuration with `@sveltejs/adapter-auto`.
- [`src/hooks.server.ts`](src/hooks.server.ts) — Server hook injecting `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`.
- [`src/app.css`](src/app.css) — Viewport-locked split-screen layout and responsive styling (`min-height: 560px` on map canvas).
- [`src/lib/types.ts`](src/lib/types.ts) — TypeScript models for resolved places, routes, candidate drivers, and fare estimates.
- [`src/lib/rideshare.ts`](src/lib/rideshare.ts) — Fare formulas, eco fuel/kWh/CO2 calculations, duration formatters, and Los Angeles candidate driver fleet.
- [`src/lib/map-markers.ts`](src/lib/map-markers.ts) — Safe DOM builders for `AdvancedMarkerElement` pins and rotating active driver markers.
- [`src/env.ts`](src/env.ts) & [`src/lib/server/gmp.ts`](src/lib/server/gmp.ts) — Dynamic public env var definition (`$app/env/public`) and server coordinate validator.
- [`src/routes/api/places/search/+server.ts`](src/routes/api/places/search/+server.ts) — Places Text Search (New) BFF endpoint.
- [`src/routes/api/routes/compute/+server.ts`](src/routes/api/routes/compute/+server.ts) — Routes `computeRoutes` BFF endpoint.
- [`src/routes/api/routes/matrix/+server.ts`](src/routes/api/routes/matrix/+server.ts) — Routes `computeRouteMatrix` BFF endpoint.
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — SSR-safe (`onMount`) interactive map, Places Autocomplete widgets, route comparison, fare estimator, and live driver animation.

## Strict Zero-Deprecation Mandate for Future Agents

**NEVER** introduce any deprecated, legacy, or disabled Google Maps Platform APIs or banned wrappers into this project:

- NEVER use `google.maps.Marker` (use `AdvancedMarkerElement`).
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement`, `Place.searchByText`, or `AutocompleteSuggestion`).
- NEVER listen to retired `gmp-placeselect` (use `gmp-select`).
- NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use Routes API v2 or `Route.computeRoutes`).
- NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` (use `setOptions` + `importLibrary`).
- NEVER use `PinElement.element` or `PinElement.glyph`.
- NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
- NEVER install `@googlemaps/extended-component-library` (`<gmpx-*>`), `svelte-google-maps`, `@beyonk/svelte-google-maps`, or `svelte-map-google`.
- NEVER call `googleapis.com` REST endpoints directly from browser `fetch()`; route REST calls through `src/routes/api/.../+server.ts`.
- NEVER hardcode API keys or use `innerHTML` / `outerHTML` / `insertAdjacentHTML`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ridesharing-and-tracker` — Rideshare Booking, Fare Estimator & Live Driver Tracking (Logistics, Dispatch & Tracking)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Backend API Proxy:** [`src/routes/api/places/search/+server.ts`](./src/routes/api/places/search/+server.ts), [`src/routes/api/routes/compute/+server.ts`](./src/routes/api/routes/compute/+server.ts), [`src/routes/api/routes/matrix/+server.ts`](./src/routes/api/routes/matrix/+server.ts)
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
