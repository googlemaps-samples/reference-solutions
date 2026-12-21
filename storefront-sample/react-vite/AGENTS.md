# Coding Agent Instructions (`react-vite` Storefront Sample)

This repository is a standalone **React 19 + Vite + TypeScript** application built with `@googlemaps/react` and native Google Maps Platform web components.

## Modern Google Maps Platform APIs Used

- **React 19 Integration (`@googlemaps/react`)**:
  - Self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`
  - `<MapsLibraryLoader libraries={REQUIRED_LIBRARIES}>` wrapped inside `<MapsErrorBoundary>`
  - `useMapsLibrary()` for `'core'`, `'maps'`, `'marker'`, `'places'`, `'routes'`, `'streetView'`, and `'geometry'`
- **2D Map & Overlays**:
  - `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` (camelCase JSX props, module-level constants)
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable` and `ongmp-click`
  - `google.maps.Circle` (3.5 km home-visit coverage radius) and `google.maps.InfoWindow`
- **Places API (New)**:
  - `Place.searchByText()` with explicit `fields` mask (including `regularOpeningHours`, `photos`, `reviews`)
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` -> `event.placePrediction.toPlace()` -> `place.fetchFields()`
  - Timezone-aware open-now status computed from `regularOpeningHours.periods` (no beta-only `Place.isOpen()`)
- **Routes API & Street View**:
  - `Route.computeRoutes()` with explicit `fields` mask and `route.createPolylines()`
  - `StreetViewService.getPanorama()` + `StreetViewPanorama` linked via `innerMap.setStreetView(panorama)` and oriented via `spherical.computeHeading()`

## Key Implementation Files

- `src/App.tsx`: Root `<MapsSetup>`, `<MapsErrorBoundary>`, `<MapsLibraryLoader>`, and missing-key fallback shell
- `src/constants.ts`: Stable module-level constants (`ATTRIBUTION_IDS`, `REQUIRED_LIBRARIES`, `CLINIC_DEFAULT_CENTER`, `SEED_ORIGIN`)
- `src/components/StorefrontWorkspace.tsx`: Live Places search, `Route.computeRoutes`, StrictMode-safe promise deduplication, and split workspace state
- `src/components/StorefrontMapStage.tsx`: `<gmp-map>`, `<gmp-advanced-marker>`, `Circle` overlay, route `Polyline`s, and synchronized `StreetViewPanorama`
- `src/components/DirectionsPlannerCard.tsx`: Pre-seeded `<gmp-place-autocomplete>` (`ongmp-select`), travel mode switcher, and ETA/distance summary
- `src/components/VenueDetailsCard.tsx`: Live venue profile, weekly opening hours, attributed photos, and Google Places user reviews
- `src/components/BookingFormCard.tsx`: Non-PHI appointment scheduling request form and confirmation banner
- `src/utils/openingHours.ts`: San Francisco local-time open/closed computation and distance/duration formatters

## Non-Negotiable Rules for Future Agents

1. **NEVER introduce deprecated Google Maps APIs**:
   - Do NOT use `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.visualization.HeatmapLayer`, or `google.maps.drawing`.
   - Do NOT use retired `gmp-placeselect` (always use `gmp-select` / `ongmp-select`).
   - Do NOT install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library`.
2. **Preserve `@googlemaps/react` React 19 conventions**:
   - Keep `<MapsSetup>` self-closing (never wrap children).
   - Keep all non-primitive props (`center`, `position`, `internalUsageAttributionIds`, `locationBias`) as module-level constants or `useMemo` references, and wrap event handlers in `useCallback`.
   - Always use camelCase JSX props on `<gmp-*>` elements (never hyphenated attributes like `map-id`).
3. **Preserve usage attribution & security**:
   - Keep `gmp_git_agentsamples_v1.0.0` in `solutionChannel` and `internalUsageAttributionIds`.
   - Never hardcode API keys or bypass `VITE_GOOGLE_MAPS_API_KEY`.
   - Never use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `storefront-sample` — Single-Venue Storefront, Booking & Get Directions Hub (Local Discovery & Storefronts)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/StorefrontMapStage.tsx`](./src/components/StorefrontMapStage.tsx)
- **Places, Routes & Geo Services:** [`src/components/DirectionsPlannerCard.tsx`](./src/components/DirectionsPlannerCard.tsx), [`src/components/StorefrontWorkspace.tsx`](./src/components/StorefrontWorkspace.tsx)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4172 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
