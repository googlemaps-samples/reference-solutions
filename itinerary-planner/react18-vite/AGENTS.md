# AGENTS.md — Multi-Day Trip Itinerary Planner (`react18-vite`)

## Stack & SDK Contract

- **Framework:** React 18 (`react@^18.3.1`, `react-dom@^18.3.1`) + Vite + TypeScript
- **Maps Wrapper:** `@vis.gl/react-google-maps` (`<APIProvider>`, `<Map>`, `<AdvancedMarker>`, `<Pin>`, `<InfoWindow>`, `useMap`, `useMapsLibrary`, `useApiIsLoaded`)
- **Mandatory Attribution ID:** `gmp_git_agentsamples_v1.0.0` (configured on `<Map internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>`, `PlaceAutocompleteElement`, `Place.searchByText`, `Place.searchNearby`, and `Route.computeRoutes`)
- **Required Map ID:** `DEMO_MAP_ID` (or a registered Cloud Map ID) on `<Map>` for `AdvancedMarkerElement` support
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` (stored in `.env.local`, never committed)

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API:** `<Map>`, `<AdvancedMarker>` (`AdvancedMarkerElement`), `<Pin>` (`PinElement` with `glyphText`), `<InfoWindow>`, `google.maps.Polyline`
- **Places API (New):** `PlaceAutocompleteElement` (mounted imperatively via `useRef` + `useEffect`, listening to `gmp-select`), `Place.searchByText`, `Place.searchNearby`, `Place.fetchFields`, `Photo.getURI` with `authorAttributions`
- **Routes API:** `Route.computeRoutes` via `importLibrary('routes')` with `optimizeWaypointOrder` and `optimizedIntermediateWaypointIndices` (`DRIVING`, `WALKING`, and leg-by-leg `TRANSIT`)
- **Street View Service:** `StreetViewPanorama` + `StreetViewService.getPanorama` via `importLibrary('streetView')`
- **Time Zone API:** Proxied via `/api/timezone` in `vite.config.ts` (`maps.googleapis.com/maps/api/timezone/json`) with graceful `Place.utcOffsetMinutes` fallback

## Key Implementation Files

- `package.json`: React 18 pinned dependencies and build/preview scripts
- `vite.config.ts`: `127.0.0.1` server binding, security headers, and `/api/timezone` Vite middleware proxy
- `src/App.tsx`: `<APIProvider>` root, live Tokyo Places seeding, StrictMode-safe request deduplication, Day 1/2 itinerary state
- `src/components/TopHeader.tsx`: Imperative `PlaceAutocompleteElement`, quick destination selector, live Time Zone Hub clock
- `src/components/ItinerarySidebar.tsx`: Day 1 / Day 2 tabs, travel mode selector, Optimize Order button, route summary, stops list, and live Places discovery cards
- `src/components/MapWorkspace.tsx`: `<Map>`, numbered day-colored `<AdvancedMarker>` + `<Pin>`, imperative `Polyline` overlay, and `<InfoWindow>`
- `src/components/StreetViewPanel.tsx`: Embedded `StreetViewPanorama` + `StreetViewService` preview panel
- `src/services/placesService.ts`: `Place.searchByText`, `Place.searchNearby`, and `Place` serialization
- `src/services/routesService.ts`: `Route.computeRoutes` multi-stop & transit routing
- `src/services/timezoneService.ts`: `/api/timezone` client with `Place.utcOffsetMinutes` fallback

## Guardrails for Future Coding Agents

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
   - NEVER use `google.maps.Marker` or `<Marker>` -> ALWAYS use `AdvancedMarker` / `AdvancedMarkerElement`.
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` -> ALWAYS use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion`, `Place.searchByText`, `Place.searchNearby`, and `Place.fetchFields`.
   - NEVER listen to `gmp-placeselect` -> ALWAYS listen to `gmp-select`.
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` -> ALWAYS use `Route.computeRoutes` / Routes API v2.
   - NEVER use `PinElement.element` or `PinElement.glyph` -> ALWAYS use `glyphText` / `glyphSrc`.
   - NEVER call `place.isOpen()` on the default `weekly` channel (it throws at runtime); inspect `regularOpeningHours.weekdayDescriptions` instead.
2. **NEVER install prohibited packages:**
   - Do NOT install `@googlemaps/react` (requires React >= 19), `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **Avoid `Map` identifier shadowing:** In files importing `{ Map }` from `@vis.gl/react-google-maps`, alias it (`import { Map as GoogleMap }`) and use `Record<string, T>` instead of `new Map()`.
4. **NEVER hardcode API keys or hallucinated place data** (ratings, reviews, or opening hours). All place metadata must come from live API responses.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `itinerary-planner` — Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub (Travel, Navigation & Itineraries)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Billed Google Cloud key required (Time Zone API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/timezone`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/MapWorkspace.tsx`](./src/components/MapWorkspace.tsx), [`src/components/StreetViewPanel.tsx`](./src/components/StreetViewPanel.tsx)
- **Places, Routes & Geo Services:** [`src/components/TopHeader.tsx`](./src/components/TopHeader.tsx), [`src/services/placesService.ts`](./src/services/placesService.ts), [`src/services/routesService.ts`](./src/services/routesService.ts), [`src/services/timezoneService.ts`](./src/services/timezoneService.ts)
- **Backend API Proxy:** [`vite.config.ts`](./vite.config.ts)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx)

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
