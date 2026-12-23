# Coding Agent Guidelines (`sveltekit`)

This project implements **On-Demand Local Services & EV Roadside Dispatch** in **SvelteKit 3 + Svelte 5 + TypeScript** using strictly modern, non-deprecated Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **Loader:** `@googlemaps/js-api-loader` v2 (`setOptions`, `importLibrary`) — NEVER use v1 `new Loader(...).load()`.
- **Map & Overlays:** `google.maps.Map` (`mapId: "DEMO_MAP_ID"`, `internalUsageAttributionIds: ["gmp_git_agentsamples_v1.0.0"]`), `google.maps.Circle`, `google.maps.Polyline`, `google.maps.InfoWindow`.
- **Markers:** `AdvancedMarkerElement` and `PinElement` (`glyphText`, `marker.append(pin)`). Listen to `'click'` on marker elements on the `weekly` channel.
- **Places API (New):** `PlaceAutocompleteElement` (`gmp-select` event + `event.placePrediction.toPlace()` + `place.fetchFields()`), `Place.searchNearby`, `Place.searchByText`, and `evChargeOptions` / `regularOpeningHours`.
- **Routes API:** `RouteMatrix.computeRouteMatrix` (for live driving ETA ranking) and `Route.computeRoutes` + `route.createPolylines()` (for dispatch polyline and turn-by-turn steps).
- **Geocoding API:** `Geocoder.geocode({ location })` for reverse geocoding driver pin movements.

## Strict Zero-Deprecation & Security Rules

Future coding agents MUST NEVER introduce:
- `google.maps.Marker` (use `AdvancedMarkerElement`).
- `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService`.
- Retired `gmp-placeselect` event (always use `gmp-select`).
- `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`.
- `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
- `PinElement.element` or `PinElement.glyph` (use `PinElement` directly with `glyphText`/`glyphSrc`).
- Beta-only `place.isOpen()` or `gmp-click` when loading the `weekly` channel.
- Svelte Google Maps wrapper packages (`svelte-google-maps`, `@beyonk/svelte-google-maps`).
- Hardcoded API keys, `innerHTML`/`outerHTML`, or `0.0.0.0` server bindings.
- Direct browser `fetch()` to `places.googleapis.com` or `routes.googleapis.com` (CORS-blocked).

## Key Implementation Files

- `src/routes/+page.svelte` — Main viewport-locked split dispatch dashboard (`onMount` map lifecycle, Svelte 5 runes, filters, route panel).
- `src/lib/maps/loader.ts` — `@googlemaps/js-api-loader` v2 initialization (`setOptions`, `importLibrary`, `gmp_git_agentsamples_v1.0.0` attribution ID).
- `src/lib/maps/dispatchService.ts` — `Place.searchNearby`, `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, and `Geocoder` service wrappers.
- `src/lib/maps/formatters.ts` — Distance/ETA formatters, weekly-safe `regularOpeningHours` parser, `evChargeOptions` summary, DOM-safe `InfoWindow` builder.
- `src/lib/types.ts` — Shared TypeScript interfaces for providers and dispatch routes.
- `src/hooks.server.ts` & `vite.config.ts` — `127.0.0.1` host binding and `X-Content-Type-Options: nosniff` / `X-Frame-Options: SAMEORIGIN` headers.
- `src/app.css` — Responsive viewport-locked (`100vh`) split-screen styles.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ev-charging-map-and-dispatch` — On-Demand Local Services & EV Roadside Dispatch (Local Discovery & Storefronts)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/lib/maps/dispatchService.ts`](./src/lib/maps/dispatchService.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte)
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
