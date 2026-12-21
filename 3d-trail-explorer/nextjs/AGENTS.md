# AGENTS.md — Next.js App Router (`@googlemaps/react` + Route Handlers)

This repository implements the **Lake Tahoe 3D Trail Explorer** using Next.js App Router, React 19, TypeScript, and `@googlemaps/react`.

## Modern Google Maps Platform APIs Used

- **Usage Attribution:** `gmp_git_agentsamples_v1.0.0` passed via `solutionChannel` in `<MapsSetup>` and `internalUsageAttributionIds` on `<gmp-map-3d>` and `<gmp-place-autocomplete>`.
- **Photorealistic 3D Maps (`maps3d`):**
  - `Map3DElement` (`<gmp-map-3d>` with `mode="SATELLITE"` / `"HYBRID"`, `flyCameraTo()`, and `ongmp-*` camera events)
  - `Polyline3DElement` (`<gmp-polyline-3d>` using `path`, `strokeColor="rgb(255, 0, 0)"`, `strokeWidth={8}`, `altitudeMode="RELATIVE_TO_GROUND"`, `extruded`)
  - `Marker3DInteractiveElement` (`<gmp-marker-3d-interactive>` listening to `ongmp-click`)
  - `PopoverElement` (`<gmp-popover>` anchored via `positionAnchor`)
- **Markers (`marker`):** `PinElement` (`glyphText`, `background`, `borderColor`, `glyphColor`, `scale`) appended via `marker.replaceChildren(pin)`.
- **Places API (New) (`places`):** `PlaceAutocompleteElement` (`<gmp-place-autocomplete>` listening to `ongmp-select` + `event.placePrediction.toPlace().fetchFields(...)`), `Place.searchByText()`, and server-side BFF proxies (`places:searchText`, `places:autocomplete`) with explicit `X-Goog-FieldMask`.
- **Elevation API (`elevation`):** Server-side `/api/elevation/profile` BFF proxy and client fallback `ElevationService.getElevationAlongPath` / `getElevationForLocations`.

## Key Implementation Files

- [`src/app/layout.tsx`](src/app/layout.tsx) — Configures `export const dynamic = 'force-dynamic'` and self-closing `<MapsSetup>` with runtime `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` lookup.
- [`src/app/page.tsx`](src/app/page.tsx) — Server entry checking API key availability and rendering `TrailExplorerShell`.
- [`src/components/TrailExplorerShell.tsx`](src/components/TrailExplorerShell.tsx) — Main client orchestrator for guided chapter tours, auto-play, Places search, and Elevation profile loading.
- [`src/components/Map3DCanvas.tsx`](src/components/Map3DCanvas.tsx) — `<gmp-map-3d>` canvas, extruded red 3D trail polyline, chapter markers, and 3D popover.
- [`src/components/TrailMarker3D.tsx`](src/components/TrailMarker3D.tsx) — Interactive 3D marker wrapper attaching `PinElement`.
- [`src/components/PlaceAutocompleteWidget.tsx`](src/components/PlaceAutocompleteWidget.tsx) — `<gmp-place-autocomplete>` widget (`ongmp-select`).
- [`src/components/ElevationProfileChart.tsx`](src/components/ElevationProfileChart.tsx) — Interactive SVG elevation chart and trail metrics summary.
- [`src/components/MapsErrorBoundary.tsx`](src/components/MapsErrorBoundary.tsx) — React ErrorBoundary wrapping `<MapsLibraryLoader>`.
- [`src/lib/trail-data.ts`](src/lib/trail-data.ts) — Lake Tahoe Emerald Bay trail coordinates, 5 camera tour stops, and elevation metrics math.
- [`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts) — Places API (New) Text Search BFF proxy.
- [`src/app/api/places/autocomplete/route.ts`](src/app/api/places/autocomplete/route.ts) — Places API (New) Autocomplete BFF proxy.
- [`src/app/api/elevation/profile/route.ts`](src/app/api/elevation/profile/route.ts) — Elevation API BFF proxy.

## Strict Zero-Deprecation Guardrails for Coding Agents

Future coding agents modifying this repository **MUST NEVER** introduce deprecated or disabled Google Maps Platform APIs or patterns:

1. **NEVER** use `google.maps.Marker` — use `Marker3DInteractiveElement` / `AdvancedMarkerElement` with `PinElement` (`glyphText`, `glyphSrc`; never deprecated `PinElement.element` or `PinElement.glyph`).
2. **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — use `PlaceAutocompleteElement` (`ongmp-select`), `Place.searchByText`, `Place.searchNearby`, or the `/api/places/*` BFF endpoints.
3. **NEVER** listen to retired `gmp-placeselect` — always use `gmp-select` (`ongmp-select` in JSX).
4. **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use `Route.computeRoutes()` or Routes API v2 via server BFF.
5. **NEVER** use deprecated `Polyline3DElement.coordinates` — always use `path`.
6. **NEVER** install banned wrappers (`@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
7. **NEVER** call `places.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com` REST endpoints directly from browser `fetch()` — route through `/api/...` Route Handlers.
8. **NEVER** hardcode API keys or pass `mapId="DEMO_MAP_ID"` to `<gmp-map-3d>`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `3d-trail-explorer` — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (Advanced Spatial Analytics & 3D)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `elevation`, `maps`, `maps3d`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/elevation/profile`, `/api/places/autocomplete`, `/api/places/search`

### Key Implementation Files

- **Map & Markers:** [`src/components/Map3DCanvas.tsx`](./src/components/Map3DCanvas.tsx), [`src/components/TrailExplorerShell.tsx`](./src/components/TrailExplorerShell.tsx)
- **Places, Routes & Geo Services:** [`src/components/PlaceAutocompleteWidget.tsx`](./src/components/PlaceAutocompleteWidget.tsx), [`src/components/TrailExplorerShell.tsx`](./src/components/TrailExplorerShell.tsx)
- **Backend API Proxy:** [`src/app/api/elevation/profile/route.ts`](./src/app/api/elevation/profile/route.ts), [`src/app/api/places/autocomplete/route.ts`](./src/app/api/places/autocomplete/route.ts), [`src/app/api/places/search/route.ts`](./src/app/api/places/search/route.ts)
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
