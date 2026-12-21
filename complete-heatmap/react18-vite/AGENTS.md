# Agent Instructions (`react18-vite`)

This is a standalone **React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`)** implementation of the **Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router**.

## Modern Google Maps Platform APIs Used

All geospatial features in this repository MUST remain strictly on zero-deprecation, modern Google Maps Platform APIs:

- **Maps JavaScript API (`@vis.gl/react-google-maps`)**: `<APIProvider>`, `<Map>` (aliased as `GoogleMap`), `mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
- **Markers & Popups**: `<AdvancedMarker>`, `<Pin>`, `AdvancedMarkerElement`, `PinElement` (`glyphText`), `<InfoWindow>`
- **deck.gl Heatmap**: `@deck.gl/aggregation-layers` `HeatmapLayer` with `@deck.gl/google-maps` `GoogleMapsOverlay` (plus non-WebGL2 vector `Circle` fallback for headless Chromium)
- **Places API (New)**: `Place.searchByText` (`useMapsLibrary('places')`) and imperatively mounted `PlaceAutocompleteElement` listening to `gmp-select` -> `placePrediction.toPlace()` -> `place.fetchFields()`
- **Routes API**: `Route.computeRoutes` (`useMapsLibrary('routes')`) with explicit `fields` masks and `intermediates: [{ location, via: true }]`
- **Geocoding, Elevation & Geometry**: `Geocoder.geocode` (`useMapsLibrary('geocoding')`), `ElevationService.getElevationForLocations` (`useMapsLibrary('elevation')`), `google.maps.geometry.poly.containsLocation` (`useMapsLibrary('geometry')`)
- **Weather API v1**: `https://weather.googleapis.com/v1/currentConditions:lookup`

## Prohibited Legacy APIs & Wrappers

Future coding agents MUST **NEVER** introduce any of the following deprecated or banned APIs/packages:

- `google.maps.Marker` or `@vis.gl/react-google-maps` legacy `<Marker>`
- `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect`
- `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`
- `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`
- `PinElement.element` or `PinElement.glyph`
- `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` (`<gmpx-*>`)
- `@googlemaps/react` (requires React >= 19; this workspace pins React 18)
- Hardcoded API keys, `innerHTML`, `0.0.0.0` server bindings, or shadowing global `Map` without aliasing `{ Map as GoogleMap }`

## Key Implementation Files

- [`package.json`](package.json) — React 18 pinned dependencies and latest `@vis.gl/react-google-maps` + `deck.gl` packages
- [`vite.config.ts`](vite.config.ts) — `127.0.0.1`-bound Vite dev/preview config with security headers
- [`src/App.tsx`](src/App.tsx) — Top-level `<APIProvider>`, parallel map-click enrichment, Places search, and flood-bypass routing
- [`src/components/HazardMapCanvas.tsx`](src/components/HazardMapCanvas.tsx) — `<GoogleMap>`, `<AdvancedMarker>`, `<Pin>`, `<InfoWindow>`, legend
- [`src/components/DeckHeatmapOverlay.tsx`](src/components/DeckHeatmapOverlay.tsx) — `GoogleMapsOverlay` + `HeatmapLayer` with WebGL2 detection and fallback
- [`src/components/FloodZonePolygons.tsx`](src/components/FloodZonePolygons.tsx) — Imperative `google.maps.Polygon` flood-hazard zones stored in `useRef`
- [`src/components/EvacuationRouteLayer.tsx`](src/components/EvacuationRouteLayer.tsx) — Imperative `google.maps.Polyline` evacuation route overlay
- [`src/components/PlaceSearchWidget.tsx`](src/components/PlaceSearchWidget.tsx) — Imperative `PlaceAutocompleteElement` wrapper (`gmp-select`)
- [`src/utils/geometryAvoidance.ts`](src/utils/geometryAvoidance.ts) — `geometry.poly.containsLocation` route intersection & safe perimeter bypass waypoint generator
- [`src/utils/weatherApi.ts`](src/utils/weatherApi.ts) — Weather API v1 `currentConditions:lookup` client
- [`src/data/miamiHazards.ts`](src/data/miamiHazards.ts) — Miami flood-hazard zone polygons and seed incident heatmap dataset

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `complete-heatmap` — Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router (Environmental & Civic Intelligence)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK + Browser CORS REST
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `deck.gl`

### Key Implementation Files

- **Map & Markers:** [`src/components/DeckHeatmapOverlay.tsx`](./src/components/DeckHeatmapOverlay.tsx), [`src/components/HazardMapCanvas.tsx`](./src/components/HazardMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/PlaceSearchWidget.tsx`](./src/components/PlaceSearchWidget.tsx), [`src/utils/weatherApi.ts`](./src/utils/weatherApi.ts)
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
