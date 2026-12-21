# AGENTS.md — `react18-vite` Spatial Intelligence Workbench

## Modern Google Maps Platform APIs Used

This standalone React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`) application strictly uses modern, non-deprecated Google Maps Platform APIs:

- **Maps JavaScript API (`@vis.gl/react-google-maps` v1.x):** `<APIProvider>`, `<Map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), `google.maps.Data` GeoJSON layer, and `google.maps.OverlayView` fallback.
- **Markers (`marker` library):** `<AdvancedMarker>` / `AdvancedMarkerElement` and `<Pin>` / `<InfoWindow>`.
- **Places API (New) (`places` library):**
  - `PlaceAutocompleteElement` mounted imperatively via `useRef` + `useEffect`, listening to `gmp-select` (`event.placePrediction.toPlace()` -> `place.fetchFields(...)`).
  - `Place.searchByText()` with explicit `fields` mask for live NYC civic reference hubs.
- **Elevation API (`elevation` library):** `ElevationService.getElevationForLocations()` for terrain elevation profiling.
- **Interactive Drawing & WebGL Analytics:** `terra-draw` + `terra-draw-google-maps-adapter` (`isolatedData: true`) and `@deck.gl/google-maps` (`GoogleMapsOverlay`, `ScatterplotLayer`, `HexagonLayer`) with WebGL2 capability detection.

## Strict Zero-Deprecation Rules for Future Agents

NEVER introduce or re-enable any deprecated or disabled Google Maps Platform APIs or banned wrappers:

- **NEVER** use `google.maps.Marker` or `<Marker>` — always use `<AdvancedMarker>` / `AdvancedMarkerElement`.
- **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event — always use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `Place.searchByText`, or `Place.searchNearby`.
- **NEVER** use `google.maps.drawing` — always use `terra-draw` + `terra-draw-google-maps-adapter`.
- **NEVER** use `google.maps.visualization.HeatmapLayer` — always use `@deck.gl/aggregation-layers` with `GoogleMapsOverlay`.
- **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — always use `Route.computeRoutes` or Routes API v2.
- **NEVER** install banned wrappers (`@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` / `<gmpx-*>`) or `@googlemaps/react` (which requires React 19+).
- **NEVER** call Google Maps REST endpoints (`places.googleapis.com`, `routes.googleapis.com`, `maps.googleapis.com/maps/api/elevation`) directly from browser `fetch()`.
- **ALWAYS** keep `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` on `<Map>` and avoid shadowing global `Map` (alias `import { Map as VisGlMap }`).

## Key Implementation Files

- [package.json](./package.json) — React 18.3.1, `@vis.gl/react-google-maps`, deck.gl v9, and Terra Draw dependencies.
- [vite.config.ts](./vite.config.ts) — Vite dev/preview configuration bound to `127.0.0.1` with security headers.
- [src/App.tsx](./src/App.tsx) — Top-level workbench shell, state management, and map layout.
- [src/components/DistrictGeoJsonLayer.tsx](./src/components/DistrictGeoJsonLayer.tsx) — GeoJSON district polygons on `map.data`.
- [src/components/DeckGlSensorOverlay.tsx](./src/components/DeckGlSensorOverlay.tsx) — `GoogleMapsOverlay` + headless-safe 2D canvas fallback.
- [src/components/TerraDrawController.tsx](./src/components/TerraDrawController.tsx) — `TerraDraw` polygon toolbar and geometry extraction.
- [src/components/PlaceAutocompleteJumper.tsx](./src/components/PlaceAutocompleteJumper.tsx) — Imperative `PlaceAutocompleteElement` integration.
- [src/components/CivicPlaceMarkers.tsx](./src/components/CivicPlaceMarkers.tsx) — `Place.searchByText` civic hubs and `<AdvancedMarker>` pins.
- [src/components/ElevationSamplerEffect.tsx](./src/components/ElevationSamplerEffect.tsx) — `ElevationService` profiling effect.
- [src/components/ElevationInspectorCard.tsx](./src/components/ElevationInspectorCard.tsx) — Terrain elevation metrics and chart UI.
- [src/data/nycDistricts.ts](./src/data/nycDistricts.ts) — NYC district boundary GeoJSON polygons.
- [src/data/sensorDataset.ts](./src/data/sensorDataset.ts) — Deterministic 2,400-point sensor dataset.
- [src/utils/geometry.ts](./src/utils/geometry.ts) — Point-in-polygon, area, and sampling utilities.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `spatial-intelligence` — Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics (Advanced Spatial Analytics & 3D)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `elevation`, `marker`, `places`
- **Geo Libraries:** `deck.gl`, `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/components/CivicPlaceMarkers.tsx`](./src/components/CivicPlaceMarkers.tsx), [`src/components/DeckGlSensorOverlay.tsx`](./src/components/DeckGlSensorOverlay.tsx), [`src/components/TerraDrawController.tsx`](./src/components/TerraDrawController.tsx)
- **Places, Routes & Geo Services:** [`src/components/CivicPlaceMarkers.tsx`](./src/components/CivicPlaceMarkers.tsx), [`src/components/ElevationSamplerEffect.tsx`](./src/components/ElevationSamplerEffect.tsx), [`src/components/PlaceAutocompleteJumper.tsx`](./src/components/PlaceAutocompleteJumper.tsx)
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
npx vite preview --host 127.0.0.1 --port 4179 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
