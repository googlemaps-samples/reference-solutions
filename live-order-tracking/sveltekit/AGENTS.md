# Agent Guidelines — `live-order-tracking` (`sveltekit`)

## Modern Google Maps Platform APIs Used

All map, places, validation, routing, and static receipt integrations in this project strictly use modern Google Maps Platform APIs with usage attribution `gmp_git_agentsamples_v1.0.0`:

- **Maps JS Loader v2 (`@googlemaps/js-api-loader`):** `setOptions()` + `importLibrary()` (guarded inside Svelte `onMount` so SSR never accesses `window` or `document`).
- **Interactive Map & Geofence:** `google.maps.Map` with `mapId: "DEMO_MAP_ID"` and `internalUsageAttributionIds: ["gmp_git_agentsamples_v1.0.0"]`, `google.maps.Polygon`, and `google.maps.geometry.poly.containsLocation`.
- **Markers:** `google.maps.marker.AdvancedMarkerElement` with DOM nodes attached via `marker.append(...)` (built with `document.createElement` / `document.createElementNS`, never `innerHTML`).
- **Places API (New):** `PlaceAutocompleteElement` listening to `gmp-select` (`event.placePrediction.toPlace().fetchFields(...)`).
- **Address Validation API:** `AddressValidation.fetchAddressValidation` (weekly-safe verdict fields: `validationGranularity`, `geocodeGranularity`, `addressComplete`, `hasUnconfirmedComponents`, `hasInferredComponents`, `hasReplacedComponents`, `metadata`, `uspsData`) plus SvelteKit server proxy `POST /api/address/validate`.
- **Routes API:** `Route.computeRoutes` (with `createPolylines` and `geometry.encoding.encodePath`) plus SvelteKit server proxy `POST /api/routes/compute`.
- **Maps Static API:** Server-side proxy `GET /api/maps/static-receipt` returning PNG route summary bytes without exposing API keys in client HTML.

## Key Implementation Files

- [`vite.config.ts`](vite.config.ts) — SvelteKit 3 Vite plugin configuration (`sveltekit()` with `@sveltejs/adapter-auto` and `vitePreprocess`) bound to `127.0.0.1`.
- [`src/hooks.server.ts`](src/hooks.server.ts) — Global `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` security headers.
- [`src/lib/delivery.ts`](src/lib/delivery.ts) — Chicago kitchen hub & delivery polygon constants, tiered fee logic, and Haversine polyline interpolation helpers.
- [`src/lib/maps.ts`](src/lib/maps.ts) — `@googlemaps/js-api-loader` v2 setup, custom `AdvancedMarkerElement` factories, Address Validation, and `Route.computeRoutes` wrappers.
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Viewport-locked split-screen UI, `onMount` map/autocomplete lifecycle, and `requestAnimationFrame` courier simulation.
- [`src/lib/components/CheckoutAddressCard.svelte`](src/lib/components/CheckoutAddressCard.svelte) — Places Autocomplete host, address validation verdict display, and zone eligibility badge.
- [`src/lib/components/DeliveryDispatchCard.svelte`](src/lib/components/DeliveryDispatchCard.svelte) — Tiered delivery fee, traffic-aware ETA, order placement, and courier progress controls.
- [`src/lib/components/OrderReceiptCard.svelte`](src/lib/components/OrderReceiptCard.svelte) — Itemized receipt and Maps Static API route summary image.
- [`src/routes/api/address/validate/+server.ts`](src/routes/api/address/validate/+server.ts) — Address Validation API BFF endpoint.
- [`src/routes/api/routes/compute/+server.ts`](src/routes/api/routes/compute/+server.ts) — Routes API v2 BFF endpoint.
- [`src/routes/api/maps/static-receipt/+server.ts`](src/routes/api/maps/static-receipt/+server.ts) — Maps Static API PNG BFF endpoint.

## Non-Negotiable Rules for Future Coding Agents

1. **NEVER** introduce deprecated or disabled Google Maps APIs:
   - No `google.maps.Marker` (use `AdvancedMarkerElement` with `mapId: "DEMO_MAP_ID"`).
   - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect` event (use `PlaceAutocompleteElement` + `gmp-select` + `Place`).
   - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / Routes API v2).
   - No `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - No `@googlemaps/js-api-loader` v1 `new Loader(...).load()` (use `setOptions()` + `importLibrary()`).
   - No `PinElement.element` or `PinElement.glyph`.
   - No beta-only properties (`possibleNextAction`, `Place.prototype.isOpen()`, `gmp-click`) unless explicitly running on `v: "beta"`.
2. **NEVER** install banned wrappers (`@googlemaps/extended-component-library`, `svelte-google-maps`, `@beyonk/svelte-google-maps`, `svelte-map-google`).
3. **NEVER** hardcode API keys or expose secrets in client HTML; always read `PUBLIC_GOOGLE_MAPS_API_KEY` via `$app/env/public` (declared dynamically in [`src/env.ts`](src/env.ts)).
4. **NEVER** use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`; construct custom marker DOM nodes via `document.createElement` and `textContent`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `live-order-tracking` — On-Demand Delivery Checkout, Zone Validation & Live Tracker (Logistics, Dispatch & Tracking)
- **Framework:** `sveltekit` (SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components))
- **Transport Mode:** Full-Stack Server BFF
- **API Key Tier:** Billed Google Cloud key required (Address Validation API, Maps Static API)
- **Environment Variable:** `PUBLIC_GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `addressValidation`, `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/address/validate`, `/api/maps/static-receipt`, `/api/routes/compute`

### Key Implementation Files

- **Map & Markers:** [`src/routes/+page.svelte`](./src/routes/+page.svelte)
- **Places, Routes & Geo Services:** [`src/lib/components/CheckoutAddressCard.svelte`](./src/lib/components/CheckoutAddressCard.svelte), [`src/lib/components/DeliveryDispatchCard.svelte`](./src/lib/components/DeliveryDispatchCard.svelte), [`src/lib/components/OrderReceiptCard.svelte`](./src/lib/components/OrderReceiptCard.svelte), [`src/lib/delivery.ts`](./src/lib/delivery.ts), [`src/lib/maps.ts`](./src/lib/maps.ts)
- **Backend API Proxy:** [`src/routes/api/address/validate/+server.ts`](./src/routes/api/address/validate/+server.ts), [`src/routes/api/maps/static-receipt/+server.ts`](./src/routes/api/maps/static-receipt/+server.ts), [`src/routes/api/routes/compute/+server.ts`](./src/routes/api/routes/compute/+server.ts)
- **App Entry & Config:** [`src/hooks.server.ts`](./src/hooks.server.ts), [`src/routes/+page.svelte`](./src/routes/+page.svelte), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npm run check
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4174 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
