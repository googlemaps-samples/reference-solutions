# Agent Guidelines — `complete-heatmap/react-vite`

This standalone project implements the **Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router** using **React 19**, **Vite**, **TypeScript**, and **`@googlemaps/react`**.

## Modern Google Maps Platform APIs Used

- **Loader & React 19 Integration (`@googlemaps/react`)**:
  - Self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`.
  - `<MapsErrorBoundary>` + `<MapsLibraryLoader libraries={LIBRARIES}>` and `useMapsLibraries(...)`.
  - Attribution ID `gmp_git_agentsamples_v1.0.0` passed via module-scope `ATTRIBUTION_IDS` to `<gmp-map internalUsageAttributionIds={ATTRIBUTION_IDS}>`.
- **Maps & Overlays**:
  - `<gmp-map>` (`MapElement`) with `mapId="DEMO_MAP_ID"` and camelCase JSX props.
  - `deck.gl` `HeatmapLayer` (`@deck.gl/aggregation-layers`) mounted via `GoogleMapsOverlay` (`@deck.gl/google-maps`) on `innerMap`, with WebGL2 detection and graceful 2D fallback.
  - `google.maps.Polygon`, `google.maps.Polyline`, `google.maps.InfoWindow` (built with `document.createElement` + `textContent`, never `innerHTML`).
  - `AdvancedMarkerElement` + `PinElement` (`glyphText`, `marker.append(pin)`, `gmpClickable: true`, `'gmp-click'` listener).
- **Places API (New)**:
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` + `event.placePrediction.toPlace()` + `place.fetchFields(...)`.
  - `Place.searchByText` with explicit `fields` mask (avoiding `place.isOpen()` on `weekly` channel).
- **Routes API & Geometry**:
  - `Route.computeRoutes` with explicit `fields` mask and `intermediates: [{ location, via: true }]` for flood-polygon bypass detours.
  - `google.maps.geometry.poly.containsLocation` and `spherical.computeDistanceBetween`.
- **Geocoding, Elevation & Weather**:
  - `Geocoder.geocode({ location })` (Promise-based).
  - `ElevationService.getElevationForLocations({ locations })` (Promise-based).
  - Weather API `v1/currentConditions:lookup` proxied via `/api/weather/current` in `vite.config.ts`.

## Key Implementation Files

- `package.json` — React 19, `@googlemaps/react`, `@deck.gl/*`, Vite, TypeScript dependencies.
- `vite.config.ts` — Vite config and `/api/weather/current` proxy middleware (`configureServer` & `configurePreviewServer`).
- `src/App.tsx` — `<MapsSetup>`, `<MapsLibraryLoader>`, parallel enrichment, Places search, and flood-avoiding `Route.computeRoutes`.
- `src/components/MiamiHazardMap.tsx` — `<gmp-map>`, `deck.gl` `HeatmapLayer`, flood polygons, `PinElement` markers, and evacuation `Polyline`.
- `src/components/IncidentReporterCard.tsx` — `<gmp-place-autocomplete>` and civic incident report form.
- `src/components/RouteSummaryCard.tsx` — Evacuation route summary & flood avoidance toggle.
- `src/components/ShelterListCard.tsx` — Live Miami emergency shelter list & search.
- `src/utils/geometry.ts` — Flood polygon intersection detection & perimeter bypass candidate generation.
- `src/services/weatherService.ts` — Weather API client service.
- `src/data/miamiHazards.ts` — Miami center coordinates, flood-hazard polygons, and initial heatmap seed incidents.

## Mandatory Coding Rules for Future Agents

1. **NEVER introduce deprecated or legacy GMP APIs:**
   - NEVER use `google.maps.Marker` (use `AdvancedMarkerElement` + `PinElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` / `<gmp-place-autocomplete>` with `ongmp-select`, `Place.searchByText`, `Place.searchNearby`).
   - NEVER listen to retired `gmp-placeselect` (use `gmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `PinElement.element`, `PinElement.glyph`, or `marker.content = ...` (pass `PinElement` directly via `marker.append(pin)` and `glyphText` / `glyphSrc`).
   - NEVER install banned wrappers (`@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
2. **NEVER use kebab-case props on `<gmp-*>` elements in JSX** (`map-id`, etc.) or wrap children inside `<MapsSetup>`.
3. **NEVER hardcode API keys** in source files or `.env.example`, and NEVER use `innerHTML` / `outerHTML` / `insertAdjacentHTML`.
4. **NEVER call `place.isOpen()` on the `weekly` channel** (inspect `regularOpeningHours?.weekdayDescriptions` or `businessStatus` instead).

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `complete-heatmap` — Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router (Environmental & Civic Intelligence)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `deck.gl`
- **Server `/api/*` Proxy Routes:** `/api/weather/current`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/MiamiHazardMap.tsx`](./src/components/MiamiHazardMap.tsx)
- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/IncidentReporterCard.tsx`](./src/components/IncidentReporterCard.tsx), [`src/services/weatherService.ts`](./src/services/weatherService.ts)
- **Backend API Proxy:** [`vite.config.ts`](./vite.config.ts)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx)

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
