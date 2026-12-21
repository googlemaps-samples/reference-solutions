# AGENTS.md — Guidance for Coding Agents

This repository is a standalone **React 19 + Vite + TypeScript** application built with `@googlemaps/react` and modern Google Maps Platform Web Components / JS APIs.

## Modern Google Maps Platform APIs in Use

- **`@googlemaps/react` (`^1.0.0`)**:
  - Self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`.
  - `<MapsLibraryLoader libraries={LIBRARIES}>` inside `MapsErrorBoundary`, plus `useMapsLibraries(...)` for imperative classes.
- **Maps & Markers (`maps`, `marker`, `core`)**:
  - `<gmp-map>` with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`.
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable`, `gmpDraggable`, `ongmp-click`, and `ongmp-dragend`.
  - `google.maps.Circle`, `google.maps.Polyline`, `google.maps.InfoWindow`, and `google.maps.LatLngBounds`.
- **Places API (New) (`places`)**:
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`.
  - `Place.searchNearby` and `Place.searchByText` with explicit `fields` including `evChargeOptions` and `regularOpeningHours`.
- **Routes API (`routes`)**:
  - `RouteMatrix.computeRouteMatrix` for live driving ETA ranking.
  - `Route.computeRoutes` with `route.createPolylines()` and `route.legs[0].steps` for turn-by-turn dispatch navigation.
- **Geocoding API (`geocoding`)**:
  - `Geocoder.geocode` for reverse geocoding driver pin coordinates.

## Key Implementation Files

- `src/App.tsx`: Root `<MapsSetup />`, `<MapsErrorBoundary>`, and `<MapsLibraryLoader />` wiring plus missing-key guard.
- `src/constants/mapsConfig.ts`: Module-scope stable constants (`INITIAL_CENTER`, `ATTRIBUTION_IDS`, `LIBRARIES`, `RADIUS_OPTIONS_KM`).
- `src/components/DispatchWorkspace.tsx`: Data orchestration for reverse geocoding, `Place.searchNearby`, `RouteMatrix.computeRouteMatrix`, and `Route.computeRoutes`.
- `src/components/DispatchHeader.tsx`: Header bar with `<gmp-place-autocomplete>`, reverse-geocoded driver address badge, and "Use Map Center" action.
- `src/components/DispatchSidebar.tsx`: Category filters, 5 km / 10 km / 15 km radius selector, ETA-ranked provider cards, and turn-by-turn route panel.
- `src/components/DispatchMap.tsx`: `<gmp-map>`, draggable driver `<gmp-advanced-marker>`, clickable provider markers, `Circle`, `Polyline`, and DOM-safe `InfoWindow`.
- `src/utils/mapsHelpers.ts`: Coordinate conversion, EV connector formatting, and weekly-channel-safe opening hours evaluation.

## Non-Negotiable Rules for Future Edits

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs**:
   - NEVER use `google.maps.Marker` (use `<gmp-advanced-marker>` / `AdvancedMarkerElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `<gmp-place-autocomplete>`, `Place.searchNearby`, `Place.searchByText`, `Place.fetchFields`).
   - NEVER listen to retired `gmp-placeselect` (use `ongmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` and `RouteMatrix.computeRouteMatrix`).
   - NEVER call `place.isOpen()` on the `weekly` channel (evaluate `regularOpeningHours` via `evaluateOpenStatusFromHours` or explicitly configure `v: 'beta'`).
   - NEVER install legacy wrapper packages (`@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
2. **Maintain Attribution, Security, and Viewport-Locked Layout**:
   - Keep `gmp_git_agentsamples_v1.0.0` in `MAPS_OPTIONS.solutionChannel`, `<gmp-map internalUsageAttributionIds={ATTRIBUTION_IDS}>`, and `Route`/`RouteMatrix` requests.
   - NEVER hardcode API keys or use `innerHTML`/`outerHTML`/`document.write`.
   - Keep `MapsSetup` self-closing and pass module-scope / memoized references to `<gmp-*>` non-primitive props.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ev-charging-map-and-dispatch` — On-Demand Local Services & EV Roadside Dispatch (Local Discovery & Storefronts)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/DispatchMap.tsx`](./src/components/DispatchMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/DispatchHeader.tsx`](./src/components/DispatchHeader.tsx), [`src/components/DispatchWorkspace.tsx`](./src/components/DispatchWorkspace.tsx)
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
