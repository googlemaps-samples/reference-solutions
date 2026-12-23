# Agent Guidelines — `sveltekit` Storefront Sample

This standalone SvelteKit 3 + Svelte 5 + TypeScript application implements the **Single-Venue Storefront, Booking & Get Directions Hub** using strictly modern, non-deprecated Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **Loader**: `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) — guarded inside `onMount` for SSR safety.
- **Interactive Map**: `google.maps.Map` (`importLibrary('maps')`) with `mapId: 'DEMO_MAP_ID'`, `v: 'weekly'`, and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Markers & Overlays**: `AdvancedMarkerElement` and `PinElement` (`importLibrary('marker')`), plus `google.maps.Circle` for the 3.5 km home-visit coverage radius.
- **Places API (New)**: `Place.searchByText` and `PlaceAutocompleteElement` (`<gmp-place-autocomplete>` listening to `gmp-select` + `event.placePrediction.toPlace().fetchFields()`) (`importLibrary('places')`).
- **Routes API**: `Route.computeRoutes` + `route.createPolylines()` (`importLibrary('routes')`) with explicit field masks (`['path', 'legs', 'durationMillis', 'distanceMeters', 'localizedValues', 'viewport']`).
- **Street View & Geometry**: `StreetViewService.getPanorama` (using `sources: [StreetViewSource.OUTDOOR]`), `StreetViewPanorama` (`importLibrary('streetView')`), and `geometry.spherical.computeHeading` / `computeDistanceBetween` (`importLibrary('geometry')`).

## Key Implementation Files

- `vite.config.ts` — SvelteKit 3 Vite plugin configuration (`adapter-auto`, `127.0.0.1` server/preview binding)
- `tsconfig.json` — Extends `$app/tsconfig` with TypeScript 7 `@sveltejs/ts-content-mapper`
- `src/env.ts` — Declares dynamic public `PUBLIC_GOOGLE_MAPS_API_KEY` (`static: false`)
- `src/hooks.server.ts` — Sets `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`
- `src/lib/types.ts` — Shared clinic, origin, route, and booking types + coordinates
- `src/lib/maps.ts` — Channel-safe `computeIsOpenNow` helper (avoids beta-only `Place.prototype.isOpen()`) and safe DOM marker builder
- `src/routes/+layout.svelte` — Viewport-locked desktop split-screen layout styles
- `src/routes/+page.svelte` — Main client-side orchestration inside `onMount`
- `src/lib/components/ClinicHeader.svelte` — Header bar, coverage toggle, and Street View mode controls
- `src/lib/components/VenueDetailsCard.svelte` — Live Places details, photos with author attributions, hours, and reviews
- `src/lib/components/DirectionsPlanner.svelte` — `PlaceAutocompleteElement` origin search, travel mode toggles, and route summary
- `src/lib/components/BookingForm.svelte` — Non-PHI appointment scheduling inquiry form

## Strict Zero-Deprecation & Security Rules for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs**:
   - NEVER use `google.maps.Marker` (use `AdvancedMarkerElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` with `gmp-select`, or `Place` class).
   - NEVER listen to retired `gmp-placeselect` (use `gmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`).
   - NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...)` (use `setOptions` + `importLibrary`).
   - NEVER use `PinElement.element` or `PinElement.glyph` (pass `PinElement` directly and use `glyphText` / `glyphSrc`).
   - NEVER call `Place.prototype.isOpen()` on `v: 'weekly'` (inspect `regularOpeningHours.periods` instead).
   - NEVER use `StreetViewLocationRequest.source` (use `sources: [StreetViewSource.OUTDOOR]`).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
2. **NEVER install banned wrapper packages** (`@googlemaps/extended-component-library` / `<gmpx-*>`, `svelte-google-maps`, `@beyonk/svelte-google-maps`, etc.).
3. **NEVER hardcode API keys** or use `innerHTML` / `outerHTML` / `document.write` / `insertAdjacentHTML`.
4. **NEVER send HIPAA medical records / PHI** to Google Maps Platform APIs; keep the booking form strictly to non-PHI scheduling metadata.
5. **ALWAYS preserve** `gmp_git_agentsamples_v1.0.0` usage attribution and `mapId: 'DEMO_MAP_ID'`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `storefront-sample` — Single-Venue Storefront, Booking & Get Directions Hub (Local Discovery & Storefronts)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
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
