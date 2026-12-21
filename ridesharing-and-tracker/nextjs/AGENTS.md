# AGENTS.md — Next.js Ridesharing & Live Driver Tracker

## Modern Google Maps Platform APIs Used

This standalone Next.js App Router + TypeScript application uses **only modern, zero-deprecation Google Maps Platform APIs** with usage attribution `gmp_git_agentsamples_v1.0.0`:

- **Maps JavaScript API (`@googlemaps/react` ^1.0.0):**
  - `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` (self-closing in `app/layout.tsx`)
  - `<MapsLibraryLoader libraries={MAP_LIBRARIES}>` wrapped inside `<MapsErrorBoundary>`
  - `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>`
  - `AdvancedMarkerElement` (`<gmp-advanced-marker>` and imperative `markerLib.AdvancedMarkerElement` for 60fps animated vehicle tracking)
  - `geometry` library (`encoding.decodePath`, `encoding.encodePath`, `spherical.computeDistanceBetween`, `spherical.computeHeading`, `spherical.interpolate`)
- **Places API (New):**
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields({ fields: ['id', 'displayName', 'formattedAddress', 'location'] })`)
  - Server Route Handler `POST /api/places/search` -> `https://places.googleapis.com/v1/places:searchText` with explicit `X-Goog-FieldMask` (plus `Place.searchByText` client fallback)
- **Routes API v2:**
  - Server Route Handler `POST /api/routes/compute` -> `https://routes.googleapis.com/directions/v2:computeRoutes` with `TRAFFIC_AWARE_OPTIMAL`, `requestedReferenceRoutes: ['FUEL_EFFICIENT']`, `extraComputations: ['FUEL_CONSUMPTION']`, and explicit `X-Goog-FieldMask` (plus `Route.computeRoutes` client fallback)
  - Server Route Handler `POST /api/routes/matrix` -> `https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` with explicit `X-Goog-FieldMask` (plus `RouteMatrix.computeRouteMatrix` client fallback)

## Key Implementation Files

- `app/layout.tsx` — Dynamic RootLayout reading `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` at runtime and rendering self-closing `<MapsSetup />`.
- `app/page.tsx` — Dynamic Server Component entrypoint passing key availability to the client workspace.
- `app/globals.css` — Viewport-locked desktop split-screen layout (`height: 100vh; overflow: hidden`) and responsive mobile rules.
- `app/api/places/search/route.ts` — BFF Route Handler proxying Places API (New) Text Search.
- `app/api/routes/compute/route.ts` — BFF Route Handler proxying Routes API v2 `computeRoutes` (Fastest + Eco-Friendly + Fuel Consumption).
- `app/api/routes/matrix/route.ts` — BFF Route Handler proxying Routes API v2 `computeRouteMatrix` for candidate driver ETA evaluation.
- `components/MapsErrorBoundary.tsx` — React `<ErrorBoundary>` with retry support for Maps library load errors.
- `components/RideshareWorkspace.tsx` — Trip Planner, Fastest vs. Eco comparison, Fare Estimator, and Live Driver Dispatch sidebar & state orchestration.
- `components/RideshareMap.tsx` — Interactive `<gmp-map>`, `<gmp-advanced-marker>` pins, `Polyline` overlays, floating route legend, and `requestAnimationFrame` driver animation.
- `lib/types.ts` — Shared TypeScript interfaces.
- `lib/rideshare.ts` — Los Angeles seed queries, candidate driver fleet, fare calculation, and eco comparison math.
- `next.config.ts` — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`); no static export.

## Mandatory Agent Guardrails

Future coding agents modifying this repository **MUST NEVER** introduce deprecated or banned APIs/packages:
- NEVER use `google.maps.Marker` (always use `AdvancedMarkerElement`).
- NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect` (always use `PlaceAutocompleteElement` with `gmp-select`, `Place.searchByText`, or `places:searchText`).
- NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (always use Routes API v2 or `Route.computeRoutes` / `RouteMatrix.computeRouteMatrix`).
- NEVER install legacy wrapper packages (`@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
- NEVER call `googleapis.com` REST endpoints directly from browser `fetch()` (always route through `/api/...` Route Handlers or Maps JS SDK libraries).
- NEVER wrap children inside `<MapsSetup>` or pass kebab-case HTML attributes to `<gmp-*>` elements in JSX.
- NEVER hardcode API keys or set `output: 'export'` / `output: 'standalone'` in `next.config.ts`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ridesharing-and-tracker` — Rideshare Booking, Fare Estimator & Live Driver Tracking (Logistics, Dispatch & Tracking)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`components/RideshareMap.tsx`](./components/RideshareMap.tsx), [`components/RideshareWorkspace.tsx`](./components/RideshareWorkspace.tsx)
- **Places, Routes & Geo Services:** [`components/RideshareWorkspace.tsx`](./components/RideshareWorkspace.tsx)
- **Backend API Proxy:** [`app/api/places/search/route.ts`](./app/api/places/search/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts), [`app/api/routes/matrix/route.ts`](./app/api/routes/matrix/route.ts)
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
