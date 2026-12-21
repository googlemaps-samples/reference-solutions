# React 19 + Vite + TypeScript (`@googlemaps/react`) — `MapsSetup`, `MapsLibraryLoader`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `AddressValidation`, `Route.computeRoutes` — On-Demand Delivery Checkout, Zone Validation & Live Tracker

A standalone Chicago restaurant and grocery delivery checkout and live order-tracking web app built with **React 19**, **Vite**, **TypeScript**, and the official **`@googlemaps/react`** library (`<MapsSetup>`, `<MapsLibraryLoader>`, and native `<gmp-*>` custom elements).

## Highlights

- **Places Autocomplete & Address Validation:** Uses `<gmp-place-autocomplete>` (`ongmp-select` + `event.placePrediction.toPlace().fetchFields()`) paired with `AddressValidation.fetchAddressValidation()` (`importLibrary('addressValidation')`) to inspect weekly-safe deliverability verdict fields (`validationGranularity`, `geocodeGranularity`, `addressComplete`, `hasUnconfirmedComponents`, `hasInferredComponents`, `hasReplacedComponents`), property metadata, and USPS CASS/DPV signals.
- **Polygon Geofence & 8 km Road-Distance Check:** Verifies whether the validated Chicago drop-off coordinate lies inside the Fulton Market delivery zone `Polygon` (`google.maps.geometry.poly.containsLocation`) and within an 8.0 km driving distance cap calculated via `Route.computeRoutes()` (`importLibrary('routes')`).
- **Tiered Delivery Pricing & Traffic-Aware ETA:** Automatically prices eligible orders (`$2.99` ≤ 3.0 km, `$4.99` ≤ 5.5 km, `$6.99` ≤ 8.0 km) and surfaces live traffic-aware ETA.
- **Smooth Live Courier Tracking:** Renders custom `<gmp-advanced-marker>` pins on `<gmp-map mapId="DEMO_MAP_ID">` for the Fulton Market Kitchen Hub (`41.8868, -87.6486`), customer drop-off, and an active courier interpolated smoothly at 60 fps along the computed route polyline via `requestAnimationFrame`.
- **Order Receipt with Maps Static API Preview:** Generates an itemized Chicago receipt card embedding a live [Maps Static API](https://developers.google.com/maps/documentation/maps-static/start?utm_campaign=gmp_git_agentsamples_v1.0.0) route summary image (`enc:` encoded polyline + Kitchen and Drop-Off markers).

## Prerequisites & Setup

### 1. Obtain a Google Maps Platform API Key

- **Fastest Prototyping Option (Free, No Billing Required):** Mint a [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) by signing in with a Google account and accepting the Maps Demo Project Terms. Note that the Demo Key has a daily reset limit and is not for production use; check the [Demo Key documentation](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) for currently supported APIs.
- **Full Production / GCP Option:** Create an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) page and enable all five services:
  - [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Address Validation API](https://developers.google.com/maps/documentation/address-validation/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Maps Static API](https://developers.google.com/maps/documentation/maps-static/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **API Key Security:** Restrict your key by **HTTP referrer** (e.g., `http://127.0.0.1:5173/*`) and limit it strictly to the five APIs above following [Add restrictions to API keys](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local development with hot reload:

```bash
npm run dev
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Renders self-closing `<MapsSetup options={MAPS_OPTIONS} />` at the root with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, wraps `<DeliveryWorkspace>` in `<MapsErrorBoundary>` + `<MapsLibraryLoader>`, seeds `401 N Michigan Ave, Chicago, IL 60611`, and drives the 60 fps `requestAnimationFrame` courier simulation loop.
- **[`src/services/deliveryService.ts`](src/services/deliveryService.ts):** Executes `AddressValidation.fetchAddressValidation()`, `google.maps.geometry.poly.containsLocation()`, `Route.computeRoutes()`, `geometry.encoding.encodePath()`, and builds the Maps Static API receipt preview URL.
- **[`src/components/LiveTrackingMap.tsx`](src/components/LiveTrackingMap.tsx):** Renders `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` with custom `<gmp-advanced-marker>` pins and attaches the Chicago delivery `Polygon` and route `Polyline` to `innerMap`.
- **[`src/components/CheckoutAddressCard.tsx`](src/components/CheckoutAddressCard.tsx):** Mounts `<gmp-place-autocomplete>` (`ongmp-select`), preset in-zone/out-of-zone buttons, and the Address Validation verdict panel.

### Core Implementation Snippet

```tsx
const { routes } = await RouteClass.computeRoutes({
  origin: { lat: 41.8868, lng: -87.6486 },
  destination: validatedDropOff,
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'legs'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Google Maps Platform Compliance & Licensing

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond free tier or Demo Key prototyping limits.
- **Terms of Service:** Use of this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`). This license covers only the Google-sourced snippets, not the full generated project output.

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Address Validation API, Maps Static API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
