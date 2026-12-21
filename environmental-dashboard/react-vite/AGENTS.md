# AGENTS.md — Coding Agent Instructions (`react-vite`)

This workspace contains the standalone **React 19 + Vite + TypeScript (`@googlemaps/react`)** implementation of the **Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard**.

## Modern Google Maps Platform APIs Used

- **Library & Component Loader:** `@googlemaps/react` (`<MapsSetup />`, `<MapsLibraryLoader />`, `useMapsLibrary`) with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`
- **2D Map & Markers:** `<gmp-map mapId="DEMO_MAP_ID">` (`google.maps.MapElement`), `<gmp-advanced-marker>` (`google.maps.marker.AdvancedMarkerElement`), `google.maps.ImageMapType`, `google.maps.Rectangle`
- **Places API (New):** `<gmp-place-autocomplete>` (`google.maps.places.PlaceAutocompleteElement`) listening to `ongmp-select` + `event.placePrediction.toPlace().fetchFields()`, plus server-side `places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`
- **Geocoding:** `google.maps.Geocoder` via `useMapsLibrary('geocoding')` for building-click reverse geocoding
- **Environmental REST APIs (proxied via `/api/*`):**
  - Weather API (`weather.googleapis.com/v1/currentConditions:lookup`, `forecast/days:lookup`)
  - Air Quality API (`airquality.googleapis.com/v1/currentConditions:lookup`, `mapTypes/US_AQI/heatmapTiles/{z}/{x}/{y}`)
  - Pollen API (`pollen.googleapis.com/v1/forecast:lookup`)
  - Solar API (`solar.googleapis.com/v1/buildingInsights:findClosest`)

## Key Implementation Files

- [`vite.config.ts`](vite.config.ts) — Vite config (`127.0.0.1` binding, security headers, `/api/*` proxy middleware for both dev and preview servers)
- [`src/constants/maps.ts`](src/constants/maps.ts) — Stable module-scope constants (`MAPS_OPTIONS`, `MAPS_LIBRARIES`, `ATTRIBUTION_IDS`, `INITIAL_CENTER`)
- [`src/App.tsx`](src/App.tsx) — Root layout, `<MapsSetup />`, Phoenix seed resolution, and environmental state orchestration
- [`src/components/PlaceSearchBox.tsx`](src/components/PlaceSearchBox.tsx) — `<gmp-place-autocomplete>` with `ongmp-select`
- [`src/components/EnvironmentalMap.tsx`](src/components/EnvironmentalMap.tsx) — `<gmp-map>`, `<gmp-advanced-marker>`, building-click reverse geocoding, `US_AQI` `ImageMapType`, and Solar `Rectangle` highlight
- [`src/components/EnvironmentalSidebar.tsx`](src/components/EnvironmentalSidebar.tsx) — Weather, Air Quality, Pollen, and Solar cards
- [`src/services/environmentalApi.ts`](src/services/environmentalApi.ts) — Client fetch wrappers for `/api/*`
- [`src/types/environmental.ts`](src/types/environmental.ts) — TypeScript types for environmental API responses
- [`src/index.css`](src/index.css) — Viewport-locked split-screen layout and responsive styling

## Strict Zero-Deprecation & Security Rules for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps APIs:**
   - NEVER use `google.maps.Marker` (use `<gmp-advanced-marker>` / `AdvancedMarkerElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect` (use `<gmp-place-autocomplete>` + `gmp-select` or `Place.searchByText`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` or Routes API v2).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `@googlemaps/js-api-loader` v1 `new Loader(...).load()`.
   - NEVER use `PinElement.element` or `PinElement.glyph` (use `PinElement` directly with `glyphText` / `glyphSrc`).
2. **NEVER install banned wrapper libraries:**
   - Do NOT install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **NEVER call `googleapis.com` REST endpoints that lack CORS (`places.googleapis.com`, `routes.googleapis.com`, etc.) directly from browser `fetch()`, and NEVER hardcode API keys or expose server keys in tile URLs.** Route REST requests through the `/api/*` proxy in [`vite.config.ts`](vite.config.ts).
4. **Preserve `<MapsSetup />` & `<MapsLibraryLoader />` invariants:**
   - Keep `<MapsSetup />` self-closing (never wrap children).
   - Keep non-primitive props (`MAPS_OPTIONS`, `MAPS_LIBRARIES`, `ATTRIBUTION_IDS`, `INITIAL_CENTER`) as stable module-scope constants or `useMemo` values, and use camelCase JSX props on `<gmp-*>` elements (never `map-id`).

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `environmental-dashboard` — Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard (Environmental & Civic Intelligence)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Billed Google Cloud key required (Air Quality API, Pollen API, Solar API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/air-quality/current`, `/api/air-quality/tiles`, `/api/air-quality/tiles`, `/api/places/search-text`, `/api/pollen/forecast`, `/api/solar/building-insights`, `/api/weather/current`, `/api/weather/forecast`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/EnvironmentalMap.tsx`](./src/components/EnvironmentalMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/EnvironmentalMap.tsx`](./src/components/EnvironmentalMap.tsx), [`src/components/PlaceSearchBox.tsx`](./src/components/PlaceSearchBox.tsx), [`src/services/environmentalApi.ts`](./src/services/environmentalApi.ts)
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
npx vite preview --host 127.0.0.1 --port 4172 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
