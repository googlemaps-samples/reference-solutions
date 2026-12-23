# SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components) — On-Demand Delivery Checkout, Zone Validation & Live Tracker (`AdvancedMarkerElement`, `PlaceAutocompleteElement`, `AddressValidation`, `Route.computeRoutes`)

A restaurant and grocery delivery checkout and live order-tracking app set in Chicago, with standalone implementations in multiple web frameworks. Use it as a starting point for delivery flows that validate addresses, price trips by distance, and show order progress in real time.

## Highlights

- **Checkout Autocomplete & Address Validation:** Enter a delivery address with `PlaceAutocompleteElement` suggestions (`gmp-select` + `Place.fetchFields`) and verify deliverability, granularity (`validationGranularity`, `geocodeGranularity`, `addressComplete`), property metadata, and USPS CASS/DPV signals via the Address Validation API.
- **Polygon Geofence & 8 km Distance Pricing:** Check if the drop-off falls inside the Fulton Market Chicago delivery polygon (`google.maps.geometry.poly.containsLocation`) and within the 8.0 km road-distance cap via `Route.computeRoutes`, with tiered delivery fees (\$2.99 ≤ 3 km, \$4.99 ≤ 5.5 km, \$6.99 ≤ 8 km) and traffic-aware ETA.
- **Live Courier Tracking Map:** Follow custom `AdvancedMarkerElement` pins for the Kitchen Hub, Customer Drop-off, and a Courier smoothly interpolated along the computed delivery polyline using `requestAnimationFrame`.
- **Static Receipt Route Summary:** View an itemized order receipt card featuring a live route preview image served through [`/api/maps/static-receipt`](src/routes/api/maps/static-receipt/+server.ts) (Maps Static API).

## Google Maps Platform Products Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Map`, `AdvancedMarkerElement`, `Polygon`, `geometry.poly.containsLocation`, `geometry.encoding.encodePath`)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`PlaceAutocompleteElement`, `Place.fetchFields`)
- [Address Validation API](https://developers.google.com/maps/documentation/address-validation/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`AddressValidation.fetchAddressValidation` + [`/api/address/validate`](src/routes/api/address/validate/+server.ts))
- [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes` + [`/api/routes/compute`](src/routes/api/routes/compute/+server.ts))
- [Maps Static API](https://developers.google.com/maps/documentation/maps-static/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) ([`/api/maps/static-receipt`](src/routes/api/maps/static-receipt/+server.ts))

## Quickstart & API Key Setup

### 1. Obtain a Google Maps API Key (or Free Maps Demo Key)

For zero-cost prototyping without a Cloud billing account:
1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key (note: demo keys have a daily reset limit and are for prototyping only).

For production deployments, create a restricted key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable the 5 APIs listed above, and follow [API key security best practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) (restricting by HTTP referrer / server IP and enabled APIs via [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)).

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **Client Map & SDK Integration ([`src/lib/maps.ts`](src/lib/maps.ts), [`src/routes/+page.svelte`](src/routes/+page.svelte)):** All Google Maps loading runs inside Svelte's `onMount` lifecycle using `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) and `$app/env/public` (`PUBLIC_GOOGLE_MAPS_API_KEY` declared dynamically in [`src/env.ts`](src/env.ts)). The map is initialized with `mapId: "DEMO_MAP_ID"` and `internalUsageAttributionIds: ["gmp_git_agentsamples_v1.0.0"]`.
- **Delivery Pricing & Geofence Logic ([`src/lib/delivery.ts`](src/lib/delivery.ts)):** Evaluates Chicago polygon containment and the 8.0 km road-distance cap, computes tiered delivery fees, and interpolates courier coordinates smoothly along the polyline.
- **SvelteKit BFF Endpoints:**
  - [`src/routes/api/address/validate/+server.ts`](src/routes/api/address/validate/+server.ts) — Server-side proxy for Address Validation API (`v1:validateAddress`) with `X-Goog-FieldMask`.
  - [`src/routes/api/routes/compute/+server.ts`](src/routes/api/routes/compute/+server.ts) — Server-side proxy for Routes API v2 (`directions/v2:computeRoutes`) with `X-Goog-FieldMask`.
  - [`src/routes/api/maps/static-receipt/+server.ts`](src/routes/api/maps/static-receipt/+server.ts) — Server-side proxy for Maps Static API returning PNG route summary bytes without exposing the API key in client HTML `<img>` URLs.

### Core Implementation Snippet

```typescript
// src/lib/maps.ts — Loading Maps JS API v2 libraries and computing traffic-aware delivery routes
setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [{ Route }, { AddressValidation }] = await Promise.all([
	importLibrary('routes'),
	importLibrary('addressValidation')
]);

const { routes } = await Route.computeRoutes({
	origin: KITCHEN_HUB.coords,
	destination: dropOffCoords,
	travelMode: 'DRIVING',
	routingPreference: 'TRAFFIC_AWARE',
	polylineQuality: 'HIGH_QUALITY',
	fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'legs'],
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) (including applicable regional and [EEA Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)). Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond free demo prototyping.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing the application for security and compliance.

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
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
