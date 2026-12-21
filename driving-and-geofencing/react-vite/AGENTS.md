# Coding Agent Instructions (`react-vite`)

This workspace implements **Field Workforce Geofenced Attendance & Site Audit Router** using **React 19 + Vite + TypeScript + `@googlemaps/react`**.

## Modern Google Maps Platform APIs Used

- **`@googlemaps/react`**:
  - `<MapsSetup options={MAPS_OPTIONS} />` (self-closing sibling at root; `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`).
  - `<MapsLibraryLoader libraries={MAP_LIBRARIES}>` wrapped in `<MapsErrorBoundary>`.
  - `useMapsLibrary()` hooks for `'maps'`, `'places'`, `'routes'`, `'geocoding'`, `'geometry'`.
- **Native Web Components (`<gmp-*>`) with camelCase JSX props**:
  - `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>`
  - `<gmp-advanced-marker gmpClickable ongmp-click={...}>` (`AdvancedMarkerElement`)
  - `<gmp-place-autocomplete ongmp-select={...}>` (`PlaceAutocompleteElement`)
- **Modern SDK Classes**:
  - `Place.searchByText(...)` and `event.placePrediction.toPlace()` + `place.fetchFields(...)`
  - `Route.computeRoutes(...)` with `optimizeWaypointOrder: true`, `fields: ['path', 'optimizedIntermediateWaypointIndices', 'distanceMeters', 'durationMillis', 'legs']`, and `route.createPolylines(...)`
  - `Geocoder.geocode({ location })`
  - `google.maps.geometry.poly.containsLocation(point, polygon)`
- **Geofence Drawing**:
  - `terra-draw` + `terra-draw-google-maps-adapter` attached to `mapElementRef.current.innerMap`.

## Key Implementation Files

- `src/App.tsx`: Root shell, `<MapsSetup />`, `<MapsErrorBoundary>`, `<MapsLibraryLoader>`, and 56px operational header.
- `src/components/MapWorkspace.tsx`: `<gmp-map>`, `<gmp-advanced-marker>` pins, Terra Draw adapter lifecycle, `containsLocation` geofence checks, `Geocoder`, `Place.searchByText`, and `Route.computeRoutes`.
- `src/components/OperationsSidebar.tsx`: Worker GPS & Attendance card, Geofence Zones & Terra Draw card, and Multi-Stop Audit Router card (`<gmp-place-autocomplete>` + route stop list).
- `src/components/MapsErrorBoundary.tsx`: Error boundary for Maps library loading failures.
- `src/data/austinGeofences.ts`: Pre-seeded Austin geofence polygons and simulated worker GPS presets.
- `src/types.ts`: Shared TypeScript domain interfaces.

## Non-Negotiable Rules for Future Edits

1. **NEVER introduce deprecated or disabled Google Maps APIs**:
   - No `google.maps.Marker` (always `AdvancedMarkerElement` / `<gmp-advanced-marker>`).
   - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (always `PlaceAutocompleteElement` / `Place.searchByText` / `AutocompleteSuggestion`).
   - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (always `Route.computeRoutes` / Routes API v2).
   - No `google.maps.drawing` (always `terra-draw` + `terra-draw-google-maps-adapter`).
   - No `google.maps.visualization.HeatmapLayer`.
   - No retired `gmp-placeselect` event (always `gmp-select`).
   - No `PinElement.element` or `PinElement.glyph` (use `PinElement` directly with `glyphText` / `glyphSrc`).
2. **NEVER install banned wrapper packages**:
   - Do not install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **NEVER hardcode API keys** in source files or `.env.example`. Always load from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`.
4. **Preserve usage attribution**: Keep `gmp_git_agentsamples_v1.0.0` in `internalUsageAttributionIds` and `solutionChannel`.
5. **Prevent camera resets & `useEffect` loops**: Keep `<gmp-map>` non-primitive props (`center`, `internalUsageAttributionIds`, `style`) and event handlers (`ongmp-*`) reference-stable across renders.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `driving-and-geofencing` — Field Workforce Geofenced Attendance & Site Audit Router (Logistics, Dispatch & Tracking)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/components/MapWorkspace.tsx`](./src/components/MapWorkspace.tsx)
- **Places, Routes & Geo Services:** [`src/components/MapWorkspace.tsx`](./src/components/MapWorkspace.tsx), [`src/components/OperationsSidebar.tsx`](./src/components/OperationsSidebar.tsx)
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
