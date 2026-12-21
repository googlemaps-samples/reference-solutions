# Agent Guidelines — `driving-and-geofencing/react18-vite`

This standalone project implements the **Field Workforce Geofenced Attendance & Site Audit Router** using **React 18**, **Vite**, **TypeScript**, **`@vis.gl/react-google-maps`**, and **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`).

## Modern Google Maps Platform APIs in Use

- **`<APIProvider>` & `<Map>`** from `@vis.gl/react-google-maps` with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
- **`AdvancedMarkerElement`** via `<AdvancedMarker>`, `<Pin glyphText={...} />`, and `<InfoWindow>` (`marker` / `maps` libraries)
- **`Place.searchByText`** (`places` library — Places API New) for discovering Austin retail audit sites
- **`Route.computeRoutes`** (`routes` library — Routes API v2) with `optimizeWaypointOrder: true` and `optimizedIntermediateWaypointIndices`
- **`Geocoder.geocode`** (`geocoding` library) for reverse-geocoding worker coordinates
- **`geometry.poly.containsLocation`** (`geometry` library) for evaluating worker entry/exit against polygon geofences
- **Terra Draw (`TerraDraw` + `TerraDrawGoogleMapsAdapter`)** with `TerraDrawPolygonMode` and `TerraDrawSelectMode` for custom polygon geofence authoring

## Key Implementation Files

- `src/App.tsx`: Root application shell, `<APIProvider>` configuration (`VITE_GOOGLE_MAPS_API_KEY`), and state coordination
- `src/components/HeaderBar.tsx`: 56px operational header displaying active zone count, clock-in eligibility, and route totals
- `src/components/OperationsSidebar.tsx`: 380px split sidebar with Worker GPS presets, Geofence Zones list, and Multi-Stop Audit Router
- `src/components/AuditMapCanvas.tsx`: Map canvas, floating Terra Draw toolbar (`#terra-draw-toolbar`), pre-seeded `Polygon` overlays, route `Polyline`, and `<AdvancedMarker>` / `<Pin>` / `<InfoWindow>` rendering
- `src/hooks/useGeofenceAndGeocoding.ts`: `geometry.poly.containsLocation` geofence evaluator and `Geocoder` reverse-geocoding hook
- `src/hooks/useAuditRouter.ts`: `Place.searchByText` discovery and `Route.computeRoutes` waypoint optimization hook
- `src/data/austinSeedData.ts`: Austin center coordinates, 3 pre-seeded site geofence polygons, and inside/outside worker GPS presets
- `src/types/geofencing.ts`: Domain TypeScript interfaces
- `vite.config.ts`: Vite config bound to `127.0.0.1` with security headers middleware

## Mandatory Agent Guardrails

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
   - No `google.maps.Marker` (always use `AdvancedMarkerElement` / `<AdvancedMarker>`).
   - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (always use `Place.searchByText`, `Place.searchNearby`, `PlaceAutocompleteElement`, or `AutocompleteSuggestion.fetchAutocompleteSuggestions`).
   - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (always use `Route.computeRoutes` or Routes API v2).
   - No `google.maps.drawing` (always use Terra Draw) and no `google.maps.visualization.HeatmapLayer`.
   - No deprecated `PinElement.element` or `PinElement.glyph` (use `Pin` with `glyphText` / `glyphSrc`).
2. **NEVER install banned wrapper libraries:**
   - Do not install `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
   - Do not upgrade to `@googlemaps/react` unless migrating the entire project to React 19+.
3. **Preserve usage attribution & security rules:**
   - Keep `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` on `<Map>` and `Route.computeRoutes`.
   - Never hardcode API keys in source files or `.env.example`; read strictly from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`.
   - Do not shadow JavaScript's global `Map` constructor when importing `{ Map }` from `@vis.gl/react-google-maps` (use `import { Map as GoogleMap }`).
4. **Prevent `useEffect` request loops:**
   - Keep primitive dependencies on effects that invoke Google Maps APIs and retain `inFlightRef` / `lastFetchedKeyRef` guards for React 18 `<StrictMode>`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `driving-and-geofencing` — Field Workforce Geofenced Attendance & Site Audit Router (Logistics, Dispatch & Tracking)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/components/AuditMapCanvas.tsx`](./src/components/AuditMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`src/hooks/useAuditRouter.ts`](./src/hooks/useAuditRouter.ts), [`src/hooks/useGeofenceAndGeocoding.ts`](./src/hooks/useGeofenceAndGeocoding.ts)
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
