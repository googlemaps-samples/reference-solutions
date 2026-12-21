# Agent Guidelines — NYC Spatial Intelligence Workbench (`nextjs`)

This repository is a standalone **Next.js App Router + TypeScript** spatial analytics workbench built on **React 19** and **`@googlemaps/react`**.

## Modern Google Maps Platform APIs Used

- **Usage Attribution:** `gmp_git_agentsamples_v1.0.0` passed via `solutionChannel` on `<MapsSetup>` and `internalUsageAttributionIds` on `<gmp-map>` and `<gmp-place-autocomplete>`.
- **2D / Vector Map:** `<gmp-map>` (`mapId="DEMO_MAP_ID"`) via `@googlemaps/react` with `<MapsSetup>` (self-closing) and `<MapsLibraryLoader libraries={['core', 'maps', 'marker', 'places', 'elevation']}>`.
- **Markers:** `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable` and `ongmp-click`.
- **Place Autocomplete:** `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields({ fields: [...] })`).
- **Places API (New):** Server-side BFF proxy calling `https://places.googleapis.com/v1/places:searchText` with `X-Goog-Api-Key` and explicit `X-Goog-FieldMask`.
- **Elevation API:** Server-side BFF proxy calling `https://maps.googleapis.com/maps/api/elevation/json`.
- **Spatial Drawing & Overlays:** `terra-draw` + `terra-draw-google-maps-adapter` (`isolatedData: true`, `forwardMapElementEvents: true`) and `@deck.gl/google-maps` (`GoogleMapsOverlay`, `ScatterplotLayer`, `HexagonLayer`) with a graceful 2D Canvas `OverlayView` fallback when WebGL2 is unavailable.

## Key Implementation Files

- [`app/layout.tsx`](app/layout.tsx) — Dynamic root layout (`force-dynamic`) reading `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` at runtime and rendering self-closing `<MapsSetup>`.
- [`app/page.tsx`](app/page.tsx) — Dynamic entry page validating runtime API key presence.
- [`app/globals.css`](app/globals.css) — Viewport-locked desktop split-screen layout (`100vh`) and responsive mobile stacking (`min-height: 560px` map canvas).
- [`app/api/places/search/route.ts`](app/api/places/search/route.ts) — Next.js Route Handler proxying Places API (New) Text Search.
- [`app/api/elevation/route.ts`](app/api/elevation/route.ts) — Next.js Route Handler proxying Google Maps Elevation API.
- [`components/SpatialWorkbench.tsx`](components/SpatialWorkbench.tsx) — Interactive GIS workbench client component (`<gmp-map>`, GeoJSON Data Layer, deck.gl / Canvas fallback, Terra Draw toolbar, sidebar analytics).
- [`components/CanvasFallbackOverlay.ts`](components/CanvasFallbackOverlay.ts) — 2D Canvas `OverlayView` fallback when WebGL2 is unavailable.
- [`components/MapsErrorBoundary.tsx`](components/MapsErrorBoundary.tsx) — React ErrorBoundary wrapping `<MapsLibraryLoader>`.
- [`lib/nycData.ts`](lib/nycData.ts) — NYC district GeoJSON polygons and deterministic 2,400-sensor telemetry generator.
- [`lib/spatialMath.ts`](lib/spatialMath.ts) — Point-in-polygon filtering, geodesic polygon area ($\text{km}^2$), elevation sampling, and WebGL2 detection.
- [`lib/types.ts`](lib/types.ts) — Shared TypeScript interfaces.
- [`next.config.ts`](next.config.ts) — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).

## Strict Zero-Deprecation & Security Rules for Coding Agents

NEVER introduce any of the following deprecated or disallowed patterns:
- NEVER use `google.maps.Marker` (always use `AdvancedMarkerElement` / `<gmp-advanced-marker>`).
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (always use `PlaceAutocompleteElement` / `<gmp-place-autocomplete>`, `Place`, or Places API New endpoints).
- NEVER listen to retired `gmp-placeselect` (always use `ongmp-select` / `gmp-select`).
- NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (always use `Route.computeRoutes` or Routes API v2).
- NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing` (always use deck.gl and Terra Draw).
- NEVER install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- NEVER wrap children inside `<MapsSetup>` or pass kebab-case attributes to `<gmp-*>` elements in standard hydrated React mode.
- NEVER hardcode API keys or call CORS-restricted `googleapis.com` endpoints directly from browser `fetch()`.
- NEVER use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `spatial-intelligence` — Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics (Advanced Spatial Analytics & 3D)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `maps`, `marker`, `places`
- **Geo Libraries:** `deck.gl`, `terra-draw`
- **Server `/api/*` Proxy Routes:** `/api/elevation`, `/api/places/search`

### Key Implementation Files

- **Map & Markers:** [`components/SpatialWorkbench.tsx`](./components/SpatialWorkbench.tsx)
- **Places, Routes & Geo Services:** [`components/SpatialWorkbench.tsx`](./components/SpatialWorkbench.tsx)
- **Backend API Proxy:** [`app/api/elevation/route.ts`](./app/api/elevation/route.ts), [`app/api/places/search/route.ts`](./app/api/places/search/route.ts)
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
