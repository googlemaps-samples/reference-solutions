# AGENTS.md — Next.js App Router (`itinerary-planner/nextjs`)

## Modern Google Maps Platform APIs Used

This project targets **React 19+** and **Next.js App Router** using **`@googlemaps/react`** (`^1.0.0`) and modern Google Maps Platform APIs only:

- **Maps JavaScript API (2D Web Components & Libraries)**:
  - `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` (self-closing in `app/layout.tsx`)
  - `<MapsLibraryLoader libraries={MAPS_LIBRARIES}>` wrapped in `<MapsErrorBoundary>`
  - `<gmp-map>` (`MapElement`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) with `gmpClickable` and `ongmp-click`
  - `google.maps.Polyline`, `google.maps.InfoWindow`, `StreetViewPanorama`, `StreetViewService`, `geometry.encoding.decodePath`, `geometry.spherical.computeHeading`
- **Places API (New)**:
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace().fetchFields(...)`)
  - Server Route Handlers calling `places.googleapis.com/v1/places:searchText`, `places:searchNearby`, `places/{placeId}`, and `{photoName}/media` with `X-Goog-Api-Key` and explicit `X-Goog-FieldMask`
  - Client SDK fallback via `Place.searchByText` / `Place.searchNearby`
- **Routes API v2**:
  - Server Route Handler calling `routes.googleapis.com/directions/v2:computeRoutes` with `optimizeWaypointOrder` and `X-Goog-FieldMask`
  - Client SDK fallback via `Route.computeRoutes`
- **Time Zone API**:
  - Server Route Handler calling `maps.googleapis.com/maps/api/timezone/json`, with `Place.utcOffsetMinutes` fallback

## Key Implementation Files

- `app/layout.tsx` — Dynamic RootLayout configuring self-closing `<MapsSetup>` from `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']`
- `app/page.tsx` — Dynamic App Router page passing key availability into the client planner
- `app/globals.css` — Viewport-locked desktop split-screen layout and responsive mobile styles
- `app/api/places/search/route.ts` — Places API (New) Text Search BFF proxy
- `app/api/places/nearby/route.ts` — Places API (New) Nearby Search BFF proxy
- `app/api/places/details/route.ts` — Places API (New) Place Details BFF proxy
- `app/api/places/photo/route.ts` — Places API (New) Photo Media proxy
- `app/api/routes/compute/route.ts` — Routes API v2 `computeRoutes` BFF proxy
- `app/api/timezone/route.ts` — Time Zone API BFF proxy
- `components/TripPlannerApp.tsx` — Multi-day itinerary state, Tokyo pre-seeding, and place discovery UI
- `components/MapAndStreetViewWorkspace.tsx` — `<gmp-map>`, numbered `<gmp-advanced-marker>` pins, route `Polyline`, `InfoWindow`, and `StreetViewPanorama`
- `components/DestinationSearchBar.tsx` — `<gmp-place-autocomplete>` destination search bar
- `components/TimeZoneHub.tsx` — Live destination clock and UTC offset header pill
- `components/MapsErrorBoundary.tsx` — React error boundary for Maps library load failures
- `lib/maps-client.ts` — Normalized BFF + Maps JS SDK fallback helpers
- `lib/constants.ts` — Module-level attribution/library constants, presets, and formatters
- `lib/types.ts` — Shared TypeScript domain models
- `lib/server-maps.ts` — Server-side API key lookup and field masks

## Strict Coding Mandates for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps APIs**:
   - NEVER use `google.maps.Marker` (use `<gmp-advanced-marker>` / `AdvancedMarkerElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `<gmp-place-autocomplete>` / `Place`).
   - NEVER listen to `gmp-placeselect` (use `gmp-select` / `ongmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use Routes API v2 / `Route.computeRoutes`).
   - NEVER call `place.isOpen()` on `v: 'weekly'` (use `regularOpeningHours?.weekdayDescriptions` or configure `v: 'beta'`).
   - NEVER use legacy wrappers (`@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` / `<gmpx-*>`).
2. **NEVER hardcode API keys or expose them in client photo URLs**, and keep all `innerHTML` / `outerHTML` / `document.write` calls out of the codebase.
3. **Preserve `gmp_git_agentsamples_v1.0.0`** in `<MapsSetup>` `solutionChannel` and `<gmp-map>` `internalUsageAttributionIds`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `itinerary-planner` — Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub (Travel, Navigation & Itineraries)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Time Zone API)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/details`, `/api/places/nearby`, `/api/places/photo`, `/api/places/search`, `/api/routes/compute`, `/api/timezone`

### Key Implementation Files

- **Map & Markers:** [`components/MapAndStreetViewWorkspace.tsx`](./components/MapAndStreetViewWorkspace.tsx)
- **Places, Routes & Geo Services:** [`components/DestinationSearchBar.tsx`](./components/DestinationSearchBar.tsx), [`lib/maps-client.ts`](./lib/maps-client.ts)
- **Backend API Proxy:** [`app/api/places/details/route.ts`](./app/api/places/details/route.ts), [`app/api/places/nearby/route.ts`](./app/api/places/nearby/route.ts), [`app/api/places/photo/route.ts`](./app/api/places/photo/route.ts), [`app/api/places/search/route.ts`](./app/api/places/search/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts), [`app/api/timezone/route.ts`](./app/api/timezone/route.ts)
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
