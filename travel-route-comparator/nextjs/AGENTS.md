# Agent Instructions (`nextjs` — Travel Route Comparator)

This standalone Next.js App Router + TypeScript application implements the **Multi-Modal Commute Comparator & Trail Elevation Tracker** using modern, zero-deprecation Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **React 19 Loader & Web Components (`@googlemaps/react`):**
  - Self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` in [`src/app/layout.tsx`](src/app/layout.tsx)
  - `<MapsLibraryLoader>` wrapped in `<MapsErrorBoundary>` inside [`src/components/TravelRouteComparator.tsx`](src/components/TravelRouteComparator.tsx)
  - `<gmp-map>` (`MapElement`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` in [`src/components/RouteMapView.tsx`](src/components/RouteMapView.tsx)
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) for origin, destination, and synchronized elevation hover indicator
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`) in [`src/components/PlaceSearchInput.tsx`](src/components/PlaceSearchInput.tsx)
- **Maps JS SDK Programmatic Libraries (Fallback & Overlays):**
  - `google.maps.Polyline` and `google.maps.BicyclingLayer` via `mapRef.current?.innerMap`
  - `Place.searchByText`, `Route.computeRoutes`, and `ElevationService.getElevationAlongPath` in [`src/lib/route-client.ts`](src/lib/route-client.ts)
- **Server-Side BFF Route Handlers (CORS-safe):**
  - `places.googleapis.com/v1/places:searchText` via [`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts)
  - `places.googleapis.com/v1/places:autocomplete` via [`src/app/api/places/autocomplete/route.ts`](src/app/api/places/autocomplete/route.ts)
  - `routes.googleapis.com/directions/v2:computeRoutes` via [`src/app/api/routes/compute/route.ts`](src/app/api/routes/compute/route.ts)
  - `maps.googleapis.com/maps/api/elevation/json` via [`src/app/api/elevation/profile/route.ts`](src/app/api/elevation/profile/route.ts)

## Key Implementation Files

- [`next.config.ts`](next.config.ts) — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)
- [`src/app/layout.tsx`](src/app/layout.tsx) — `force-dynamic` runtime key lookup and `<MapsSetup />`
- [`src/app/page.tsx`](src/app/page.tsx) — Dynamic entry point
- [`src/app/globals.css`](src/app/globals.css) — Viewport-locked split-screen layout and responsive map/chart sizing
- [`src/components/TravelRouteComparator.tsx`](src/components/TravelRouteComparator.tsx) — Multi-modal comparator state, live seeding, and modifier controls
- [`src/components/RouteMapView.tsx`](src/components/RouteMapView.tsx) — `<gmp-map>`, `<gmp-advanced-marker>`, polylines, and bicycling layer
- [`src/components/PlaceSearchInput.tsx`](src/components/PlaceSearchInput.tsx) — `<gmp-place-autocomplete>` wrapper
- [`src/components/ElevationProfileChart.tsx`](src/components/ElevationProfileChart.tsx) — Interactive 64-sample SVG elevation & slope grade chart
- [`src/lib/route-client.ts`](src/lib/route-client.ts) — BFF client calls with Maps JS SDK fallbacks
- [`src/lib/polyline.ts`](src/lib/polyline.ts) — Encoded polyline decoder/encoder, distance math, and elevation gain/grade computation

## Strict Prohibitions for Future Agents

NEVER introduce any of the following deprecated, disabled, or banned patterns into this repository:
- Legacy `google.maps.Marker` (always use `AdvancedMarkerElement` / `<gmp-advanced-marker>`)
- Legacy `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or `gmp-placeselect`
- Legacy `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`
- Legacy `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`
- Legacy `@googlemaps/js-api-loader` v1 (`new Loader(...).load()`), `@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`)
- Deprecated `PinElement.element` or `PinElement.glyph`
- Direct browser `fetch()` calls to `places.googleapis.com`, `routes.googleapis.com`, `addressvalidation.googleapis.com`, or `maps.googleapis.com`
- Hardcoded API keys, `innerHTML` / `outerHTML` / `document.write` / `insertAdjacentHTML`, or `0.0.0.0` host bindings

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `travel-route-comparator` — Multi-Modal Commute Comparator & Trail Elevation Tracker (Travel, Navigation & Itineraries)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/elevation/profile`, `/api/places/autocomplete`, `/api/places/search`, `/api/routes/compute`

### Key Implementation Files

- **Map & Markers:** [`src/components/RouteMapView.tsx`](./src/components/RouteMapView.tsx)
- **Places, Routes & Geo Services:** [`src/components/PlaceSearchInput.tsx`](./src/components/PlaceSearchInput.tsx), [`src/lib/route-client.ts`](./src/lib/route-client.ts)
- **Backend API Proxy:** [`src/app/api/elevation/profile/route.ts`](./src/app/api/elevation/profile/route.ts), [`src/app/api/places/autocomplete/route.ts`](./src/app/api/places/autocomplete/route.ts), [`src/app/api/places/search/route.ts`](./src/app/api/places/search/route.ts), [`src/app/api/routes/compute/route.ts`](./src/app/api/routes/compute/route.ts)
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
