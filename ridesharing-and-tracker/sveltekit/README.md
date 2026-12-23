# Rideshare Booking, Fare Estimator & Live Driver Tracking — SvelteKit + TypeScript (`@googlemaps/js-api-loader` + `Map`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `Route`)

A standalone Los Angeles rideshare booking, transparent fare estimation, eco-friendly route comparison, and live driver-dispatch simulation web app built with **SvelteKit v3**, **Svelte 5**, **TypeScript**, and modern, zero-deprecation **Google Maps Platform** APIs.

## Highlights

- Enter pickup and drop-off locations to plan a trip immediately on the map.
- Compare the fastest traffic-aware route against an eco-friendly route, including estimated fuel or energy savings.
- Review transparent Economy, Comfort, and Green fare estimates calculated from trip distance and duration.
- Follow a simulated dispatch of the closest nearby driver as it moves along the pickup and trip route with live arrival time updates.

## Google Maps Platform Products Used

- **[Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)** — 2D vector map (`mapId: 'DEMO_MAP_ID'`), `AdvancedMarkerElement`, `Polyline`, and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` loaded dynamically via [`@googlemaps/js-api-loader`](https://developers.google.com/maps/documentation/javascript/load-maps-js-api?utm_campaign=gmp_git_agentsamples_v1.0.0) v2 (`setOptions` + `importLibrary`).
- **[Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)** — Native `PlaceAutocompleteElement` (`gmp-select` event + `placePrediction.toPlace()` + `place.fetchFields`), `Place.searchByText`, and server-side `places:searchText` via [`POST /api/places/search`](src/routes/api/places/search/+server.ts).
- **[Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)** — Server-side [`POST /api/routes/compute`](src/routes/api/routes/compute/+server.ts) (`directions/v2:computeRoutes` with `TRAFFIC_AWARE_OPTIMAL`, `FUEL_EFFICIENT`, and `FUEL_CONSUMPTION`), [`POST /api/routes/matrix`](src/routes/api/routes/matrix/+server.ts) (`distanceMatrix/v2:computeRouteMatrix`), and `Route.computeRoutes` client fallback.
- **[Maps JS Geometry Library](https://developers.google.com/maps/documentation/javascript/geometry?utm_campaign=gmp_git_agentsamples_v1.0.0)** — `encoding.decodePath`, `spherical.computeDistanceBetween`, `spherical.computeHeading`, and `spherical.interpolate` for constant-speed vehicle animation.

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

**Quickstart (Prototyping Only — Free Zero-Billing Maps Demo Key):**
1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no billing card or Google Cloud project required).
3. Accept the Maps Demo Project Terms when prompted, then generate and copy your demo key. *(Note: the Maps Demo Key has a daily reset limit and is for prototyping only.)*

**Production:**
- Create an API key in [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**, and restrict your key by HTTP referrer / server IP and API allowlist ([API Key Security Best Practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- Usage of Google Maps Platform products and services in production may incur costs against your Google Cloud project billing account.

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your-api-key>

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For interactive development with HMR:

```bash
npm run dev -- --host 127.0.0.1
```

## Architecture Summary

- **Browser Client ([`src/routes/+page.svelte`](src/routes/+page.svelte))**: Guards all Maps JS SDK loading inside Svelte's `onMount` lifecycle so SSR never accesses `window` or `document`. Reads `PUBLIC_GOOGLE_MAPS_API_KEY` from `$app/env/public` (configured in [`src/env.ts`](src/env.ts)) so production builds remain secret-free. Mounts two `PlaceAutocompleteElement` widgets imperatively and drives 60fps `requestAnimationFrame` vehicle interpolation along decoded route polylines.
- **SvelteKit BFF Proxy (`src/routes/api/...`)**: Keeps REST field masks (`X-Goog-FieldMask`) and upstream `googleapis.com` calls off the browser to avoid CORS traps:
  - [`src/routes/api/places/search/+server.ts`](src/routes/api/places/search/+server.ts) — Resolves text queries via `places.googleapis.com/v1/places:searchText`.
  - [`src/routes/api/routes/compute/+server.ts`](src/routes/api/routes/compute/+server.ts) — Computes fastest (`DEFAULT_ROUTE`) and eco-friendly (`FUEL_EFFICIENT`) driving routes with `FUEL_CONSUMPTION`.
  - [`src/routes/api/routes/matrix/+server.ts`](src/routes/api/routes/matrix/+server.ts) — Evaluates candidate driver ETAs via `distanceMatrix/v2:computeRouteMatrix`.
- **Security Headers ([`src/hooks.server.ts`](src/hooks.server.ts))**: Enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, and `Referrer-Policy: strict-origin-when-cross-origin`.

### Core Implementation Snippet

```ts
setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [coreLib, mapsLib, markerLib, placesLib, routesLib, geometryLib] = await Promise.all([
	importLibrary('core'),
	importLibrary('maps'),
	importLibrary('marker'),
	importLibrary('places'),
	importLibrary('routes'),
	importLibrary('geometry')
]);

const map = new mapsLib.Map(mapEl, {
	center: { lat: 34.0328, lng: -118.3669 },
	zoom: 12,
	mapId: 'DEMO_MAP_ID',
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform APIs and SDKs in this sample is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0), and regional terms such as [EEA Maps Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated project output; review and test your deployment for security and ToS compliance.

## Standalone Framework Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
