# Agent Guidelines — Seattle EV & Roadside Dispatch (`nextjs`)

This Next.js 16 (App Router) + React 19 + TypeScript sample uses `@googlemaps/react` and Next.js Route Handlers with strictly modern, non-deprecated Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **Maps Loader & Web Components (`@googlemaps/react`)**:
  - `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` (self-closing sibling in `app/layout.tsx`)
  - `<MapsLibraryLoader libraries={['maps', 'marker', 'places', 'routes', 'geocoding', 'core']} />` wrapped in `<MapsErrorBoundary>`
  - `<gmp-map>` with `mapId="DEMO_MAP_ID"` and module-level `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpDraggable` + `ongmp-dragend` and `gmpClickable` + `ongmp-click`
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) with `ongmp-select` -> `event.placePrediction.toPlace()` + `place.fetchFields()`
- **Map Overlays (`innerMap`)**: `google.maps.Circle`, `google.maps.Polyline`, `google.maps.InfoWindow` (DOM-constructed via `document.createElement` / `textContent`, never `innerHTML`)
- **BFF Proxy Endpoints & SDK Fallbacks**:
  - `POST /api/places/nearby` -> `places.googleapis.com/v1/places:searchNearby` (fallback: `Place.searchNearby`)
  - `POST /api/places/search-text` -> `places.googleapis.com/v1/places:searchText`
  - `POST /api/routes/matrix` -> `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` (fallback: `RouteMatrix.computeRouteMatrix`)
  - `POST /api/routes/compute` -> `routes.googleapis.com/directions/v2:computeRoutes` (fallback: `Route.computeRoutes`)
  - `GET /api/geocode/reverse` -> `maps.googleapis.com/maps/api/geocode/json` (fallback: `Geocoder.geocode`)

## Key Implementation Files

- `app/layout.tsx` — Root Server Component (`force-dynamic`) configuring `<MapsSetup />` from runtime env
- `app/page.tsx` — Entry page passing runtime API key availability to the client dashboard
- `app/globals.css` — Viewport-locked (`100vh`) responsive split-screen layout styles
- `components/MapsErrorBoundary.tsx` — React ErrorBoundary with retry button for Maps load failures
- `components/DispatchDashboard.tsx` — Main interactive Seattle dispatch dashboard, map, markers, proximity ring, route polyline, and sidebar
- `components/ProviderMarkerItem.tsx` — Memoized `<gmp-advanced-marker>` item for EV stations and auto repair providers
- `lib/dispatch-client.ts` — Client data layer calling `/api/*` Route Handlers with transparent Maps JS SDK fallback
- `lib/polyline.ts` — Encoded polyline decoder, duration/distance formatters, and weekly-safe `regularOpeningHours` evaluator
- `lib/types.ts` — Shared TypeScript types
- `lib/gmp-server.ts` — Server key lookup and upstream request header helpers
- `app/api/places/nearby/route.ts` — Places API (New) Nearby Search BFF endpoint
- `app/api/places/search-text/route.ts` — Places API (New) Text Search BFF endpoint
- `app/api/routes/matrix/route.ts` — Routes API Compute Route Matrix BFF endpoint
- `app/api/routes/compute/route.ts` — Routes API Compute Routes BFF endpoint
- `app/api/geocode/reverse/route.ts` — Geocoding API reverse geocoding BFF endpoint

## Non-Negotiable Rules for Future Agents

1. **NEVER** introduce deprecated Google Maps APIs:
   - No `google.maps.Marker` (use `AdvancedMarkerElement` / `<gmp-advanced-marker>`)
   - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` / `Place`)
   - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / `RouteMatrix` / Routes API v2)
   - No `gmp-placeselect` (use `gmp-select`)
   - No `PinElement.element` or `PinElement.glyph`
   - No `Place.prototype.isOpen()` on `v: 'weekly'` (inspect `regularOpeningHours.periods` or `openNow` instead)
2. **NEVER** install `@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library`.
3. **NEVER** wrap children inside `<MapsSetup>`, **NEVER** use kebab-case attributes on `<gmp-*>` elements in standard React mode, and **NEVER** hardcode API keys or use `innerHTML` / `outerHTML`.
4. **ALWAYS** preserve `gmp_git_agentsamples_v1.0.0` attribution, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `127.0.0.1` server binding.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ev-charging-map-and-dispatch` — On-Demand Local Services & EV Roadside Dispatch (Local Discovery & Storefronts)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/geocode/reverse`, `/api/places/nearby`, `/api/places/search-text`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`components/DispatchDashboard.tsx`](./components/DispatchDashboard.tsx), [`components/ProviderMarkerItem.tsx`](./components/ProviderMarkerItem.tsx)
- **Places, Routes & Geo Services:** [`components/DispatchDashboard.tsx`](./components/DispatchDashboard.tsx), [`lib/dispatch-client.ts`](./lib/dispatch-client.ts)
- **Backend API Proxy:** [`app/api/geocode/reverse/route.ts`](./app/api/geocode/reverse/route.ts), [`app/api/places/nearby/route.ts`](./app/api/places/nearby/route.ts), [`app/api/places/search-text/route.ts`](./app/api/places/search-text/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts), [`app/api/routes/matrix/route.ts`](./app/api/routes/matrix/route.ts)
- **App Entry & Config:** [`app/page.tsx`](./app/page.tsx), [`next.config.mjs`](./next.config.mjs)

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
