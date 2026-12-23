# Coding Agent Guidelines (`sveltekit` Real Estate Sample)

This project is a standalone **SvelteKit 3 + Svelte 5 + TypeScript** implementation of the **Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer** in San Francisco.

## Modern Google Maps Platform APIs Used

- **Maps JS API Loader v2:** `@googlemaps/js-api-loader` functional `setOptions()` + parallel `importLibrary()` calls (`maps`, `core`, `marker`, `places`, `routes`, `streetView`, `geometry`, `geocoding`).
- **Vector Map & Attribution:** `google.maps.Map` initialized with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Markers & Clustering:** `google.maps.marker.AdvancedMarkerElement` with DOM-constructed price-pill elements (`document.createElement` + `textContent`) and `@googlemaps/markerclusterer` (`MarkerClusterer`).
- **Places API (New):** `PlaceAutocompleteElement` listening to `'gmp-select'` (`event.placePrediction.toPlace().fetchFields(...)`), `AutocompleteSuggestion.fetchAutocompleteSuggestions` with `AutocompleteSessionToken`, `Place.searchByText`, and `Place.searchNearby`.
- **Routes API:** `RouteMatrix.computeRouteMatrix` for `DRIVING` (`TRAFFIC_AWARE`) and `TRANSIT`, with `Route.computeRoutes` fallback and route polyline rendering.
- **Street View & Geometry:** `StreetViewPanorama`, `google.maps.Polygon` for cadastral parcel outlines, and `google.maps.geometry.poly.containsLocation` + `spherical.computeDistanceBetween`.
- **Drawing:** `terra-draw` + `terra-draw-google-maps-adapter` (`TerraDrawGoogleMapsAdapter`).

## Key Implementation Files

- [package.json](package.json) — Dependencies (`@sveltejs/kit@^3`, `svelte@^5`, `vite@^8`, `@googlemaps/js-api-loader@^2`, `@googlemaps/markerclusterer`, `terra-draw`, `terra-draw-google-maps-adapter`) and `#lib/*` subpath imports.
- [vite.config.ts](vite.config.ts) — SvelteKit 3 Vite plugin configuration (`adapter-auto`, `vitePreprocess`, `127.0.0.1` binding).
- [tsconfig.json](tsconfig.json) — Extends `$app/tsconfig` with `@sveltejs/ts-content-mapper` and `google.maps` types.
- [src/env.ts](src/env.ts) — Dynamic public `PUBLIC_GOOGLE_MAPS_API_KEY` definition (`$app/env/public`).
- [src/hooks.server.ts](src/hooks.server.ts) — Enforces `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`.
- [src/lib/maps/gmpLoader.ts](src/lib/maps/gmpLoader.ts) — Client-only Maps JS library loader singleton.
- [src/lib/maps/placesAndRoutes.ts](src/lib/maps/placesAndRoutes.ts) — Places API (New) nearby/text search and Routes API commute matrix/route computation.
- [src/lib/data/sfProperties.ts](src/lib/data/sfProperties.ts) — Curated San Francisco property catalog with parcel metadata and `parcelBoundary` polygons.
- [src/lib/components/TopFilterBar.svelte](src/lib/components/TopFilterBar.svelte) — `PlaceAutocompleteElement` search and listing filters.
- [src/lib/components/PropertyMap.svelte](src/lib/components/PropertyMap.svelte) — Synchronized map, clustered price-pill markers, cadastral lot polygons, and Terra Draw search-area filtering.
- [src/lib/components/ListingDetailPanel.svelte](src/lib/components/ListingDetailPanel.svelte) — Parcel metadata, `StreetViewPanorama`, 5 km nearby amenities, and workplace commute calculator.
- [src/routes/+page.svelte](src/routes/+page.svelte) — Viewport-locked (`height: 100vh; overflow: hidden;`) split-screen application shell.

## Strict Zero-Deprecation & Security Rules

Future coding agents modifying this repository **MUST NEVER**:
1. Introduce deprecated/disabled GMP APIs: `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.visualization.HeatmapLayer`, `google.maps.drawing`, `@googlemaps/js-api-loader` v1 `new Loader()`, `PinElement.element`, `PinElement.glyph`, or retired `gmp-placeselect`.
2. Install banned wrapper packages (`@googlemaps/extended-component-library`, `<gmpx-*>`, `svelte-google-maps`, `@beyonk/svelte-google-maps`, `svelte-map-google`).
3. Call `places.googleapis.com` or `routes.googleapis.com` directly from browser `fetch()` (always use Maps JS SDK libraries).
4. Use `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`, or `{@html ...}` with dynamic data.
5. Hardcode API keys or bind servers to `0.0.0.0`.
6. Restore `svelte.config.js` or legacy `$lib` imports (SvelteKit 3 configures options in `vite.config.ts` and uses `#lib/*` subpath imports).

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `real-estate` — Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer (Real Estate & Property Mapping)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** `@googlemaps/markerclusterer`, `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/lib/components/ListingDetailPanel.svelte`](./src/lib/components/ListingDetailPanel.svelte), [`src/lib/components/PropertyMap.svelte`](./src/lib/components/PropertyMap.svelte)
- **Places, Routes & Geo Services:** [`src/lib/components/TopFilterBar.svelte`](./src/lib/components/TopFilterBar.svelte), [`src/lib/maps/placesAndRoutes.ts`](./src/lib/maps/placesAndRoutes.ts)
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
