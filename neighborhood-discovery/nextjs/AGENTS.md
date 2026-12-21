# AGENTS.md — Next.js App Router + TypeScript (`@googlemaps/react` + Route Handlers)

## Modern Google Maps Platform APIs Used

This project strictly uses modern, non-deprecated Google Maps Platform APIs with usage attribution `gmp_git_agentsamples_v1.0.0`:

- **Maps JavaScript API (`v: 'weekly'`, `@googlemaps/react`):**
  - `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` (self-closing in `src/app/layout.tsx`)
  - `<MapsLibraryLoader libraries={['maps', 'marker', 'places', 'geocoding', 'core']}>` inside `MapsErrorBoundary`
  - `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` (`MapElement`)
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) + `PinElement` (attached directly via `replaceChildren(pinElement)`, using `glyphText`)
  - `google.maps.Circle` on `innerMap` for the 5 km radius overlay (`clickable: false`)
- **Places API (New):**
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace().fetchFields(...)`)
  - REST endpoints proxied via Next.js Route Handlers with `X-Goog-Api-Key` and `X-Goog-FieldMask`:
    - `https://places.googleapis.com/v1/places:searchNearby`
    - `https://places.googleapis.com/v1/places:searchText`
    - `https://places.googleapis.com/v1/places/{placeId}`
    - `https://places.googleapis.com/v1/{name}/media`
- **Geocoding API:**
  - `https://maps.googleapis.com/maps/api/geocode/json` proxied via `/api/geocode` for forward and reverse geocoding.

## Key Implementation Files

- [`next.config.ts`](next.config.ts) — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`); no static export override.
- [`src/app/layout.tsx`](src/app/layout.tsx) — `force-dynamic` runtime key lookup and self-closing `<MapsSetup />`.
- [`src/app/page.tsx`](src/app/page.tsx) — `force-dynamic` entry passing runtime key status.
- [`src/app/globals.css`](src/app/globals.css) — Viewport-locked split-screen layout and `<gmp-*>` sizing.
- [`src/lib/constants.ts`](src/lib/constants.ts) — Central London presets, 5 km radius, category pin styles, attribution IDs.
- [`src/lib/places-utils.ts`](src/lib/places-utils.ts) — Places API (New) normalization and `weekly`-channel safe opening hours formatting.
- [`src/lib/server-api-key.ts`](src/lib/server-api-key.ts) — Server-side API key helper and security headers.
- [`src/app/api/places/nearby/route.ts`](src/app/api/places/nearby/route.ts) — BFF proxy for `places:searchNearby`.
- [`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts) — BFF proxy for `places:searchText`.
- [`src/app/api/places/details/route.ts`](src/app/api/places/details/route.ts) — BFF proxy for `places/{placeId}`.
- [`src/app/api/places/photo/route.ts`](src/app/api/places/photo/route.ts) — BFF proxy for Places photo media.
- [`src/app/api/geocode/route.ts`](src/app/api/geocode/route.ts) — BFF proxy for forward & reverse geocoding.
- [`src/components/NeighborhoodDiscoveryApp.tsx`](src/components/NeighborhoodDiscoveryApp.tsx) — Client state orchestrator wrapped in `<MapsErrorBoundary>` and `<MapsLibraryLoader>`.
- [`src/components/NeighborhoodHeader.tsx`](src/components/NeighborhoodHeader.tsx) — Fixed header with `<gmp-place-autocomplete>`, Geocode action, neighborhood presets, 5 km toggle, and Compare toggle.
- [`src/components/NeighborhoodMap.tsx`](src/components/NeighborhoodMap.tsx) — 2D `<gmp-map>` with `AdvancedMarkerElement` + `PinElement` markers, 5 km `Circle`, and map-click reverse geocoding.
- [`src/components/DirectorySidebar.tsx`](src/components/DirectorySidebar.tsx) — Category chips, keyword filter, scrollable place cards, and session Community Spots list.
- [`src/components/PlaceDetailsDrawer.tsx`](src/components/PlaceDetailsDrawer.tsx) — Live place details drawer (photos, ratings, hours, reviews) and reverse-geocode community spot pinning inspector.
- [`src/components/ComparisonPanel.tsx`](src/components/ComparisonPanel.tsx) — Side-by-side comparison panel for up to 3 places.

## Strict Guardrails for Future Agents

**NEVER** introduce deprecated or banned Google Maps Platform APIs or patterns:
- **NEVER** use `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.visualization.HeatmapLayer`, or `google.maps.drawing`.
- **NEVER** listen to retired `gmp-placeselect` (use `ongmp-select`).
- **NEVER** call beta-only `Place.prototype.isOpen()` on the `weekly` channel; use `regularOpeningHours.weekdayDescriptions` or `openNow` from Places API (New).
- **NEVER** use `PinElement.element` or `PinElement.glyph` (use `PinElement` directly with `glyphText` / `glyphSrc`).
- **NEVER** install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- **NEVER** hardcode API keys or call `googleapis.com` REST endpoints directly from browser `fetch()`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `neighborhood-discovery` — Hyperlocal Neighborhood Directory & Spot Mapper (Local Discovery & Storefronts)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/geocode`, `/api/places/details`, `/api/places/nearby`, `/api/places/photo`, `/api/places/search`

### Key Implementation Files

- **Map & Markers:** [`src/components/NeighborhoodMap.tsx`](./src/components/NeighborhoodMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/NeighborhoodDiscoveryApp.tsx`](./src/components/NeighborhoodDiscoveryApp.tsx), [`src/components/NeighborhoodHeader.tsx`](./src/components/NeighborhoodHeader.tsx), [`src/components/PlaceDetailsDrawer.tsx`](./src/components/PlaceDetailsDrawer.tsx)
- **Backend API Proxy:** [`src/app/api/geocode/route.ts`](./src/app/api/geocode/route.ts), [`src/app/api/places/details/route.ts`](./src/app/api/places/details/route.ts), [`src/app/api/places/nearby/route.ts`](./src/app/api/places/nearby/route.ts), [`src/app/api/places/photo/route.ts`](./src/app/api/places/photo/route.ts), [`src/app/api/places/search/route.ts`](./src/app/api/places/search/route.ts)
- **App Entry & Config:** [`next.config.ts`](./next.config.ts), [`src/app/page.tsx`](./src/app/page.tsx)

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
