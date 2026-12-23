# Agent Guidelines — Rideshare Booking, Fare Estimator & Live Driver Tracking (Angular)

## Modern Google Maps Platform APIs Used

This standalone Angular 22 application uses **exclusively modern, non-deprecated Google Maps Platform APIs**:

- **Loader:** `@googlemaps/js-api-loader` v2 functional API (`setOptions()` + `importLibrary()`).
- **2D Vector Map & Markers:** `@angular/google-maps` `<google-map>` (`mapId: 'DEMO_MAP_ID'`) and `<map-advanced-marker>` (`AdvancedMarkerElement`) with safe DOM element builders (`document.createElement` / `document.createElementNS` — never `innerHTML`).
- **Places API (New):** `PlaceAutocompleteElement` (`gmp-place-autocomplete` mounted imperatively with `CUSTOM_ELEMENTS_SCHEMA`, listening to `gmp-select` + `placePrediction.toPlace()` + `place.fetchFields()`) and `Place.searchByText` / `POST https://places.googleapis.com/v1/places:searchText`.
- **Routes API v2:** `Route.computeRoutes` / `POST https://routes.googleapis.com/directions/v2:computeRoutes` (`TRAFFIC_AWARE_OPTIMAL`, `FUEL_EFFICIENT`, `FUEL_CONSUMPTION`) and `RouteMatrix.computeRouteMatrix` / `POST https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`.
- **Geometry Library:** `google.maps.geometry.encoding.decodePath` and `google.maps.geometry.spherical` (`computeDistanceBetween`, `interpolate`, `computeHeading`).
- **Usage Attribution:** `gmp_git_agentsamples_v1.0.0` passed via `internalUsageAttributionIds` on `MapOptions`, `PlaceAutocompleteElement`, and `Route.computeRoutes`.

## Strict Zero-Deprecation Rules for Future Agents

NEVER introduce any legacy or deprecated Google Maps Platform APIs or banned wrappers:

- NEVER use `google.maps.Marker` or `<map-marker>` -> ALWAYS use `AdvancedMarkerElement` / `<map-advanced-marker>`.
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` -> ALWAYS use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion`, or `Place.searchByText`.
- NEVER listen to retired `gmp-placeselect` -> ALWAYS listen to `gmp-select`.
- NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` -> ALWAYS use `Route.computeRoutes` / Routes API v2.
- NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()` -> ALWAYS use `setOptions()` + `importLibrary()`.
- NEVER use `@googlemaps/extended-component-library` (`<gmpx-*>`).
- NEVER hardcode `GOOGLE_MAPS_API_KEY` in `environment.ts` or any source file; read it at runtime via `/env-config.js` and `serve-dist.mjs` from `.env` / `process.env`.
- NEVER bind `serve-dist.mjs` to `0.0.0.0` (always bind `127.0.0.1`) or use `innerHTML` / `outerHTML` / `insertAdjacentHTML`.

## Key Implementation Files

- `serve-dist.mjs` — Loopback-bound static server, `/env-config.js` runtime env injector, security headers, and `/api/*` BFF proxy endpoints.
- `src/app/services/maps-loader.service.ts` — Dynamic `@googlemaps/js-api-loader` v2 bootstrapper.
- `src/app/services/rideshare-api.service.ts` — Places resolution, dual fastest/eco route computation, candidate driver ranking, and fare math.
- `src/app/components/place-autocomplete-input.component.ts` — `PlaceAutocompleteElement` wrapper component.
- `src/app/utils/marker-elements.ts` — Safe DOM element builders for pickup, drop-off, candidate, and live animated driver markers.
- `src/app/app.component.ts` — Main UI state, map orchestration, and 60fps driver polyline simulation.
- `src/app/app.component.html` — Viewport-locked split-screen layout with `data-testid` hooks.
- `src/app/app.component.css` — Responsive split-screen styles and explicit map container sizing (`min-height: 560px`).

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ridesharing-and-tracker` — Rideshare Booking, Fare Estimator & Live Driver Tracking (Logistics, Dispatch & Tracking)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client + Local Server Proxy (`serve-dist.mjs`)
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/routes/compute`, `/api/routes/matrix`
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.component.html`](./src/app/app.component.html), [`src/app/app.component.ts`](./src/app/app.component.ts)
- **Places, Routes & Geo Services:** [`src/app/components/place-autocomplete-input.component.ts`](./src/app/components/place-autocomplete-input.component.ts), [`src/app/services/rideshare-api.service.ts`](./src/app/services/rideshare-api.service.ts)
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
