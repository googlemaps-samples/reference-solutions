# Agent Guidelines — `react18-vite` (Neighborhood Discovery)

## Modern Google Maps Platform APIs Used

This React 18 + Vite + TypeScript application uses **`@vis.gl/react-google-maps`** and the modern promise-based Maps JavaScript SDK libraries exclusively:

- **2D Vector Map:** `<APIProvider>` and `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />` (aliased as `GoogleMapView` so JavaScript's global `Map` constructor is never shadowed).
- **Markers & Overlays:** `<AdvancedMarker>`, `<Pin glyphText={...} />` (`AdvancedMarkerElement` / `PinElement`), and `<Circle clickable={false} />`.
- **Places API (New):**
  - `PlaceAutocompleteElement` mounted imperatively via `useRef` + `useEffect`, listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`.
  - `Place.searchNearby`, `Place.searchByText`, and `place.fetchFields` (reading `regularOpeningHours.weekdayDescriptions`, `priceLevel`, `rating`, `userRatingCount`, `reviews`, and `photos` with `authorAttributions`).
- **Geocoding API:** `Geocoder.geocode` from `useMapsLibrary('geocoding')` for forward address lookup and map-click reverse geocoding.
- **Usage Attribution:** `gmp_git_agentsamples_v1.0.0` is attached to `<Map>`, `PlaceAutocompleteElement`, `Place.searchNearby`, and `Place.searchByText`.

## Key Implementation Files

- [`src/App.tsx`](src/App.tsx) — Top-level `<APIProvider>` setup, missing-key onboarding view, header controls, reverse-geocode handler, and community spot state.
- [`src/hooks/useNeighborhoodDiscovery.ts`](src/hooks/useNeighborhoodDiscovery.ts) — `Place.searchNearby`, `Place.searchByText`, and `place.fetchFields` hook with React 18 `<StrictMode>`-safe request deduplication.
- [`src/components/NeighborhoodMap.tsx`](src/components/NeighborhoodMap.tsx) — `<Map>`, `<Circle>`, categorized `<AdvancedMarker>` + `<Pin>` pins, and camera sync controller.
- [`src/components/PlaceAutocompleteBox.tsx`](src/components/PlaceAutocompleteBox.tsx) — Imperative `PlaceAutocompleteElement` (`gmp-select`) mount + forward `Geocoder` form.
- [`src/components/DirectorySidebar.tsx`](src/components/DirectorySidebar.tsx) — Category filter chips, keyword search, scrollable place cards, and session community spots list.
- [`src/components/PlaceDetailsDrawer.tsx`](src/components/PlaceDetailsDrawer.tsx) — Floating Place Details Drawer and Reverse-Geocode Inspector with Community Spot creation form.
- [`src/components/ComparisonPanel.tsx`](src/components/ComparisonPanel.tsx) — Docked side-by-side comparison panel for up to 3 places.
- [`src/utils/placeMapper.ts`](src/utils/placeMapper.ts) — Maps `google.maps.places.Place` instances into typed `DiscoveredPlace` objects.
- [`src/constants/neighborhoods.ts`](src/constants/neighborhoods.ts) — Central London neighborhood presets, category colors/glyphs, and formatting helpers.
- [`src/types/places.ts`](src/types/places.ts) — TypeScript domain interfaces.

## Strict Zero-Deprecation & Security Rules for Future Agents

1. **NEVER introduce deprecated GMP APIs:** Do not use `google.maps.Marker`, `Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `HeatmapLayer`, `google.maps.drawing`, `gmp-placeselect`, or `PinElement.element` / `PinElement.glyph`.
2. **NEVER call beta-only `place.isOpen()` on the default `weekly` channel:** Always read `regularOpeningHours?.weekdayDescriptions` unless explicitly configuring `version="beta"`.
3. **NEVER install banned wrapper packages:** Do not install `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` (`<gmpx-*>`), or `@googlemaps/react` (requires React 19+).
4. **NEVER bypass CORS with client-side `fetch()`** to `places.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com/maps/api/geocode`.
5. **NEVER hardcode API keys** in source files or `.env.example`, and **NEVER use `innerHTML` / `outerHTML` / `insertAdjacentHTML`** (use `replaceChildren()`, `textContent`, or React JSX).
6. **NEVER hardcode fake place ratings, hours, or reviews**; all place data must originate from Google Maps Platform APIs at runtime.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `neighborhood-discovery` — Hyperlocal Neighborhood Directory & Spot Mapper (Local Discovery & Storefronts)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `marker`, `places`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/NeighborhoodMap.tsx`](./src/components/NeighborhoodMap.tsx)
- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/PlaceAutocompleteBox.tsx`](./src/components/PlaceAutocompleteBox.tsx), [`src/hooks/useNeighborhoodDiscovery.ts`](./src/hooks/useNeighborhoodDiscovery.ts)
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
