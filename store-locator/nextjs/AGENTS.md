# AGENTS.md — Next.js Store Locator (`store-locator/nextjs`)

## Modern Google Maps Platform APIs Used

This project strictly uses modern, zero-deprecation Google Maps Platform APIs on React 19 + Next.js App Router:

- **Framework Loader:** `@googlemaps/react` (`<MapsSetup>`, `<MapsLibraryLoader>`, `useMapsLibraries`) with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`
- **2D Map Web Component:** `<gmp-map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`)
- **Markers & Clustering:** `google.maps.marker.AdvancedMarkerElement` + `@googlemaps/markerclusterer` (`MarkerClusterer`, `SuperClusterAlgorithm`)
- **Places API (New):**
  - Server Route Handlers: `POST https://places.googleapis.com/v1/places:searchText`, `POST https://places.googleapis.com/v1/places:autocomplete`, `GET https://places.googleapis.com/v1/places/{placeId}` with explicit `X-Goog-FieldMask` headers
  - Client JS SDK fallback: `Place.searchByText`, `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `AutocompleteSessionToken`, `Place.fetchFields`
- **Routes API v2:**
  - Server Route Handlers: `POST https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`, `POST https://routes.googleapis.com/directions/v2:computeRoutes` with explicit `X-Goog-FieldMask` headers (`routingPreference: 'TRAFFIC_AWARE'` only on `DRIVE`)
  - Client JS SDK fallback: `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`
- **Geocoding & Geometry:** `Geocoder.geocode` fallback and `geometry.encoding.decodePath` for polyline rendering

## Key Implementation Files

- `app/layout.tsx` — Dynamic Next.js root layout (`force-dynamic`) injecting runtime `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` into self-closing `<MapsSetup />`
- `app/page.tsx` — Root entry page rendering `<StoreLocatorApp />`
- `app/globals.css` — Viewport-locked split-screen layout and custom marker/cluster styles
- `components/StoreLocatorApp.tsx` — Split-screen state management, NYC origin autocomplete, branch/service filters, Route Matrix ranking, and active route selection
- `components/StoreLocatorMap.tsx` — `<gmp-map>` integration, `AdvancedMarkerElement` custom pins, `MarkerClusterer`, `InfoWindow`, and `Polyline` rendering
- `components/MapsErrorBoundary.tsx` — React error boundary for map loading errors
- `app/api/places/search/route.ts` — BFF proxy for Places API (New) Text Search
- `app/api/places/autocomplete/route.ts` — BFF proxy for Places API (New) Autocomplete
- `app/api/places/details/route.ts` — BFF proxy for Places API (New) Place Details
- `app/api/routes/matrix/route.ts` — BFF proxy for Routes API v2 Compute Route Matrix
- `app/api/routes/compute/route.ts` — BFF proxy for Routes API v2 Compute Routes
- `lib/branch-classifier.ts` — Deterministic branch classification (`Flagship Store`, `Express Kiosk`, `24/7 ATM`), service tag derivation, and formatters
- `lib/server-gmp.ts` — Server-side environment API key lookup
- `lib/types.ts` — TypeScript domain types
- `next.config.ts` — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)

## Mandatory Agent Guardrails (Do Not Violate)

- **NEVER** introduce deprecated or legacy GMP APIs: `google.maps.Marker`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `HeatmapLayer`, `google.maps.drawing`, `PinElement.element`, `PinElement.glyph`, or `gmp-placeselect`.
- **NEVER** call `place.isOpen()` on the `weekly` channel; inspect `regularOpeningHours.weekdayDescriptions` instead.
- **NEVER** install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
- **NEVER** call `googleapis.com` REST endpoints directly from browser `fetch()` (CORS trap); always route REST calls through `app/api/...` Route Handlers or use Maps JS SDK libraries.
- **NEVER** use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`; build marker and InfoWindow DOM strictly with `document.createElement` and `textContent`.
- **NEVER** hardcode API keys or set `output: 'export'` / `output: 'standalone'` in `next.config.ts`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `store-locator` — Multi-Branch Store, ATM & Inventory Locator (Local Discovery & Storefronts)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `@googlemaps/markerclusterer`
- **Server `/api/*` Proxy Routes:** `/api/places/autocomplete`, `/api/places/details`, `/api/places/search`, `/api/routes/compute`, `/api/routes/matrix`

### Key Implementation Files

- **Map & Markers:** [`components/StoreLocatorMap.tsx`](./components/StoreLocatorMap.tsx)
- **Places, Routes & Geo Services:** [`components/StoreLocatorApp.tsx`](./components/StoreLocatorApp.tsx), [`components/StoreLocatorMap.tsx`](./components/StoreLocatorMap.tsx)
- **Backend API Proxy:** [`app/api/places/autocomplete/route.ts`](./app/api/places/autocomplete/route.ts), [`app/api/places/details/route.ts`](./app/api/places/details/route.ts), [`app/api/places/search/route.ts`](./app/api/places/search/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts), [`app/api/routes/matrix/route.ts`](./app/api/routes/matrix/route.ts)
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
