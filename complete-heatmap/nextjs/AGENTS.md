# AGENTS.md — Coding Agent Guidelines for `complete-heatmap/nextjs`

This repository implements the **Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router** using **Next.js App Router + TypeScript + `@googlemaps/react` + Route Handler BFF Proxies**.

## Modern Google Maps Platform APIs Used

- **`@googlemaps/react` (`^1.0.0`)**:
  - Self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` in [`src/app/layout.tsx`](src/app/layout.tsx)
  - `<MapsLibraryLoader libraries={MAPS_LIBRARIES}>` wrapped in [`MapsErrorBoundary`](src/components/MapsErrorBoundary.tsx)
  - Native `<gmp-map>` web component with camelCase props (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={ATTRIBUTION_IDS}`)
  - `useMapsLibrary('core' | 'maps' | 'marker' | 'geometry')` inside [`src/components/HazardMapCanvas.tsx`](src/components/HazardMapCanvas.tsx)
- **Maps JavaScript API**: `AdvancedMarkerElement`, `PinElement` (`glyphText`, `background`, `borderColor`, `glyphColor`), `Polygon`, `Polyline`, `InfoWindow`, `OverlayView` (Canvas 2D fallback), `geometry.poly.containsLocation`, `geometry.encoding.decodePath`
- **deck.gl**: `HeatmapLayer` (`@deck.gl/aggregation-layers`) + `GoogleMapsOverlay` (`@deck.gl/google-maps`) with automatic WebGL2 detection and graceful Canvas 2D fallback
- **Server BFF Route Handlers (`src/app/api/*`)**:
  - Places API (New): `POST https://places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`
  - Routes API v2: `POST https://routes.googleapis.com/directions/v2:computeRoutes` with `X-Goog-FieldMask` and `via: true` intermediates
  - Geocoding API: `GET https://maps.googleapis.com/maps/api/geocode/json`
  - Elevation API: `GET https://maps.googleapis.com/maps/api/elevation/json`
  - Weather API v1: `GET https://weather.googleapis.com/v1/currentConditions:lookup`

## Key Implementation Files

- [`src/app/layout.tsx`](src/app/layout.tsx) — Dynamic root layout (`force-dynamic`) configuring `<MapsSetup>`
- [`src/app/page.tsx`](src/app/page.tsx) — Entry page checking runtime API key presence
- [`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts) — Places API (New) Text Search proxy
- [`src/app/api/routes/compute/route.ts`](src/app/api/routes/compute/route.ts) — Routes API v2 `computeRoutes` proxy
- [`src/app/api/geocode/reverse/route.ts`](src/app/api/geocode/reverse/route.ts) — Geocoding API reverse proxy
- [`src/app/api/elevation/route.ts`](src/app/api/elevation/route.ts) — Elevation API proxy
- [`src/app/api/weather/current/route.ts`](src/app/api/weather/current/route.ts) — Weather API `currentConditions:lookup` proxy
- [`src/components/HazardPortalShell.tsx`](src/components/HazardPortalShell.tsx) — Client state & BFF orchestration
- [`src/components/HazardMapCanvas.tsx`](src/components/HazardMapCanvas.tsx) — `<gmp-map>`, deck.gl heatmap, polygons, markers, route polyline
- [`src/components/CivicControlSidebar.tsx`](src/components/CivicControlSidebar.tsx) — Incident reporter, route summary, shelter list
- [`src/lib/geo-avoidance.ts`](src/lib/geo-avoidance.ts) — Flood polygon intersection & bypass waypoint utilities
- [`src/lib/canvas-heatmap-overlay.ts`](src/lib/canvas-heatmap-overlay.ts) — WebGL2 probe & headless Canvas 2D fallback
- [`src/lib/miami-hazards.ts`](src/lib/miami-hazards.ts) — Miami flood zones, center coordinates, and baseline incidents

## Strict Prohibitions for Future Agents

NEVER introduce any deprecated, disabled, or banned Google Maps Platform APIs or wrappers:
- **NEVER** use `google.maps.Marker` — use `AdvancedMarkerElement` + `PinElement`.
- **NEVER** use `PinElement.element` or `PinElement.glyph` — use `PinElement` directly with `glyphText` / `glyphSrc`.
- **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — use Places API (New) or `PlaceAutocompleteElement` (`gmp-select`).
- **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use Routes API v2 (`computeRoutes` / `Route.computeRoutes`).
- **NEVER** use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
- **NEVER** install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- **NEVER** call CORS-restricted `*.googleapis.com` REST endpoints directly from browser `fetch()`; keep them behind `src/app/api/*` Route Handlers.
- **NEVER** use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`; construct `InfoWindow` DOM nodes with `document.createElement()` and `textContent`.
- **NEVER** hardcode API keys or set `output: 'export'` / `output: 'standalone'` in `next.config.ts`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `complete-heatmap` — Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router (Environmental & Civic Intelligence)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `deck.gl`
- **Server `/api/*` Proxy Routes:** `/api/elevation`, `/api/geocode/reverse`, `/api/places/search`, `/api/routes/compute`, `/api/weather/current`

### Key Implementation Files

- **Map & Markers:** [`src/components/HazardMapCanvas.tsx`](./src/components/HazardMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`src/components/HazardPortalShell.tsx`](./src/components/HazardPortalShell.tsx)
- **Backend API Proxy:** [`src/app/api/elevation/route.ts`](./src/app/api/elevation/route.ts), [`src/app/api/geocode/reverse/route.ts`](./src/app/api/geocode/reverse/route.ts), [`src/app/api/places/search/route.ts`](./src/app/api/places/search/route.ts), [`src/app/api/routes/compute/route.ts`](./src/app/api/routes/compute/route.ts), [`src/app/api/weather/current/route.ts`](./src/app/api/weather/current/route.ts)
- **App Entry & Config:** [`next.config.ts`](./next.config.ts), [`src/app/page.tsx`](./src/app/page.tsx)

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
