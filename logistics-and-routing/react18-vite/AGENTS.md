# Agent Instructions (`react18-vite`)

This project is a standalone React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`) implementation of the **Dallas Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard**.

## Modern Google Maps Platform APIs Used

All mapping, places, routing, and road-snapping capabilities strictly use modern, zero-deprecation Google Maps Platform APIs with usage attribution ID `gmp_git_agentsamples_v1.0.0`:

- **Maps JavaScript API (`@vis.gl/react-google-maps`):** `<APIProvider>`, `<Map>` (aliased as `GoogleMap`), `<AdvancedMarker>`, `<Pin>`, `<InfoWindow>`, `<Polyline>`, `google.maps.TrafficLayer`, `mapId="DEMO_MAP_ID"`, `clickableIcons={false}`, and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`.
- **Places API (New):** `Place.searchByText` for live Dallas logistics hub discovery and imperatively mounted `PlaceAutocompleteElement` (`gmp-select` -> `event.placePrediction.toPlace().fetchFields(...)`) for React 18 compatibility.
- **Routes API:** `Route.computeRoutes` (with `optimizeWaypointOrder` and `TRAFFIC_AWARE` routing) and `RouteMatrix.computeRouteMatrix` via `useMapsLibrary('routes')`, backed by server-side `/api/routes/compute` and `/api/routes/matrix` Vite middleware endpoints.
- **Roads API:** `https://roads.googleapis.com/v1/snapToRoads` (`interpolate=true`) proxied server-side through `POST /api/roads/snap` with `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0`.
- **Geometry Library:** `google.maps.geometry.spherical.computeDistanceBetween` and `google.maps.geometry.encoding.decodePath` via `useMapsLibrary('geometry')`.

## Key Implementation Files

- `src/App.tsx`: Top-level `<APIProvider>` wrapper, command bar status filters, and StrictMode-safe orchestration for Places, Roads, and Routes requests.
- `src/components/FleetMapCanvas.tsx`: Vector map, status-coded `AdvancedMarker` + `Pin` markers, raw vs. road-snapped `Polyline` overlays, dispatch corridor polyline, `TrafficLayer`, and anchored `InfoWindow`.
- `src/components/FleetSidebar.tsx`: Left 400px scrollable telemetry cards, GPS Trace & Roads API inspector, and Multi-Stop Dispatch & Route Matrix table.
- `src/components/PlaceAutocompleteInput.tsx`: Imperative `PlaceAutocompleteElement` DOM mounting and `gmp-select` listener for React 18.
- `src/services/gmpLogisticsService.ts`: Typed service wrappers for Roads API, Places API (New), `Route.computeRoutes`, and `RouteMatrix.computeRouteMatrix`.
- `src/data/dallasFleetData.ts`: Dallas central depot coordinates and simulated active fleet unit breadcrumbs.
- `server/gmpProxy.ts` & `vite.config.ts`: Server-side Vite BFF proxy middleware (`/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`, `/api/places/search`) for both `vite dev` and `vite preview`.

## Strict Non-Deprecation & Security Rules for Future Agents

1. **NEVER introduce deprecated/legacy GMP APIs:**
   - NEVER use `google.maps.Marker` or `@vis.gl/react-google-maps` `<Marker>` -> use `AdvancedMarker` / `AdvancedMarkerElement`.
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` -> use `Route.computeRoutes` / `RouteMatrix.computeRouteMatrix` or `/api/routes/*`.
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event -> use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion`, or `Place.searchByText`.
   - NEVER use `PinElement.element` or `PinElement.glyph` -> pass `<Pin glyphText="..." />` directly.
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
2. **NEVER install banned wrapper packages:** Do not install `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`, or `@googlemaps/react` (requires React >=19).
3. **Avoid React 18 pitfalls:**
   - Always mount `<gmp-*>` web components imperatively via `useRef` + `useEffect`.
   - Never shadow JavaScript's global `Map` constructor when importing `{ Map }` from `@vis.gl/react-google-maps`; alias it (`import { Map as GoogleMap }`) and use `Record<K, V>`.
   - Never call `googleapis.com` REST APIs (Roads, Routes, Places) directly from browser `fetch()`; use Maps JS SDK libraries or `/api/*` server proxies.
   - Never hardcode API keys or use `innerHTML` / `0.0.0.0` host binding.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `logistics-and-routing` — Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard (Logistics, Dispatch & Tracking)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Roads API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/FleetMapCanvas.tsx`](./src/components/FleetMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`server/gmpProxy.ts`](./server/gmpProxy.ts), [`src/components/PlaceAutocompleteInput.tsx`](./src/components/PlaceAutocompleteInput.tsx), [`src/services/gmpLogisticsService.ts`](./src/services/gmpLogisticsService.ts)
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
