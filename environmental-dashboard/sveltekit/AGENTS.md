# AGENTS.md — Coding Agent Guardrails

This repository is a standalone **SvelteKit 3 + Svelte 5 + TypeScript** implementation of the **Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard**.

## Modern Google Maps Platform APIs Used

- **Maps JS Loader (`@googlemaps/js-api-loader` v2):** Uses `setOptions()` and `importLibrary()` exclusively inside `onMount` so SSR never accesses browser globals.
- **Usage Attribution:** Every `google.maps.Map` instance sets `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Map & Markers:** `google.maps.Map` (`mapId: 'DEMO_MAP_ID'`), `AdvancedMarkerElement`, `PinElement` (passing `PinElement` directly without `.element` or `.glyph`), `Rectangle`, and `ImageMapType`.
- **Places & Geocoding:** `PlaceAutocompleteElement` (listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields()`), `Geocoder` (`importLibrary('geocoding')`), and server-side Places API (New) `places:searchText` with `X-Goog-FieldMask`.
- **Environmental REST APIs (via `/api/*` BFF endpoints):** Weather API (`currentConditions:lookup`, `forecast/days:lookup`), Air Quality API (`currentConditions:lookup`, `mapTypes/US_AQI/heatmapTiles`), Pollen API (`forecast:lookup`), and Solar API (`buildingInsights:findClosest`).
- **Routing Policy:** If adding routing in future extensions, use `Route.computeRoutes` (`importLibrary('routes')`) or Routes API v2 (`routes.googleapis.com/directions/v2:computeRoutes`).

## Key Implementation Files

- `vite.config.ts` — SvelteKit 3 plugin and adapter configuration (`svelte.config.js` is not used in SvelteKit 3)
- `src/env.ts` — Defines `PUBLIC_GOOGLE_MAPS_API_KEY` via `defineEnvVars` (`public: true, static: false`) for `$app/env/public`
- `src/hooks.server.ts` — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)
- `src/lib/server/gmp.ts` — Shared server proxy helper reading `PUBLIC_GOOGLE_MAPS_API_KEY` from `$app/env/public`
- `src/routes/api/places/search-text/+server.ts` — Server proxy for `places:searchText`
- `src/routes/api/weather/current/+server.ts` — Server proxy for Weather `currentConditions:lookup`
- `src/routes/api/weather/forecast/+server.ts` — Server proxy for Weather `forecast/days:lookup`
- `src/routes/api/air-quality/current/+server.ts` — Server proxy for Air Quality `currentConditions:lookup`
- `src/routes/api/air-quality/tiles/+server.ts` — Server proxy for Air Quality `heatmapTiles` PNGs
- `src/routes/api/pollen/forecast/+server.ts` — Server proxy for Pollen `forecast:lookup`
- `src/routes/api/solar/building-insights/+server.ts` — Server proxy for Solar `buildingInsights:findClosest`
- `src/lib/components/MapCanvas.svelte` — Client-side Maps JS API v2 integration (imported via `#lib/components/...`)
- `src/lib/components/HeaderBar.svelte` — Top bar controls and `PlaceAutocompleteElement` host
- `src/lib/components/EnvironmentalSidebar.svelte` — Telemetry cards
- `src/routes/+page.svelte` — Root page orchestrating Phoenix seed and live API fetching

## Hard Prohibitions for Future Agents

NEVER introduce deprecated or banned Google Maps Platform APIs or patterns:
- NEVER use `google.maps.Marker` (use `AdvancedMarkerElement` + `PinElement`).
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` with `gmp-select`, `Place`, or `AutocompleteSuggestion`).
- NEVER listen to `gmp-placeselect` (use `gmp-select`).
- NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / Routes API v2).
- NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
- NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()`.
- NEVER use `PinElement.element` or `PinElement.glyph`.
- NEVER install `svelte-google-maps`, `@beyonk/svelte-google-maps`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- NEVER hardcode API keys anywhere in source files or `.env.example`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `environmental-dashboard` — Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard (Environmental & Civic Intelligence)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Air Quality API, Pollen API, Solar API)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/air-quality/current`, `/api/air-quality/tiles`, `/api/places/search-text`, `/api/pollen/forecast`, `/api/solar/building-insights`, `/api/weather/current`, `/api/weather/forecast`

### Key Implementation Files

- **Map & Markers:** [`src/lib/components/MapCanvas.svelte`](./src/lib/components/MapCanvas.svelte)
- **Places, Routes & Geo Services:** [`src/lib/components/MapCanvas.svelte`](./src/lib/components/MapCanvas.svelte), [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Backend API Proxy:** [`src/routes/api/air-quality/current/+server.ts`](./src/routes/api/air-quality/current/+server.ts), [`src/routes/api/air-quality/tiles/+server.ts`](./src/routes/api/air-quality/tiles/+server.ts), [`src/routes/api/places/search-text/+server.ts`](./src/routes/api/places/search-text/+server.ts), [`src/routes/api/pollen/forecast/+server.ts`](./src/routes/api/pollen/forecast/+server.ts), [`src/routes/api/solar/building-insights/+server.ts`](./src/routes/api/solar/building-insights/+server.ts), [`src/routes/api/weather/current/+server.ts`](./src/routes/api/weather/current/+server.ts), [`src/routes/api/weather/forecast/+server.ts`](./src/routes/api/weather/forecast/+server.ts)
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
