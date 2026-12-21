# AGENTS.md — Coding Agent Instructions (`nextjs`)

This Next.js App Router + TypeScript project implements the **Single-Venue Storefront, Booking & Get Directions Hub** (`storefront-sample`) using React 19 and `@googlemaps/react`.

## Modern Google Maps Platform APIs Used

- **`@googlemaps/react` (`^1.0.0`)**:
  - Self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` in `app/layout.tsx` (`export const dynamic = 'force-dynamic'`, runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` bracket lookup).
  - `<MapsLibraryLoader libraries={LIBRARIES}>` wrapped inside `<MapsErrorBoundary>` in client components.
  - `useMapsLibrary()` hooks for imperative `Circle`, `Polyline`, `InfoWindow`, `StreetViewPanorama`, `StreetViewService`, `LatLngBounds`, and `encoding`/`spherical` utilities.
- **Native Web Components (`<gmp-*>`) with camelCase props**:
  - `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` (`ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0']`).
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable` and `ongmp-click`.
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`).
- **BFF Server Route Handlers (CORS-safe REST proxies)**:
  - `POST /api/places/search` → `places.googleapis.com/v1/places:searchText` with `X-Goog-Api-Key` and `X-Goog-FieldMask`.
  - `GET /api/places/photo` → `places.googleapis.com/v1/{name}/media` with `X-Goog-Api-Key`.
  - `POST /api/routes/compute` → `routes.googleapis.com/directions/v2:computeRoutes` with `X-Goog-Api-Key` and `X-Goog-FieldMask` (with client `Route.computeRoutes` fallback if BFF receives `403`).

## Key Implementation Files

- `app/layout.tsx` — Root layout (`force-dynamic`) with self-closing `<MapsSetup>`
- `app/page.tsx` — Server Component entry checking runtime API key presence
- `app/globals.css` — Viewport-locked split-screen layout and component styling
- `app/api/places/search/route.ts` — Places API (New) Text Search BFF proxy
- `app/api/places/photo/route.ts` — Places Photo Media BFF proxy with strict resource-name validation
- `app/api/routes/compute/route.ts` — Routes API v2 `computeRoutes` BFF proxy
- `components/StorefrontApp.tsx` — Client orchestrator for live venue details, directions, and non-PHI booking form
- `components/MapWorkspace.tsx` — `<gmp-map>`, `<gmp-advanced-marker>`, 3.5 km `Circle`, route `Polyline`, and synchronized `StreetViewPanorama`
- `components/OriginAutocomplete.tsx` — Pre-seeded `<gmp-place-autocomplete>` (`Ferry Building, San Francisco, CA`)
- `components/MapsErrorBoundary.tsx` — React `<ErrorBoundary>` with retry action
- `lib/clinic.ts` — Constants, TypeScript interfaces, and `computeOpenNowStatus` helper
- `next.config.ts` — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)

## Strict Prohibitions for Future Agents

NEVER introduce any of the following deprecated, disabled, or banned APIs/packages:
- **NEVER** use `google.maps.Marker` (use `<gmp-advanced-marker>` / `AdvancedMarkerElement`).
- **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `<gmp-place-autocomplete>`, `Place.searchByText`, `Place.fetchFields`).
- **NEVER** listen to retired `gmp-placeselect` (always use `ongmp-select`).
- **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `/api/routes/compute` or `Route.computeRoutes`).
- **NEVER** call `Place.prototype.isOpen()` on the `weekly` channel (use `computeOpenNowStatus` from `regularOpeningHours` / `currentOpeningHours`).
- **NEVER** install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- **NEVER** use `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`, or `dangerouslySetInnerHTML`.
- **NEVER** hardcode API keys or set `output: 'export'` / `output: 'standalone'` in `next.config.ts`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `storefront-sample` — Single-Venue Storefront, Booking & Get Directions Hub (Local Discovery & Storefronts)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/photo`, `/api/places/search`, `/api/routes/compute`

### Key Implementation Files

- **Map & Markers:** [`components/MapWorkspace.tsx`](./components/MapWorkspace.tsx)
- **Places, Routes & Geo Services:** [`components/OriginAutocomplete.tsx`](./components/OriginAutocomplete.tsx), [`components/StorefrontApp.tsx`](./components/StorefrontApp.tsx)
- **Backend API Proxy:** [`app/api/places/photo/route.ts`](./app/api/places/photo/route.ts), [`app/api/places/search/route.ts`](./app/api/places/search/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts)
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
