# Agent Guidelines — NYC Spatial Intelligence (`react-vite`)

## Modern Google Maps Platform Stack Used

This standalone React 19 + Vite + TypeScript application uses `@googlemaps/react` (`^1.0.0`) and modern Google Maps Platform APIs exclusively:

- **Loader & Attribution:** `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` (self-closing sibling) + `<MapsLibraryLoader libraries={['core', 'maps', 'marker', 'places', 'elevation']}>` inside `<MapsErrorBoundary>`.
- **2D Interactive Map:** `<gmp-map mapId="DEMO_MAP_ID" center={...} zoom={12} internalUsageAttributionIds={ATTRIBUTION_IDS} />` with camelCase JSX props and `innerMap.setMapTypeId(...)` for basemap switching (`roadmap`, `satellite`, `hybrid`, `terrain`).
- **Markers:** `google.maps.marker.AdvancedMarkerElement` with `PinElement` (`glyphText`, `background`, `borderColor`, `gmpClickable: true`, and `'gmp-click'` event).
- **Places API (New):**
  - `<gmp-place-autocomplete ongmp-select={...}>` calling `event.placePrediction.toPlace()` and `place.fetchFields({ fields: [...] })`.
  - `Place.searchByText({ textQuery, fields, locationBias, maxResultCount })` for live civic reference hubs.
- **Elevation API:** `google.maps.ElevationService.getElevationForLocations({ locations })` from `useMapsLibrary('elevation')`.
- **GeoJSON & Overlays:** Isolated `new google.maps.Data({ map: innerMap })` for NYC district polygons, `@deck.gl/google-maps` `GoogleMapsOverlay` (`ScatterplotLayer`, `HexagonLayer`) guarded by `isWebGL2Available()`, and `terra-draw` + `terra-draw-google-maps-adapter` for interactive study-zone polygons.

## Key Implementation Files

- `src/App.tsx` — Root `<MapsSetup>`, `<MapsErrorBoundary>`, `<MapsLibraryLoader>`, `Place.searchByText`, `ElevationService`, and spatial state orchestration
- `src/components/SpatialMapView.tsx` — `<gmp-map>`, GeoJSON `google.maps.Data` layer, `GoogleMapsOverlay` (with 2D Canvas fallback), `TerraDraw`, and `AdvancedMarkerElement` markers
- `src/components/WorkbenchHeader.tsx` — Header bar, `<gmp-place-autocomplete>`, basemap switcher, and deck.gl/GeoJSON controls
- `src/components/PlaceSearchControl.tsx` — Native `<gmp-place-autocomplete>` wrapper handling `ongmp-select`
- `src/components/AnalyticsSidebar.tsx` — Zone KPI card, Elevation API sparkline inspector, district directory, and live Places list
- `src/components/MapsErrorBoundary.tsx` — Error boundary with retry for Maps JS library loading
- `src/utils/spatial.ts` — Pure TypeScript point-in-polygon filtering, geodesic polygon area, and `isWebGL2Available()`
- `src/data/nycSpatialData.ts` — NYC GeoJSON district polygons and deterministic 2,400-sensor dataset

## Strict Zero-Deprecation Mandate

Future coding agents modifying this repository **MUST NEVER** introduce legacy or deprecated Google Maps Platform APIs or banned wrappers:

- **NEVER** use `google.maps.Marker` — use `AdvancedMarkerElement` / `<gmp-advanced-marker>`.
- **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — use `PlaceAutocompleteElement` (`gmp-select`, NOT retired `gmp-placeselect`), `Place.searchByText`, `Place.searchNearby`, or `AutocompleteSuggestion`.
- **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use `Route.computeRoutes` or Routes API v2.
- **NEVER** use `google.maps.drawing` or `google.maps.visualization.HeatmapLayer` — use `terra-draw` and `deck.gl` (`GoogleMapsOverlay`).
- **NEVER** use `PinElement.element` or `PinElement.glyph` — pass `PinElement` directly and use `glyphText` / `glyphSrc`.
- **NEVER** install or import `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library`.
- **NEVER** hardcode API keys or make direct browser `fetch()` calls to `places.googleapis.com` / `routes.googleapis.com` / `maps.googleapis.com`.
- **NEVER** use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `spatial-intelligence` — Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics (Advanced Spatial Analytics & 3D)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `maps`, `marker`, `places`
- **Geo Libraries:** `deck.gl`, `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/components/SpatialMapView.tsx`](./src/components/SpatialMapView.tsx)
- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/AnalyticsSidebar.tsx`](./src/components/AnalyticsSidebar.tsx), [`src/components/PlaceSearchControl.tsx`](./src/components/PlaceSearchControl.tsx)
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
