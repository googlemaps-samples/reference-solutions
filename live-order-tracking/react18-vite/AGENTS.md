# AGENTS.md — `react18-vite` Live Order Tracking

This repository is a standalone **React 18 + Vite + TypeScript** implementation using `@vis.gl/react-google-maps` and modern Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API (`maps`, `marker`, `core`, `geometry`)**:
  - `<APIProvider>`, `<Map>` (aliased as `GoogleMap`), and `<AdvancedMarker>` from `@vis.gl/react-google-maps`
  - `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
  - `google.maps.Polygon`, `google.maps.Polyline`, `google.maps.LatLngBounds`
  - `geometry.poly.containsLocation` and `geometry.encoding.encodePath`
- **Places API (New) (`places`)**:
  - `PlaceAutocompleteElement` mounted imperatively via `useRef` + `useEffect`
  - `gmp-select` event listener + `event.placePrediction.toPlace().fetchFields(...)`
- **Address Validation API (`addressValidation`)**:
  - `AddressValidation.fetchAddressValidation(...)` with `uspsCASSEnabled: true` and weekly-safe verdict fields (`validationGranularity`, `geocodeGranularity`, `addressComplete`, `hasUnconfirmedComponents`, `hasInferredComponents`, `hasReplacedComponents`, `metadata`, `uspsData`)
- **Routes API (`routes`)**:
  - `Route.computeRoutes(...)` with `travelMode: 'DRIVING'`, `routingPreference: 'TRAFFIC_AWARE'`, and explicit field masks
- **Maps Static API**:
  - Direct HTTPS `<img>` requests to `https://maps.googleapis.com/maps/api/staticmap` with kitchen/drop-off markers and `enc:` route polyline

## Zero-Deprecation Guardrails for Future Agents

NEVER introduce any of the following legacy or prohibited APIs/packages:
- `google.maps.Marker` or `<Marker>` (always use `AdvancedMarkerElement` / `<AdvancedMarker>` with `mapId="DEMO_MAP_ID"`)
- `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or `gmp-placeselect`
- `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`
- `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`
- Legacy wrapper packages (`@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` / `<gmpx-*>`)
- `@googlemaps/react` (requires React >= 19; this project is pinned to React 18)
- `innerHTML`, `outerHTML`, `document.write`, `insertAdjacentHTML`, or hardcoded API keys

## Key Implementation Files

- [`package.json`](package.json): React 18.3.x, `@vis.gl/react-google-maps`, Vite, TypeScript, `@types/google.maps`
- [`vite.config.ts`](vite.config.ts): `127.0.0.1` binding and security headers (`X-Content-Type-Options`, `X-Frame-Options`)
- [`src/App.tsx`](src/App.tsx): `<APIProvider>`, StrictMode-safe validation/routing pipeline, and `requestAnimationFrame` courier animation
- [`src/constants/chicagoDelivery.ts`](src/constants/chicagoDelivery.ts): Fulton Market Kitchen Hub, Chicago delivery zone polygon, 8.0 km limit, and basket items
- [`src/types/delivery.ts`](src/types/delivery.ts): Shared domain interfaces
- [`src/utils/geo.ts`](src/utils/geo.ts): Polyline interpolation, tiered fee calculation, Address Validation parser, and Maps Static API URL builder
- [`src/components/CheckoutAddressForm.tsx`](src/components/CheckoutAddressForm.tsx): Imperative `PlaceAutocompleteElement`, presets, and Address Validation verdict UI
- [`src/components/DeliveryDispatchPanel.tsx`](src/components/DeliveryDispatchPanel.tsx): Tiered fee, traffic ETA, order dispatch, and live courier telemetry
- [`src/components/LiveTrackingMap.tsx`](src/components/LiveTrackingMap.tsx): Interactive map, zone polygon, route polyline, and custom `AdvancedMarker` pins
- [`src/components/OrderReceiptCard.tsx`](src/components/OrderReceiptCard.tsx): Itemized receipt and Maps Static API route summary image
- [`src/styles/app.css`](src/styles/app.css): Viewport-locked split-screen layout and responsive styling

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `live-order-tracking` — On-Demand Delivery Checkout, Zone Validation & Live Tracker (Logistics, Dispatch & Tracking)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK + Browser CORS REST
- **API Key Tier:** Billed Google Cloud key required (Address Validation API, Maps Static API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `addressValidation`, `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/LiveTrackingMap.tsx`](./src/components/LiveTrackingMap.tsx)
- **Places, Routes & Geo Services:** [`src/App.tsx`](./src/App.tsx), [`src/components/CheckoutAddressForm.tsx`](./src/components/CheckoutAddressForm.tsx), [`src/utils/geo.ts`](./src/utils/geo.ts)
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
