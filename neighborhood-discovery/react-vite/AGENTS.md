# AGENTS.md — Neighborhood Discovery (`react-vite`)

This workspace implements **Hyperlocal Neighborhood Directory & Spot Mapper** using **React 19 + Vite + TypeScript + `@googlemaps/react`**.

## Modern Google Maps Platform APIs Used

- **`@googlemaps/react`**: `<MapsSetup>` (self-closing, `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`), `<MapsLibraryLoader>`, and `useMapsLibrary` inside a React `<ErrorBoundary>`.
- **Maps JavaScript API (2D Vector Map & Markers)**:
  - `<gmp-map>` (`MapElement`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` in **uncontrolled mode** (`center` and `zoom` set via module-scope constants; imperative panning via `innerMap.panTo()`).
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable` and `ongmp-click`.
  - `google.maps.Circle` (`clickable: false`) for the 5 km radius overlay.
- **Places API (New)**:
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace().fetchFields(...)`).
  - `Place.searchNearby`, `Place.searchByText`, and `place.fetchFields` using targeted field masks and `regularOpeningHours.weekdayDescriptions` (weekly-channel safe; avoids beta-only `place.isOpen()`).
- **Geocoding API**:
  - `google.maps.Geocoder` (`geocoder.geocode(...)`) for both forward address geocoding and map-click reverse geocoding.

## Key Implementation Files

- `src/App.tsx`: Root `<MapsSetup>`, `<MapsErrorBoundary>`, `<MapsLibraryLoader>`, and missing-key screen.
- `src/constants/london.ts`: Module-scope stable constants (`ATTRIBUTION_IDS`, `REQUIRED_LIBRARIES`, `INITIAL_CENTER`, presets, category metadata, field lists).
- `src/components/HeaderBar.tsx`: Top bar with `<gmp-place-autocomplete>`, forward Geocode button, neighborhood presets, radius toggle, and comparison toggle.
- `src/components/NeighborhoodWorkspace.tsx`: Places API (New) discovery, details enrichment, Geocoding, comparison state, and community spots state.
- `src/components/NeighborhoodMap.tsx`: `<gmp-map>` canvas, 5 km `Circle` overlay, `innerMap` click reverse-geocoding listener, and marker rendering.
- `src/components/PlaceMarker.tsx`: Memoized `<gmp-advanced-marker>` components with stable `position` and `useCallback` handlers.
- `src/components/DirectorySidebar.tsx`: Category filter chips, 5 km keyword search, live place cards, and Community Spots list.
- `src/components/InspectorDrawer.tsx`: Slide-over Place Details drawer and Map-Click Reverse-Geocode / Community Spot form.
- `src/components/ComparisonPanel.tsx`: Docked side-by-side comparison cards for up to 3 places.
- `src/utils/placesFormat.ts`: Normalizers and weekly-safe opening hours / price / distance formatters.

## Mandatory Guardrails for Future Coding Agents

- **NEVER** introduce deprecated or disabled Google Maps Platform APIs:
  - No `google.maps.Marker` (use `AdvancedMarkerElement` / `<gmp-advanced-marker>`).
  - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `<gmp-place-autocomplete>` + `gmp-select`, `Place.searchNearby`, `Place.searchByText`, `Place.fetchFields`).
  - No retired `gmp-placeselect` event (always use `ongmp-select`).
  - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` or Routes API v2).
  - No `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
  - No `PinElement.element` or `PinElement.glyph` (use `PinElement` directly with `glyphText` / `glyphSrc` or JSX children inside `<gmp-advanced-marker>`).
  - No banned wrapper packages (`google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` / `<gmpx-*>`).
  - Do **NOT** switch this React 19 `@googlemaps/react` app to `@vis.gl/react-google-maps`.
- **NEVER** call `places.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com/maps/api/geocode` via raw browser `fetch()`; use Maps JS SDK libraries via `useMapsLibrary()`.
- **NEVER** hardcode API keys or fabricate place ratings, hours, or reviews.
- **ALWAYS** keep `<gmp-*>` non-primitive props (like `center`, `internalUsageAttributionIds`, `locationBias`) and `ongmp-*` callbacks reference-stable.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `neighborhood-discovery` — Hyperlocal Neighborhood Directory & Spot Mapper (Local Discovery & Storefronts)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/NeighborhoodMap.tsx`](./src/components/NeighborhoodMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/HeaderBar.tsx`](./src/components/HeaderBar.tsx), [`src/components/NeighborhoodWorkspace.tsx`](./src/components/NeighborhoodWorkspace.tsx)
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
