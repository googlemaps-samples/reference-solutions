# AGENTS.md — React 18 + Vite Storefront Sample

This repository implements the **Single-Venue Storefront, Booking & Get Directions Hub** (`storefront-sample`) using **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`**.

## Modern Google Maps Platform APIs Used

- **Map & Attribution:** `<APIProvider version="weekly">` + `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>` (alias `Map as GoogleMap` to avoid shadowing JS `globalThis.Map`).
- **Markers:** `<AdvancedMarker>` (`AdvancedMarkerElement`) and `<InfoWindow>` from `@vis.gl/react-google-maps`.
- **Places API (New):**
  - `Place.searchByText()` for live clinic storefront details, ratings, reviews, weekly opening hours, and photos.
  - `PlaceAutocompleteElement` mounted imperatively via `useRef` + `useEffect`, listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`.
- **Routes API:** `Route.computeRoutes()` + `route.createPolylines()` via `useMapsLibrary('routes')`.
- **Street View & Geometry:** `StreetViewService.getPanorama()`, `StreetViewPanorama`, `geometry.spherical.computeHeading()`, and `geometry.spherical.computeDistanceBetween()`.
- **Vector Overlay:** Imperative `google.maps.Circle` stored in `useRef` for the toggleable 3.5 km San Francisco home-visit coverage radius.

## Key Implementation Files

- `src/App.tsx` — Root `<APIProvider>` and split-screen storefront layout state.
- `src/hooks/useClinicVenue.ts` — Live Places API (New) lookup and `weekly`-channel open-now evaluation.
- `src/hooks/useDirectionsRoute.ts` — `Route.computeRoutes()` hook with primitive `useEffect` dependencies and React 18 `<StrictMode>` in-flight deduplication.
- `src/utils/openingHours.ts` — Deterministic timezone-aware `OpeningHoursPeriod[]` evaluator (`America/Los_Angeles`).
- `src/components/ClinicHeader.tsx` — Header brand bar, open-now badge, coverage toggle, and Map/Split/Panorama switcher.
- `src/components/VenueDetailsPanel.tsx` — Live clinic photos (with author attributions), hours, and Google reviews.
- `src/components/DirectionsPlanner.tsx` — Imperative `PlaceAutocompleteElement` pre-seeded with `Ferry Building, San Francisco, CA`, travel mode selectors, and route summary card.
- `src/components/BookingForm.tsx` — Non-PHI dental appointment scheduling form with 3.5 km distance eligibility check.
- `src/components/StorefrontMapPane.tsx` — `<GoogleMap>`, `<AdvancedMarker>`, `Circle`, `route.createPolylines()`, and `LatLngBounds` camera fitting.
- `src/components/StreetViewPanel.tsx` — Synchronized `StreetViewPanorama` oriented toward the clinic entrance.
- `src/styles/app.css` — Viewport-locked split-screen layout styles (`height: 100vh; overflow: hidden` on desktop).

## Strict Guardrails for Coding Agents

1. **NEVER** introduce deprecated or disabled Google Maps Platform APIs (`google.maps.Marker`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `PlacesService`, `AutocompleteService`, `google.maps.places.Autocomplete`, `SearchBox`, `gmp-placeselect`, `google.maps.visualization.HeatmapLayer`, `google.maps.drawing`).
2. **NEVER** install banned wrapper libraries (`@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` / `<gmpx-*>`) or `@googlemaps/react` (requires React >=19).
3. **NEVER** call beta-only `place.isOpen()` when `version="weekly"` is configured; compute open-now status from `regularOpeningHours.periods`.
4. **NEVER** pass raw object literals or callback props directly in `useEffect` dependency arrays that trigger Maps SDK network requests, and always store imperative `Circle`/`Polyline`/`StreetViewPanorama` instances in `useRef`.
5. **NEVER** hardcode API keys or fake place reviews/ratings/hours; read `import.meta.env.VITE_GOOGLE_MAPS_API_KEY` and fetch all place data live.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `storefront-sample` — Single-Venue Storefront, Booking & Get Directions Hub (Local Discovery & Storefronts)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/StorefrontMapPane.tsx`](./src/components/StorefrontMapPane.tsx), [`src/components/StreetViewPanel.tsx`](./src/components/StreetViewPanel.tsx)
- **Places, Routes & Geo Services:** [`src/components/DirectionsPlanner.tsx`](./src/components/DirectionsPlanner.tsx), [`src/hooks/useClinicVenue.ts`](./src/hooks/useClinicVenue.ts), [`src/hooks/useDirectionsRoute.ts`](./src/hooks/useDirectionsRoute.ts)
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
