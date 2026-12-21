# AGENTS.md — Real Estate Explorer (`react-vite`)

## Stack & Google Maps Platform Mandates

This standalone sample uses **React 19 + Vite + TypeScript** with the official **`@googlemaps/react`** library (`<MapsSetup>`, `<MapsLibraryLoader>`, `useMapsLibrary`, and native `<gmp-*>` web components).

### Modern Google Maps Platform APIs Used

- **Usage Attribution**: `gmp_git_agentsamples_v1.0.0` via `MAPS_OPTIONS.solutionChannel` and `internalUsageAttributionIds={ATTRIBUTION_IDS}` on `<gmp-map>`, `<gmp-place-autocomplete>`, `Place.searchByText`, `Place.searchNearby`, `RouteMatrix.computeRouteMatrix`, and `Route.computeRoutes`.
- **Vector Map**: `<gmp-map mapId="DEMO_MAP_ID" ... />` (`MapElement`) with `innerMap` (`google.maps.Map`) for `Polygon` cadastral boundaries, `Polyline` commute overlays, `MarkerClusterer`, and `TerraDrawGoogleMapsAdapter`.
- **Markers & Clustering**: `AdvancedMarkerElement`, `PinElement` (using `glyphText`), `'gmp-click'` with `gmpClickable: true`, and `@googlemaps/markerclusterer`.
- **Places API (New)**: `<gmp-place-autocomplete>` (`ongmp-select` -> `event.placePrediction.toPlace()` + `place.fetchFields()`), `Place.searchNearby`, and `Place.searchByText`.
- **Routes API**: `RouteMatrix.computeRouteMatrix` and `Route.computeRoutes` (`importLibrary('routes')`) with explicit `fields` masks.
- **Street View & Geometry**: `StreetViewPanorama` + `StreetViewService` (`importLibrary('streetView')`), `spherical.computeDistanceBetween` + `poly.containsLocation` (`importLibrary('geometry')`), and `Geocoder` (`importLibrary('geocoding')`).
- **Drawing**: `terra-draw` (`TerraDraw`, `TerraDrawPolygonMode`, `TerraDrawSelectMode`) and `terra-draw-google-maps-adapter`.

### Forbidden Deprecated / Legacy APIs

Future agents modifying this codebase **MUST NEVER** introduce:
- `google.maps.Marker` (use `AdvancedMarkerElement`)
- `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or `gmp-placeselect`
- `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`
- `google.maps.drawing` or `google.maps.visualization.HeatmapLayer`
- `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`)
- Legacy `@googlemaps/js-api-loader` v1 `new Loader(...)`
- Raw browser `fetch()` calls to `places.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com`
- Hyphenated JSX props on `<gmp-*>` custom elements (always use camelCase props)

## Key Implementation Files

- [`src/App.tsx`](src/App.tsx) — Root `<MapsSetup>`, `<MapsErrorBoundary>`, and `<MapsLibraryLoader>` setup
- [`src/constants/maps.ts`](src/constants/maps.ts) — Module-scope stable options, library list, attribution IDs, and SF center
- [`src/components/RealEstateExplorer.tsx`](src/components/RealEstateExplorer.tsx) — Split-screen state orchestration and `poly.containsLocation` filtering
- [`src/components/TopFilterBar.tsx`](src/components/TopFilterBar.tsx) — `<gmp-place-autocomplete>` and price/beds/type filters
- [`src/components/PropertyMapPane.tsx`](src/components/PropertyMapPane.tsx) — `<gmp-map>`, price-pill `AdvancedMarkerElement` clustering, parcel `Polygon`, and Terra Draw
- [`src/components/ListingDetailPanel.tsx`](src/components/ListingDetailPanel.tsx) — Selected property parcel metadata and detail drawer
- [`src/components/StreetViewPreview.tsx`](src/components/StreetViewPreview.tsx) — Embedded `StreetViewPanorama` neighborhood preview
- [`src/components/NearbyAmenitiesPanel.tsx`](src/components/NearbyAmenitiesPanel.tsx) — 5 km schools/groceries/transit `Place.searchNearby` discovery
- [`src/components/CommuteCalculator.tsx`](src/components/CommuteCalculator.tsx) — Driving & Transit workplace commute ETA via `RouteMatrix.computeRouteMatrix` / `Route.computeRoutes`
- [`src/data/sfListings.ts`](src/data/sfListings.ts) — San Francisco property listings and cadastral parcel polygons
- [`src/styles/app.css`](src/styles/app.css) — Viewport-locked split-screen layout and custom marker styles

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `real-estate` — Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer (Real Estate & Property Mapping)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** `@googlemaps/markerclusterer`, `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/components/PropertyMapPane.tsx`](./src/components/PropertyMapPane.tsx), [`src/components/StreetViewPreview.tsx`](./src/components/StreetViewPreview.tsx)
- **Places, Routes & Geo Services:** [`src/components/CommuteCalculator.tsx`](./src/components/CommuteCalculator.tsx), [`src/components/NearbyAmenitiesPanel.tsx`](./src/components/NearbyAmenitiesPanel.tsx), [`src/components/TopFilterBar.tsx`](./src/components/TopFilterBar.tsx)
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
