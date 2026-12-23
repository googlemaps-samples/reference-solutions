# Coding Agent Instructions — Lake Tahoe 3D Trail Explorer (SvelteKit)

## Modern Google Maps Platform APIs Used

This repository strictly uses current, non-deprecated Google Maps Platform APIs and Web Components:

- **Loader**: `@googlemaps/js-api-loader` v2 functional API (`setOptions()` + `importLibrary()`).
- **Photorealistic 3D Maps (`maps3d`)**: `Map3DElement` (`<gmp-map-3d>`), `Polyline3DElement` (using `path`, `strokeColor: 'rgb(255, 0, 0)'`, `altitudeMode: 'RELATIVE_TO_GROUND'`, `extruded: true`), `Marker3DInteractiveElement`, `Marker3DElement`, `PopoverElement`, and `flyCameraTo()`.
- **Marker Customization (`marker`)**: `PinElement` with `glyphText`, `background`, `borderColor`, `glyphColor`, and `scale`, appended directly via `marker.append(pin)`.
- **Places API (New)**:
  - Client: `PlaceAutocompleteElement` (`gmp-select` event -> `event.placePrediction.toPlace()` -> `place.fetchFields()`), `Place.searchByText()`, and `AutocompleteSuggestion.fetchAutocompleteSuggestions()`.
  - Server BFF: `https://places.googleapis.com/v1/places:searchText` and `https://places.googleapis.com/v1/places:autocomplete` with `X-Goog-FieldMask` and `X-Goog-Api-Key`.
- **Elevation API**: `ElevationService.getElevationAlongPath()`, `ElevationService.getElevationForLocations()`, and server BFF proxy to `https://maps.googleapis.com/maps/api/elevation/json`.
- **Usage Attribution**: `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` (and `internal-usage-attribution-ids="gmp_git_agentsamples_v1.0.0"`).

## Strict Zero-Deprecation Rules

Future coding agents modifying this codebase **MUST NEVER** introduce legacy or deprecated Google Maps Platform APIs or third-party wrappers:

- NEVER use `google.maps.Marker` — use `Marker3DInteractiveElement` / `Marker3DElement` (3D) or `AdvancedMarkerElement` (2D).
- NEVER use `PinElement.element` or `PinElement.glyph` — append `PinElement` directly and use `glyphText` / `glyphSrc`.
- NEVER use `Polyline3DElement.coordinates` — use `Polyline3DElement.path`.
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event — use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion`, and `Place`.
- NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use `Route.computeRoutes()` or the Routes API v2.
- NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` — use `setOptions()` and `importLibrary()`.
- NEVER install third-party Svelte map wrappers (`svelte-google-maps`, `@beyonk/svelte-google-maps`) or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- NEVER hardcode API keys or call `places.googleapis.com` / `maps.googleapis.com/maps/api/elevation` directly from browser `fetch()` without going through SvelteKit's `/api/*` BFF endpoints or the official Maps JS SDK libraries.
- NEVER touch `window` or `document` outside browser lifecycle hooks (`onMount` / `typeof window !== 'undefined'`).

## Key Implementation Files

- [`package.json`](package.json) — SvelteKit v3, Svelte v5, Vite v8, TypeScript, `#lib/*` subpath imports, and `@googlemaps/js-api-loader` v2 dependencies
- [`vite.config.ts`](vite.config.ts) — SvelteKit v3 Vite plugin config and `127.0.0.1` host binding
- [`src/env.ts`](src/env.ts) — SvelteKit v3 `defineEnvVars` schema for `PUBLIC_GOOGLE_MAPS_API_KEY` and optional `GOOGLE_MAPS_API_KEY`
- [`src/hooks.server.ts`](src/hooks.server.ts) — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)
- [`src/lib/types.ts`](src/lib/types.ts) — Shared TypeScript interfaces for chapters, elevation samples, and landmarks
- [`src/lib/trailData.ts`](src/lib/trailData.ts) — Lake Tahoe Emerald Bay / Rubicon Ridge trail path, camera presets, and metrics calculations
- [`src/lib/mapsClient.ts`](src/lib/mapsClient.ts) — `@googlemaps/js-api-loader` v2 setup and BFF-first + JS SDK fallback helpers
- [`src/lib/components/Map3DViewer.svelte`](src/lib/components/Map3DViewer.svelte) — `Map3DElement`, red 3D `Polyline3DElement`, `Marker3DInteractiveElement` pins, `PopoverElement`, and `flyCameraTo()`
- [`src/lib/components/ElevationProfile.svelte`](src/lib/components/ElevationProfile.svelte) — Interactive SVG elevation chart and trail metrics strip
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Main viewport-locked alpine explorer UI, tour controls, and landmark search
- [`src/routes/api/places/search/+server.ts`](src/routes/api/places/search/+server.ts) — BFF proxy for Places API (New) Text Search
- [`src/routes/api/places/autocomplete/+server.ts`](src/routes/api/places/autocomplete/+server.ts) — BFF proxy for Places API (New) Autocomplete
- [`src/routes/api/elevation/profile/+server.ts`](src/routes/api/elevation/profile/+server.ts) — BFF proxy for Elevation API path & point queries

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `3d-trail-explorer` — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (Advanced Spatial Analytics & 3D)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `elevation`, `maps3d`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/elevation/profile`, `/api/places/autocomplete`, `/api/places/search`

### Key Implementation Files

- **Map & Markers:** [`src/lib/components/Map3DViewer.svelte`](./src/lib/components/Map3DViewer.svelte)
- **Places, Routes & Geo Services:** [`src/lib/mapsClient.ts`](./src/lib/mapsClient.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Backend API Proxy:** [`src/routes/api/elevation/profile/+server.ts`](./src/routes/api/elevation/profile/+server.ts), [`src/routes/api/places/autocomplete/+server.ts`](./src/routes/api/places/autocomplete/+server.ts), [`src/routes/api/places/search/+server.ts`](./src/routes/api/places/search/+server.ts)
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
