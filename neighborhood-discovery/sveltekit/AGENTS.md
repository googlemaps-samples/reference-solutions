# AGENTS.md — Coding Agent Guidelines (SvelteKit)

This project implements the **Hyperlocal Neighborhood Directory & Spot Mapper** in **SvelteKit 3 + Svelte 5 + TypeScript**.

## Modern Google Maps Platform APIs Used

- `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) — NEVER use deprecated `new Loader().load()`.
- `google.maps.Map` with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- `google.maps.marker.AdvancedMarkerElement` and `google.maps.marker.PinElement` (`glyphText`, `marker.append(pin)`, standard `'click'` event listener on the `weekly` channel).
- `google.maps.places.PlaceAutocompleteElement` listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`.
- `google.maps.places.Place` (`Place.searchNearby`, `Place.searchByText`, `place.fetchFields`). Opening hours inspect `regularOpeningHours.weekdayDescriptions` (never beta-only `place.isOpen()` on the `weekly` channel).
- `google.maps.Geocoder` for forward and reverse geocoding.
- `google.maps.Circle` and `google.maps.InfoWindow`.

## Key Implementation Files

- [`package.json`](package.json) — Dependencies (`@sveltejs/kit`, `svelte`, `vite`, `@googlemaps/js-api-loader`, `@types/google.maps`) and scripts (`check`, `build`, `preview`).
- [`vite.config.ts`](vite.config.ts) — SvelteKit 3 Vite plugin configuration (`sveltekit({ adapter: adapter() })`) and `127.0.0.1` server binding.
- [`src/env.ts`](src/env.ts) — SvelteKit 3 dynamic public environment variable definition (`PUBLIC_GOOGLE_MAPS_API_KEY` via `$app/env/public`).
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Client-hydrated map orchestration guarded in `onMount`, reading `PUBLIC_GOOGLE_MAPS_API_KEY` via `$app/env/public`.
- [`src/lib/maps-service.ts`](src/lib/maps-service.ts) — Maps JS API v2 loader, Places API (New), Geocoder, and `AdvancedMarkerElement` helpers.
- [`src/lib/types.ts`](src/lib/types.ts) — Domain types, Central London presets, category palette, and formatting helpers.
- [`src/lib/components/HeaderBar.svelte`](src/lib/components/HeaderBar.svelte) — Search (`PlaceAutocompleteElement`), Geocode button, neighborhood presets, 5 km circle toggle, comparison button.
- [`src/lib/components/DirectorySidebar.svelte`](src/lib/components/DirectorySidebar.svelte) — Category filters, scrollable venue list, and session Community Spots.
- [`src/lib/components/PlaceDetailsDrawer.svelte`](src/lib/components/PlaceDetailsDrawer.svelte) — Live Place details/reviews drawer and map-click Reverse Geocode / Community Spot form.
- [`src/lib/components/ComparisonPanel.svelte`](src/lib/components/ComparisonPanel.svelte) — Side-by-side comparison panel for up to 3 places.

## Mandatory Guardrails for Future Agents

- **NEVER** introduce deprecated or disabled Google Maps Platform APIs:
  - No `google.maps.Marker`
  - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService`
  - No `gmp-placeselect` event (always use `gmp-select`)
  - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`)
  - No `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`
  - No `PinElement.element`, `PinElement.glyph`, or `AdvancedMarkerElement.content`
  - No `@googlemaps/extended-component-library` (`<gmpx-*>`) or third-party Svelte map wrappers (`svelte-google-maps`, `@beyonk/svelte-google-maps`)
- **NEVER** hardcode API keys or bypass `$app/env/public`.
- **NEVER** use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.
- **NEVER** call `googleapis.com` REST endpoints directly from browser `fetch()`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `neighborhood-discovery` — Hyperlocal Neighborhood Directory & Spot Mapper (Local Discovery & Storefronts)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/lib/maps-service.ts`](./src/lib/maps-service.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/lib/maps-service.ts`](./src/lib/maps-service.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte)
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
