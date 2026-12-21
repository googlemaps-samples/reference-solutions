# AGENTS.md — Coding Agent Guidelines (`real-estate/nextjs`)

This standalone Next.js App Router + TypeScript application implements the **Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer** using React 19+ and the official `@googlemaps/react` library.

## Modern Google Maps Platform APIs Used

- **`@googlemaps/react` (`MapsSetup`, `MapsLibraryLoader`, `useMapsLibrary`, `useMapsLibraries`)**:
  - Self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` in `app/layout.tsx` with `export const dynamic = 'force-dynamic'`.
  - All `<gmp-*>` custom elements and `useMapsLibrary` hooks are wrapped inside `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={LIBRARIES}>` using module-level constant props (`center`, `libraries`, `internalUsageAttributionIds`, `locationBias`, `includedRegionCodes`).
- **Usage Attribution**: `gmp_git_agentsamples_v1.0.0` passed via `solutionChannel` in `MapsSetup` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` on `<gmp-map>` and `<gmp-place-autocomplete>`.
- **2D Vector Map & Parcel Overlays**: `<gmp-map mapId="DEMO_MAP_ID">` with `innerMap` hosting `google.maps.Polygon` cadastral outlines, `google.maps.Polyline` commute routes, and `StreetViewPanorama` / `StreetViewService`.
- **Markers & Clustering**: `AdvancedMarkerElement` (`importLibrary('marker')`) with custom HTML price-pill elements and `@googlemaps/markerclusterer` (`MarkerClusterer`).
- **Places API (New)**: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement` listening to `ongmp-select` + `event.placePrediction.toPlace().fetchFields(...)`) and server-proxied `places.googleapis.com/v1/places:searchText` and `places.googleapis.com/v1/places:searchNearby` with explicit `X-Goog-FieldMask` headers.
- **Routes API**: Server-proxied `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` and `routes.googleapis.com/directions/v2:computeRoutes` with explicit `X-Goog-FieldMask` headers.
- **Polygon Area Search**: `terra-draw` (`TerraDraw`, `TerraDrawPolygonMode`, `TerraDrawRenderMode`) + `terra-draw-google-maps-adapter` (`TerraDrawGoogleMapsAdapter`) combined with `google.maps.geometry.poly.containsLocation`.

## Key Implementation Files

- `app/layout.tsx` — Dynamic root layout configuring `<MapsSetup />` from runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']`.
- `app/page.tsx` — Dynamic entry page checking API key presence at runtime.
- `app/globals.css` — Viewport-locked split-screen layout (`100vh`), price-pill marker styles, and responsive rules.
- `next.config.ts` — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`); keeps SSR/Route Handlers enabled.
- `components/RealEstateExplorer.tsx` — Top-level client workspace managing `<MapsLibraryLoader>`, attribute + geometry filters, and bidirectional hover/selection state.
- `components/TopFilterBar.tsx` — Top 64px bar with `<gmp-place-autocomplete>`, price/bed/type filters, and live count badge.
- `components/PropertyList.tsx` — Scrollable synchronized SF listing cards.
- `components/MapPane.tsx` — Vector `<gmp-map>`, clustered HTML price-pill `AdvancedMarkerElement`s, cadastral `Polygon`, Terra Draw area filter, and commute `Polyline`.
- `components/ListingDetailPanel.tsx` — Selected parcel metadata, live `StreetViewPanorama`, 5 km nearby Places tabs, and Workplace Commute Calculator.
- `components/MapsErrorBoundary.tsx` — React Error Boundary for Maps loader failures.
- `data/listings.ts` — San Francisco property listings with cadastral parcel polygons and formatters.
- `types/real-estate.ts` — Shared TypeScript interfaces.
- `lib/gmp-server.ts` — Server-only key resolution and duration/distance helpers.
- `app/api/places/search-text/route.ts` — Proxy for Places API (New) Text Search.
- `app/api/places/nearby/route.ts` — Proxy for Places API (New) Nearby Search.
- `app/api/routes/matrix/route.ts` — Proxy for Routes API `computeRouteMatrix` (Drive + Transit).
- `app/api/routes/compute/route.ts` — Proxy for Routes API `computeRoutes` polyline.

## Strict Zero-Deprecation & Security Rules for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs**:
   - NEVER use `google.maps.Marker` (use `AdvancedMarkerElement`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` with `ongmp-select`, `Place`, or Places API New REST proxies).
   - NEVER listen to retired `gmp-placeselect` (always use `ongmp-select`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / `RouteMatrix.computeRouteMatrix` or Routes API v2 REST proxies).
   - NEVER use `google.maps.drawing` or `google.maps.visualization.HeatmapLayer` (use Terra Draw / deck.gl).
   - NEVER use `PinElement.element` or `PinElement.glyph` (pass `PinElement` directly with `glyphText` / `glyphSrc`).
2. **NEVER install banned wrapper packages**:
   - Do NOT install `@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **NEVER bypass CORS or expose keys**:
   - Do NOT call `places.googleapis.com` or `routes.googleapis.com` directly from browser `fetch()`; always route REST calls through `app/api/.../route.ts`.
   - Do NOT hardcode any API keys or bake `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` at build time (`export const dynamic = 'force-dynamic'` must remain intact).
4. **Preserve `@googlemaps/react` React 19 invariants**:
   - Always keep `<MapsSetup />` self-closing (no children).
   - Always use camelCase props on `<gmp-*>` custom elements (never kebab-case attributes like `map-id`) and pass stable references for non-primitive props and event handlers.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `real-estate` — Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer (Real Estate & Property Mapping)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** `@googlemaps/markerclusterer`, `terra-draw`
- **Server `/api/*` Proxy Routes:** `/api/places/nearby`, `/api/places/search-text`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`components/ListingDetailPanel.tsx`](./components/ListingDetailPanel.tsx), [`components/MapPane.tsx`](./components/MapPane.tsx)
- **Places, Routes & Geo Services:** [`components/ListingDetailPanel.tsx`](./components/ListingDetailPanel.tsx), [`components/TopFilterBar.tsx`](./components/TopFilterBar.tsx)
- **Backend API Proxy:** [`app/api/places/nearby/route.ts`](./app/api/places/nearby/route.ts), [`app/api/places/search-text/route.ts`](./app/api/places/search-text/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts), [`app/api/routes/matrix/route.ts`](./app/api/routes/matrix/route.ts)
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
