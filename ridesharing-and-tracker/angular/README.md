# Rideshare Booking, Fare Estimator & Live Driver Tracking — Angular Standalone Components + TypeScript (`@angular/google-maps`) with `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, and `Route.computeRoutes`

A 100% standalone Los Angeles rideshare booking, transparent fare estimation, eco-friendly route comparison, and live driver-tracking web application built with **Angular 22 Standalone Components**, **TypeScript**, and **`@angular/google-maps`**, using exclusively modern, zero-deprecation Google Maps Platform APIs.

## Highlights

- Enter pickup and drop-off locations with [`PlaceAutocompleteElement`](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new?utm_campaign=gmp_git_agentsamples_v1.0.0) (pre-seeded with Los Angeles Union Station and Santa Monica Pier via `Place.searchByText` / Places API New).
- Compare the fastest traffic-aware route (`TRAFFIC_AWARE_OPTIMAL`) against an eco-friendly route (`FUEL_EFFICIENT`), including estimated fuel/energy and CO₂ savings across `GASOLINE`, `HYBRID`, and `ELECTRIC` drivetrains.
- Review transparent **MetroX Economy**, **Metro Comfort**, and **Metro Green EV** fare estimates calculated dynamically from live trip distance and duration.
- Follow a simulated dispatch of the closest nearby candidate driver (`RouteMatrix` / `computeRouteMatrix` ranking + `AdvancedMarkerElement` smooth 60fps polyline animation via `google.maps.geometry.spherical`).

## Google Maps Platform APIs Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (Vector Map with `mapId: "DEMO_MAP_ID"`, `MapAdvancedMarker` / `AdvancedMarkerElement`, `MapPolyline`)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`PlaceAutocompleteElement` with `gmp-select`, `Place.searchByText`, and `places:searchText`)
- [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes`, `directions/v2:computeRoutes` with `FUEL_EFFICIENT` & `FUEL_CONSUMPTION`, and `distanceMatrix/v2:computeRouteMatrix`)
- [Maps JavaScript API Geometry Library](https://developers.google.com/maps/documentation/javascript/geometry?utm_campaign=gmp_git_agentsamples_v1.0.0) (`encoding.decodePath` and `spherical.interpolate` / `spherical.computeHeading`)

## Setup & Running Locally

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Maps Demo Key (Fastest for Prototyping, Zero Billing Required):**
1. Visit the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no billing card requested) and accept the Maps Demo Project Terms.
3. Click to generate and copy your Demo Key. *(Note: The Demo Key has daily quota limits, is for prototyping only, and covers Maps JavaScript API, Places API, and `computeRoutes`; this app automatically falls back to `geometry.spherical` ranking when `computeRouteMatrix` is excluded.)*

**Option B — Production Google Cloud Key:**
1. Create an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
3. Apply HTTP referrer and API restrictions following [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Build

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
```

### 3. Start the Production Server (with Runtime Env Injection & BFF Proxy)

```bash
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Open `http://127.0.0.1:4200` in your browser.

## Architecture Summary

- [`serve-dist.mjs`](./serve-dist.mjs): Loopback-bound (`127.0.0.1`) Node.js server that serves the Angular production bundle, injects `GOOGLE_MAPS_API_KEY` at runtime via `/env-config.js`, sets security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`), and exposes BFF proxy endpoints (`POST /api/routes/compute`, `POST /api/routes/matrix`, `POST /api/places/search`).
- [`src/app/services/maps-loader.service.ts`](./src/app/services/maps-loader.service.ts): Dynamically loads `core`, `maps`, `marker`, `places`, `routes`, and `geometry` libraries via `@googlemaps/js-api-loader` (`setOptions` + `importLibrary`).
- [`src/app/components/place-autocomplete-input.component.ts`](./src/app/components/place-autocomplete-input.component.ts): Standalone Angular component (`CUSTOM_ELEMENTS_SCHEMA`) mounting `PlaceAutocompleteElement`, listening to `gmp-select`, and resolving Place Details via `place.fetchFields()`.
- [`src/app/services/rideshare-api.service.ts`](./src/app/services/rideshare-api.service.ts): Computes dual fastest vs. eco-friendly routes, ranks candidate drivers, and calculates transparent fares and CO₂/fuel savings.
- [`src/app/app.component.ts`](./src/app/app.component.ts): Orchestrates the viewport-locked split-screen UI, `@angular/google-maps` `<google-map>`, `<map-polyline>`, `<map-advanced-marker>`, and 60fps `requestAnimationFrame` driver tracking.

### Core Implementation Snippet (Dual Route Computation)

```typescript
const { Route, RoutingPreference, ReferenceRoute, ComputeRoutesExtraComputation } =
  await importLibrary('routes');

const { routes } = await Route.computeRoutes({
  origin,
  destination,
  travelMode: google.maps.TravelMode.DRIVING,
  routingPreference: RoutingPreference.TRAFFIC_AWARE_OPTIMAL,
  requestedReferenceRoutes: [ReferenceRoute.FUEL_EFFICIENT],
  extraComputations: [ComputeRoutesExtraComputation.FUEL_CONSUMPTION],
  routeModifiers: {
    vehicleInfo: { emissionType: 'HYBRID' as google.maps.routes.VehicleEmissionType },
  },
  fields: [
    'distanceMeters',
    'durationMillis',
    'staticDurationMillis',
    'path',
    'routeLabels',
    'travelAdvisory',
  ],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Sample Implementations Across Frameworks

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/) *(current implementation)*
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & Licensing

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond the free Maps Demo Key or free tier limits.
- **Terms of Service:** Use of this application and Google Maps Platform APIs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional/EEA terms and Prohibited Territories restrictions.
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing the code for security and Terms of Service compliance.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
