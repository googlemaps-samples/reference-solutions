# AGENTS.md — Next.js Environmental Dashboard

This document guides AI coding agents working on this repository.

## Modern Google Maps Platform APIs Used

This project uses React 19+ with `@googlemaps/react` (`^1.0.0`) and Next.js App Router Route Handlers. All Google Maps Platform integrations follow zero-deprecation patterns:

- **Maps Loader & Attribution:** `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` in `app/layout.tsx` and `<MapsLibraryLoader libraries={MAPS_LIBRARIES}>` in client views. `<gmp-map>` sets `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` and `mapId="DEMO_MAP_ID"`.
- **2D Map & Markers:** `<gmp-map>` (`google.maps.MapElement`) and `<gmp-advanced-marker>` (`google.maps.marker.AdvancedMarkerElement`), plus `google.maps.ImageMapType` for WebGL-free `US_AQI` heatmap tiles and `google.maps.Rectangle` for Solar building footprints.
- **Places API (New):** `<gmp-place-autocomplete>` (`google.maps.places.PlaceAutocompleteElement`) listening to `ongmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`, plus server-side `places:searchText` via `POST /api/places/search-text` with explicit `X-Goog-FieldMask`.
- **Geocoding:** `google.maps.Geocoder` via `useMapsLibrary('geocoding')` for map-click reverse geocoding.
- **Environmental REST APIs (Server-Side BFF Proxies):**
  - Weather API (`weather.googleapis.com/v1/currentConditions:lookup`, `forecast/days:lookup`)
  - Air Quality API (`airquality.googleapis.com/v1/currentConditions:lookup`, `mapTypes/{mapType}/heatmapTiles/{zoom}/{x}/{y}`)
  - Pollen API (`pollen.googleapis.com/v1/forecast:lookup`)
  - Solar API (`solar.googleapis.com/v1/buildingInsights:findClosest`)

## Key Implementation Files

- `app/layout.tsx` — Dynamic root layout (`export const dynamic = 'force-dynamic'`) rendering self-closing `<MapsSetup>`
- `app/page.tsx` — Dynamic home route passing runtime API key availability flags
- `app/globals.css` — Viewport-locked desktop split-screen layout and responsive styles
- `lib/constants/maps.ts` — Module-scope constants (`PHOENIX_SEED_CENTER`, `ATTRIBUTION_IDS`, `MAPS_LIBRARIES`)
- `lib/types/environmental.ts` — Shared TypeScript interfaces for GMP API payloads
- `lib/server/google-maps.ts` — Server coordinate validation and `X-Goog-Api-Key` proxy helpers
- `app/api/weather/current/route.ts` — Weather current conditions proxy
- `app/api/weather/forecast/route.ts` — Weather 5-day daily forecast proxy
- `app/api/air-quality/current/route.ts` — Air Quality current conditions proxy
- `app/api/air-quality/tiles/route.ts` — Air Quality heatmap PNG tile proxy
- `app/api/pollen/forecast/route.ts` — Pollen forecast proxy
- `app/api/solar/building-insights/route.ts` — Solar building insights proxy (with clean 404 fallback)
- `app/api/places/search-text/route.ts` — Places API (New) Text Search proxy
- `components/MapsErrorBoundary.tsx` — Error boundary with retry for `<MapsLibraryLoader>`
- `components/PlaceSearchBox.tsx` — `<gmp-place-autocomplete>` wrapper (`ongmp-select`)
- `components/EnvironmentalMap.tsx` — `<gmp-map>`, `<gmp-advanced-marker>`, `ImageMapType`, `Rectangle`, `Geocoder`
- `components/EnvironmentalSidebar.tsx` — Location, Weather, Forecast, AQI, Pollen, and Solar cards
- `components/EnvironmentalDashboard.tsx` — Dashboard state and parallel API fetch orchestration

## Strict Prohibitions for Future Agents

NEVER introduce any of the following deprecated, disabled, or banned APIs/patterns:

- **Legacy Markers:** `google.maps.Marker` or `PinElement.element` / `PinElement.glyph`. Always use `AdvancedMarkerElement` / `<gmp-advanced-marker>` and `PinElementOptions.glyphText` / `glyphSrc`.
- **Legacy Places:** `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event. Always use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `Place.searchByText`, or `Place.searchNearby`.
- **Legacy Routing:** `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`. Always use `Route.computeRoutes()` or Routes API v2 (`routes.googleapis.com`).
- **Legacy Visualization/Drawing:** `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
- **Banned Wrapper Packages:** `@vis.gl/react-google-maps` (this repo is React 19+ using `@googlemaps/react`), `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- **Direct Client-Side CORS Calls:** Never call `places.googleapis.com`, `routes.googleapis.com`, `weather.googleapis.com`, `airquality.googleapis.com`, `pollen.googleapis.com`, or `solar.googleapis.com` directly from browser `fetch()`; always route REST calls through `app/api/*` Route Handlers.
- **Hardcoded Secrets or Fake Place Data:** Never hardcode API keys or hallucinate ratings, reviews, or opening hours.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `environmental-dashboard` — Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard (Environmental & Civic Intelligence)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Air Quality API, Pollen API, Solar API)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/air-quality/current`, `/api/air-quality/tiles`, `/api/places/search-text`, `/api/pollen/forecast`, `/api/solar/building-insights`, `/api/weather/current`, `/api/weather/forecast`

### Key Implementation Files

- **Map & Markers:** [`components/EnvironmentalMap.tsx`](./components/EnvironmentalMap.tsx)
- **Places, Routes & Geo Services:** [`components/EnvironmentalDashboard.tsx`](./components/EnvironmentalDashboard.tsx), [`components/EnvironmentalMap.tsx`](./components/EnvironmentalMap.tsx), [`components/PlaceSearchBox.tsx`](./components/PlaceSearchBox.tsx)
- **Backend API Proxy:** [`app/api/air-quality/current/route.ts`](./app/api/air-quality/current/route.ts), [`app/api/air-quality/tiles/route.ts`](./app/api/air-quality/tiles/route.ts), [`app/api/places/search-text/route.ts`](./app/api/places/search-text/route.ts), [`app/api/pollen/forecast/route.ts`](./app/api/pollen/forecast/route.ts), [`app/api/solar/building-insights/route.ts`](./app/api/solar/building-insights/route.ts), [`app/api/weather/current/route.ts`](./app/api/weather/current/route.ts), [`app/api/weather/forecast/route.ts`](./app/api/weather/forecast/route.ts)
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
