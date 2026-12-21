# AGENTS.md — Next.js App Router + `@googlemaps/react` Live Order Tracking

This repository implements **On-Demand Delivery Checkout, Zone Validation & Live Tracker** using Next.js App Router, React 19, TypeScript, `@googlemaps/react`, and server-side Next.js Route Handlers.

## Modern Google Maps Platform APIs Used

All mapping, location, routing, and validation code in this project uses **only modern, non-deprecated** Google Maps Platform APIs:

- **Maps JavaScript API (`@googlemaps/react` + `<gmp-map>`):**
  - `MapsSetup` with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`
  - `MapsLibraryLoader` and `useMapsLibrary` (`maps`, `marker`, `places`, `addressValidation`, `routes`, `geometry`, `core`)
  - `<gmp-map>` (`MapElement`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
  - `google.maps.Polygon` and `google.maps.Polyline` attached via `mapRef.current?.innerMap`
  - `google.maps.geometry.poly.containsLocation`, `encoding.decodePath`, `spherical.computeDistanceBetween`
- **Markers (`AdvancedMarkerElement`):**
  - `<gmp-advanced-marker>` with custom React/HTML marker badges and `gmpClickable` + `ongmp-click`
  - Courier marker animated smoothly at 60fps by updating `courierMarkerRef.current.position` inside `requestAnimationFrame`
- **Places API (New):**
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (using `event.placePrediction.toPlace().fetchFields(...)`)
- **Address Validation API v1 (Server BFF):**
  - `POST https://addressvalidation.googleapis.com/v1:validateAddress` via `app/api/address/validate/route.ts` with `X-Goog-Api-Key` and `X-Goog-FieldMask`
- **Routes API v2 (Server BFF):**
  - `POST https://routes.googleapis.com/directions/v2:computeRoutes` via `app/api/routes/compute/route.ts` with `X-Goog-Api-Key` and `X-Goog-FieldMask`
- **Maps Static API (Server BFF):**
  - `GET https://maps.googleapis.com/maps/api/staticmap` via `app/api/maps/static-receipt/route.ts`

## Key Implementation Files

- `app/layout.tsx` — Dynamic RootLayout initializing self-closing `<MapsSetup />` from runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']`
- `app/page.tsx` — Server page checking runtime API key presence
- `app/globals.css` — Viewport-locked desktop split-screen layout and responsive mobile styles
- `components/DeliveryTrackerApp.tsx` — Client workspace (`<MapsLibraryLoader>`, `<gmp-place-autocomplete>`, `<gmp-map>`, `<gmp-advanced-marker>`, polygon check, courier animation, and receipt card)
- `components/MapsErrorBoundary.tsx` — ErrorBoundary for Google Maps script/library load failures
- `lib/delivery-config.ts` — Chicago polygon vertices, Fulton Market Kitchen Hub coordinates, tiered pricing logic, and TypeScript interfaces
- `app/api/address/validate/route.ts` — Address Validation API v1 Route Handler
- `app/api/routes/compute/route.ts` — Routes API v2 Route Handler
- `app/api/maps/static-receipt/route.ts` — Maps Static API Route Handler
- `next.config.mjs` — Security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`)

## Strict Rules for Future Coding Agents

1. **NEVER introduce deprecated or disabled Google Maps APIs:**
   - NEVER use `google.maps.Marker` — always use `AdvancedMarkerElement` (`<gmp-advanced-marker>`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — always use `PlaceAutocompleteElement` (`<gmp-place-autocomplete>` with `ongmp-select`, NEVER `ongmp-placeselect`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — always use Routes API v2 (`/api/routes/compute` or `Route.computeRoutes`).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - NEVER use `PinElement.element` or `PinElement.glyph`.
2. **NEVER install banned wrapper packages:**
   - Do NOT install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **Preserve `@googlemaps/react` & Security Invariants:**
   - Keep `<MapsSetup />` self-closing (never wrapping children) and `internalUsageAttributionIds` set to `['gmp_git_agentsamples_v1.0.0']` via a module-level constant.
   - Keep all non-primitive props (`center`, `locationBias`, `includedRegionCodes`, `internalUsageAttributionIds`, `ongmp-*` callbacks) referentially stable.
   - NEVER call `addressvalidation.googleapis.com`, `routes.googleapis.com`, or `maps.googleapis.com/maps/api/staticmap` directly from client-side `fetch()` or `<img>` URLs with exposed API keys — always proxy through Next.js Route Handlers under `app/api/`.
   - NEVER hardcode API keys anywhere in source files or `.env.example`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `live-order-tracking` — On-Demand Delivery Checkout, Zone Validation & Live Tracker (Logistics, Dispatch & Tracking)
- **Framework:** `nextjs` (Next.js App Router + TypeScript (@googlemaps/react + Route Handlers))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Address Validation API, Maps Static API)
- **Environment Variable:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `addressValidation`, `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/address/validate`, `/api/maps/static-receipt`, `/api/routes/compute`

### Key Implementation Files

- **Map & Markers:** [`components/DeliveryTrackerApp.tsx`](./components/DeliveryTrackerApp.tsx)
- **Places, Routes & Geo Services:** [`components/DeliveryTrackerApp.tsx`](./components/DeliveryTrackerApp.tsx), [`lib/delivery-config.ts`](./lib/delivery-config.ts)
- **Backend API Proxy:** [`app/api/address/validate/route.ts`](./app/api/address/validate/route.ts), [`app/api/maps/static-receipt/route.ts`](./app/api/maps/static-receipt/route.ts), [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts)
- **App Entry & Config:** [`app/page.tsx`](./app/page.tsx), [`next.config.mjs`](./next.config.mjs)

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
