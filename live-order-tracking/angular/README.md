# On-Demand Delivery Checkout, Zone Validation & Live Tracker — Angular Standalone Components + TypeScript (`@angular/google-maps`) (`AdvancedMarkerElement`, `PlaceAutocompleteElement`, `AddressValidation`, `Route.computeRoutes`, Maps Static API)

A restaurant and grocery delivery checkout and live order-tracking app set in Chicago, built with **Angular Standalone Components + TypeScript (`@angular/google-maps`)** and modern Google Maps Platform APIs. Use it as a starting point for delivery flows that validate addresses, price trips by road distance, and show live courier progress in real time.

## Features

- **Address Autocomplete & Deliverability Verification:** Uses `PlaceAutocompleteElement` (`<gmp-place-autocomplete>` with `gmp-select` and `placePrediction.toPlace().fetchFields()`) paired with `AddressValidation.fetchAddressValidation` to inspect `validationGranularity`, `geocodeGranularity`, `addressComplete`, property metadata, and USPS DPV/CASS signals.
- **Polygon Zone & 8 km Road-Distance Guardrails:** Checks drop-off coordinates against a Chicago delivery zone `Polygon` via `google.maps.geometry.poly.containsLocation` and enforces an 8.0 km road-distance cap computed via `Route.computeRoutes` with traffic-aware ETA.
- **Tiered Delivery Pricing & Live Courier Animation:** Calculates distance-based delivery fees (`$2.99` <= 3.0 km, `$4.99` <= 5.5 km, `$6.99` <= 8.0 km) and smoothly animates a custom courier `AdvancedMarkerElement` along the decoded driving route via `requestAnimationFrame`.
- **Order Receipt Card with Static Route Summary:** Encodes the route path using `google.maps.geometry.encoding.encodePath` and embeds a live [Maps Static API](https://developers.google.com/maps/documentation/maps-static/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) route summary image in the itemized order receipt.

## Google Maps Platform Products & Classes Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`GoogleMap`, `MapPolygon`, `MapPolyline`, `MapAdvancedMarker` via `@angular/google-maps`, loaded with `@googlemaps/js-api-loader` v2 `setOptions()` + `importLibrary()`)
- [Places API (New)](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new?utm_campaign=gmp_git_agentsamples_v1.0.0) (`PlaceAutocompleteElement`, `Place`, `gmp-select`)
- [Address Validation API](https://developers.google.com/maps/documentation/javascript/address-validation/validate-address?utm_campaign=gmp_git_agentsamples_v1.0.0) (`AddressValidation.fetchAddressValidation`)
- [Routes API](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes`)
- [Maps Static API](https://developers.google.com/maps/documentation/maps-static/start?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Prerequisites

- **Node.js `>=22.0.0`** and **npm**
- A Google Maps Platform API key (`GOOGLE_MAPS_API_KEY`)

### Quickstart: Get a Free Maps Demo Key (No Billing Required)

1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no billing card required) and accept the Maps Demo Project Terms.
3. Generate and copy your demo key.
4. For production deployments, create a key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) with **Maps JavaScript API**, **Places API (New)**, **Address Validation API**, **Routes API**, and **Maps Static API** enabled, and apply HTTP referrer & API restrictions per [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Setup & Run Locally

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=your_key_here

npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in your browser.

## Architecture & Core Implementation

- **[`src/app/services/maps-loader.service.ts`](src/app/services/maps-loader.service.ts)**: Reads the runtime API key injected by [`serve-dist.mjs`](serve-dist.mjs) at `/env-config.js`, configures `@googlemaps/js-api-loader` v2 (`setOptions`), and dynamically imports `maps`, `marker`, `places`, `addressValidation`, `routes`, `geometry`, and `core` in parallel.
- **[`src/app/services/delivery-tracking.service.ts`](src/app/services/delivery-tracking.service.ts)**: Runs `AddressValidation.fetchAddressValidation`, `google.maps.geometry.poly.containsLocation`, `Route.computeRoutes`, polyline distance interpolation, and Maps Static API URL generation.
- **[`src/app/app.ts`](src/app/app.ts)** & **[`src/app/app.html`](src/app/app.html)**: Standalone Angular component with `CUSTOM_ELEMENTS_SCHEMA` mounting `<gmp-place-autocomplete>`, `<google-map mapId="DEMO_MAP_ID">`, `<map-polygon>`, `<map-polyline>`, and `<map-advanced-marker>` with `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **[`serve-dist.mjs`](serve-dist.mjs)**: Lightweight Node.js static server bound strictly to `127.0.0.1` that serves the production Angular bundle with security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`) and runtime `/env-config.js` key injection.

```ts
const [{ Route }, { poly, encoding }] = await Promise.all([
  google.maps.importLibrary('routes') as Promise<google.maps.RoutesLibrary>,
  google.maps.importLibrary('geometry') as Promise<google.maps.GeometryLibrary>,
]);

const insidePolygon = poly.containsLocation(
  destination,
  new google.maps.Polygon({ paths: CHICAGO_DELIVERY_ZONE_PATH }),
);

const { routes } = await Route.computeRoutes({
  origin: KITCHEN_HUB.location,
  destination,
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'legs'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Compliance & Licensing Notice

- **Usage Costs:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud billing account when moving beyond prototyping. Restrict your production key by HTTP referrer and enabled APIs ([Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **Terms of Service:** Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Apache 2.0 License Scope:** Google-sourced code snippets are provided "as-is" under the Apache 2.0 License. That license applies only to Google-sourced snippets and not to the full generated project output.

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/) *(current implementation)*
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
