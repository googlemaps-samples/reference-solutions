# AGENTS.md — Coding Agent Guidelines

This standalone Next.js App Router + TypeScript sample implements **Field Workforce Geofenced Attendance & Site Audit Router** using modern, non-deprecated Google Maps Platform APIs and `@googlemaps/react` on React 19+.

## Modern Google Maps Platform APIs Used

- **`@googlemaps/react`** (`MapsSetup`, `MapsLibraryLoader`, `useMapsLibraries`) with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`
- **Web Components**: `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` and `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable`, `gmpDraggable`, `ongmp-click`, and `ongmp-dragend`
- **Usage Attribution ID**: `gmp_git_agentsamples_v1.0.0` (must remain configured on `<MapsSetup>` and `<gmp-map>`)
- **Geometry & Overlays**: `google.maps.geometry.poly.containsLocation`, `google.maps.geometry.encoding`, `google.maps.Polygon`, `google.maps.Polyline`, `google.maps.InfoWindow`
- **Drawing**: `terra-draw` (`TerraDraw`, `TerraDrawPolygonMode`, `TerraDrawSelectMode`) + `terra-draw-google-maps-adapter` (`TerraDrawGoogleMapsAdapter`)
- **Places API (New)**: `POST /api/places/search` -> `places.googleapis.com/v1/places:searchText` (with `Place.searchByText` fallback)
- **Routes API (v2)**: `POST /api/routes/compute` -> `routes.googleapis.com/directions/v2:computeRoutes` with `optimizeWaypointOrder: true` (with `Route.computeRoutes` fallback)
- **Geocoding API (v4)**: `GET /api/geocode/reverse` -> `geocode.googleapis.com/v4/geocode/location/{lat},{lng}` (with `Geocoder` fallback)

## Key Implementation Files

- [`app/page.tsx`](app/page.tsx) — `force-dynamic` entry point reading `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` at runtime
- [`app/layout.tsx`](app/layout.tsx) — Root HTML layout and metadata
- [`app/globals.css`](app/globals.css) — Viewport-locked split-screen layout and responsive styling
- [`components/MapsClientSetup.tsx`](components/MapsClientSetup.tsx) — Self-closing `<MapsSetup>` loader configuration
- [`components/MapsErrorBoundary.tsx`](components/MapsErrorBoundary.tsx) — React ErrorBoundary with retry around `<MapsLibraryLoader>`
- [`components/FieldOperationsWorkspace.tsx`](components/FieldOperationsWorkspace.tsx) — Main map, Terra Draw polygon controls, geofence containment check, reverse geocoding, and multi-stop audit router UI
- [`lib/austin-data.ts`](lib/austin-data.ts) — Pre-seeded Austin geofence polygons, worker GPS presets, and formatting helpers
- [`app/api/places/search/route.ts`](app/api/places/search/route.ts) — Server-side Places API (New) proxy
- [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) — Server-side Routes API (v2) proxy
- [`app/api/geocode/reverse/route.ts`](app/api/geocode/reverse/route.ts) — Server-side Geocoding API (v4) proxy
- [`next.config.ts`](next.config.ts) — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)

## Strict Prohibitions for Future Agents

NEVER introduce any of the following deprecated, disabled, or banned APIs or patterns:

1. **NEVER** use `google.maps.Marker` — always use `AdvancedMarkerElement` / `<gmp-advanced-marker>`.
2. **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — always use `Place.searchByText`, `Place.searchNearby`, `PlaceAutocompleteElement` (`gmp-select`), or Places API (New) REST endpoints via server Route Handlers.
3. **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — always use `Route.computeRoutes` or Routes API v2 REST endpoints via server Route Handlers.
4. **NEVER** use `google.maps.drawing` or `google.maps.visualization.HeatmapLayer` — use `terra-draw` + `terra-draw-google-maps-adapter` for drawing.
5. **NEVER** install or import `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
6. **NEVER** call `places.googleapis.com`, `routes.googleapis.com`, or `geocode.googleapis.com` directly from client-side `fetch()`; always route through Next.js Route Handlers (`/api/...`) or use Maps JS SDK libraries.
7. **NEVER** hardcode API keys or use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.
8. **NEVER** add `output: 'export'` or `output: 'standalone'` to [`next.config.ts`](next.config.ts).

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `driving-and-geofencing` — Field Workforce Geofenced Attendance & Site Audit Router (Logistics, Dispatch & Tracking)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `terra-draw`
- **Server `/api/*` Proxy Routes:** `/api/geocode/reverse`, `/api/places/search`, `/api/routes/compute`

### Key Implementation Files

- **Map & Markers:** [`components/FieldOperationsWorkspace.tsx`](./components/FieldOperationsWorkspace.tsx)
- **Places, Routes & Geo Services:** [`components/FieldOperationsWorkspace.tsx`](./components/FieldOperationsWorkspace.tsx)
- **Backend API Proxy:** [`app/api/geocode/reverse/route.ts`](./app/api/geocode/reverse/route.ts), [`app/api/places/search/route.ts`](./app/api/places/search/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts)
- **App Entry & Config:** [`app/page.tsx`](./app/page.tsx), [`next.config.ts`](./next.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx next start --hostname 127.0.0.1 --port 4173
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
