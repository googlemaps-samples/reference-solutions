# AGENTS.md — `react-vite` (`live-order-tracking`)

## Stack & Google Maps Platform APIs Used

- **Framework:** React 19 + Vite + TypeScript + `@googlemaps/react` (`<MapsSetup>`, `<MapsLibraryLoader>`, `useMapsLibrary`, `useMapsLibraries`, native `<gmp-*>` web components).
- **Usage Attribution:** `gmp_git_agentsamples_v1.0.0` passed via module-scope `ATTRIBUTION_IDS` (`internalUsageAttributionIds`) and `MAPS_OPTIONS.solutionChannel`.
- **Modern Google Maps Platform APIs:**
  - `Maps JavaScript API`: `<gmp-map mapId="DEMO_MAP_ID">` with imperative `google.maps.Polygon` and `google.maps.Polyline` attached to `innerMap`.
  - `Marker Library`: `<gmp-advanced-marker>` (`AdvancedMarkerElement`) for Fulton Market Kitchen Hub, Customer Drop-Off, and 60 fps `requestAnimationFrame`-animated Courier.
  - `Places API (New)`: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace().fetchFields(...)`).
  - `Address Validation API`: `AddressValidation.fetchAddressValidation()` (`importLibrary('addressValidation')`) with weekly-safe verdict fields (`validationGranularity`, `geocodeGranularity`, `addressComplete`, `hasUnconfirmedComponents`, `hasInferredComponents`, `hasReplacedComponents`), `metadata`, and `uspsData`.
  - `Routes API`: `Route.computeRoutes()` (`importLibrary('routes')`) with explicit field mask (`['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'legs']`) and `TRAFFIC_AWARE` routing.
  - `Geometry Library`: `google.maps.geometry.poly.containsLocation()` for polygon geofence verification and `google.maps.geometry.encoding.encodePath()` for static receipt route encoding.
  - `Maps Static API`: Embedded `<img id="static-receipt-map-img">` using `https://maps.googleapis.com/maps/api/staticmap` with `enc:` path and custom markers.

## Key Implementation Files

- `src/App.tsx`: Root `<MapsSetup>`, `<MapsLibraryLoader>`, `<MapsErrorBoundary>`, seed workflow, and 60 fps courier animation controller.
- `src/config/delivery.ts`: Fulton Market Kitchen Hub coordinates, Chicago delivery zone polygon, 8 km distance cap, tiered fee logic, and sample cart items.
- `src/services/deliveryService.ts`: `validateCheckoutAddress`, `evaluateDeliveryZoneAndRoute`, and `buildStaticReceiptMapUrl`.
- `src/utils/courierAnimation.ts`: Arc-length path segment builder and constant-speed courier interpolation.
- `src/components/CheckoutAddressCard.tsx`: `<gmp-place-autocomplete>`, preset controls, and Address Validation verdict UI.
- `src/components/DeliveryDispatchCard.tsx`: Tiered fee/ETA summary, order dispatch button, and courier progress bar.
- `src/components/OrderReceiptCard.tsx`: Itemized receipt and Maps Static API route summary image.
- `src/components/LiveTrackingMap.tsx`: `<gmp-map>` with custom `<gmp-advanced-marker>` pins, polygon/polyline overlays, and floating HUD/legend.
- `vite.config.ts`: `127.0.0.1` binding and security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).

## Strict Agent Mandates (Zero Deprecation & Security)

- **NEVER** introduce deprecated or disabled Google Maps Platform APIs:
  - Do NOT use `google.maps.Marker` (use `AdvancedMarkerElement` / `<gmp-advanced-marker>` with `mapId="DEMO_MAP_ID"`).
  - Do NOT use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or retired `gmp-placeselect` (use `<gmp-place-autocomplete>` + `ongmp-select` + `Place.fetchFields`).
  - Do NOT use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes`).
  - Do NOT use `@googlemaps/js-api-loader` v1 `new Loader()`, `PinElement.element`, `PinElement.glyph`, or banned wrapper packages (`@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
  - Do NOT call `routes.googleapis.com`, `places.googleapis.com`, or `addressvalidation.googleapis.com` directly via browser `fetch()`.
- **NEVER** hardcode API keys in source files or `.env.example`. Always load from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`.
- Keep `<MapsSetup>` self-closing, keep `ATTRIBUTION_IDS` / `MAPS_OPTIONS` / `MAPS_LIBRARIES` / `INITIAL_CENTER` as stable module-scope constants, and use camelCase JSX props on `<gmp-*>` elements.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `live-order-tracking` — On-Demand Delivery Checkout, Zone Validation & Live Tracker (Logistics, Dispatch & Tracking)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK + Browser CORS REST
- **API Key Tier:** Billed Google Cloud key required (Address Validation API, Maps Static API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `addressValidation`, `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/App.tsx`](./src/App.tsx), [`src/components/LiveTrackingMap.tsx`](./src/components/LiveTrackingMap.tsx)
- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/CheckoutAddressCard.tsx`](./src/components/CheckoutAddressCard.tsx), [`src/components/DeliveryDispatchCard.tsx`](./src/components/DeliveryDispatchCard.tsx), [`src/components/LiveTrackingMap.tsx`](./src/components/LiveTrackingMap.tsx), [`src/components/OrderReceiptCard.tsx`](./src/components/OrderReceiptCard.tsx)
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
npx vite preview --host 127.0.0.1 --port 4172 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
