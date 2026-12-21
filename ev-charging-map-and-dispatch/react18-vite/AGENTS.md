# AGENTS.md — `react18-vite` (On-Demand Local Services & EV Roadside Dispatch)

## Stack & Modern Google Maps Platform APIs

This standalone application is built with **React 18 (`^18.3.1`)**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`**.

Modern Google Maps Platform APIs and identifiers actively used:
- **Usage Attribution ID:** `gmp_git_agentsamples_v1.0.0` (configured on `<Map internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />`, `Place.searchNearby`, and `PlaceAutocompleteElement`).
- **Maps & Markers:** `<APIProvider>`, `<Map mapId="DEMO_MAP_ID">`, `<AdvancedMarker>`, `<Pin>`, `<Circle>`, `<InfoWindow>` (`AdvancedMarkerElement`, `PinElement`).
- **Places API (New):** `Place.searchNearby` (with `evChargeOptions`, `regularOpeningHours`, `rating`, `userRatingCount`, `nationalPhoneNumber`, `googleMapsURI`) and imperatively mounted `PlaceAutocompleteElement` listening to `gmp-select` + `placePrediction.toPlace()` + `place.fetchFields()`.
- **Routes API:** `RouteMatrix.computeRouteMatrix` (ETA ranking) and `Route.computeRoutes` (`createPolylines()`, `legs[0].steps`).
- **Geocoding API:** `Geocoder.geocode` for reverse-geocoding draggable/clicked driver coordinates.

## Key Implementation Files

- [`package.json`](package.json) — React 18 pinned dependencies, `@vis.gl/react-google-maps`, `@types/google.maps`, Vite, TypeScript.
- [`vite.config.ts`](vite.config.ts) — Localhost `127.0.0.1` binding and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).
- [`src/App.tsx`](src/App.tsx) — `<APIProvider>`, header controls, category filters, radius selector, and viewport-locked split workspace.
- [`src/components/PlaceAutocompleteControl.tsx`](src/components/PlaceAutocompleteControl.tsx) — Imperative `PlaceAutocompleteElement` wrapper (`useRef` + `useEffect`, `gmp-select`).
- [`src/components/DispatchMap.tsx`](src/components/DispatchMap.tsx) — `<Map>` (aliased as `GoogleMap`), draggable driver `<AdvancedMarker>`, `<Circle>` proximity ring, provider pins, `<InfoWindow>`, and `Polyline` lifecycle.
- [`src/components/DispatchSidebar.tsx`](src/components/DispatchSidebar.tsx) — ETA-ranked EV/auto repair cards, active route summary, and turn-by-turn steps.
- [`src/hooks/useNearbyProviders.ts`](src/hooks/useNearbyProviders.ts) — `Place.searchNearby` + `RouteMatrix.computeRouteMatrix` ranking + `Route.computeRoutes` fallback.
- [`src/hooks/useDispatchRoute.ts`](src/hooks/useDispatchRoute.ts) — `Route.computeRoutes` polyline & turn-by-turn maneuver hook.
- [`src/hooks/useReverseGeocode.ts`](src/hooks/useReverseGeocode.ts) — `Geocoder` reverse-geocoding hook.
- [`src/utils/dispatchHelpers.ts`](src/utils/dispatchHelpers.ts) — Geospatial helpers, EV connector summaries, and weekly-channel-safe opening hours evaluation.

## Non-Negotiable Agent Guardrails

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
   - NEVER use `google.maps.Marker` or `@vis.gl/react-google-maps` `<Marker>` (always use `<AdvancedMarker>` / `AdvancedMarkerElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect` event.
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`.
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `PinElement.element` or `PinElement.glyph` (use `Pin` / `glyphText` / `glyphSrc` / children).
   - NEVER call beta-only `place.isOpen()` on the default `weekly` channel; inspect `regularOpeningHours.periods` / `weekdayDescriptions` instead.
2. **NEVER install prohibited wrapper packages:** `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` (`<gmpx-*>`), or `@googlemaps/react` (requires React >=19).
3. **NEVER shadow global `Map`:** Alias `{ Map as GoogleMap }` when importing from `@vis.gl/react-google-maps`, and use `Record<K, V>` instead of `new Map()`.
4. **NEVER make client-side `fetch()` calls to `*.googleapis.com` REST endpoints** (CORS trap); use Maps JS SDK libraries via `useMapsLibrary(...)`.
5. **NEVER hardcode API keys** in source files or `.env.example`. Always read `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`.
6. **Prevent `useEffect` loops:** Keep only primitive dependencies in API-fetching `useEffect` hooks, store callbacks and imperative `Polyline` instances in `useRef`, and share in-flight promises across React 18 `<StrictMode>` double-mounts.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ev-charging-map-and-dispatch` — On-Demand Local Services & EV Roadside Dispatch (Local Discovery & Storefronts)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/DispatchMap.tsx`](./src/components/DispatchMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/PlaceAutocompleteControl.tsx`](./src/components/PlaceAutocompleteControl.tsx), [`src/hooks/useDispatchRoute.ts`](./src/hooks/useDispatchRoute.ts), [`src/hooks/useNearbyProviders.ts`](./src/hooks/useNearbyProviders.ts), [`src/hooks/useReverseGeocode.ts`](./src/hooks/useReverseGeocode.ts)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx), [`vite.config.ts`](./vite.config.ts)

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
