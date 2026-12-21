# Rideshare Booking, Fare Estimator & Live Driver Tracking — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers) with `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, and `Route`

A standalone Los Angeles rideshare passenger booking, fastest vs. eco-friendly route comparison, transparent fare estimation, and live driver-dispatch tracking web application built with **Next.js App Router**, **React 19**, **TypeScript**, **`@googlemaps/react`**, and server-side **Route Handlers** proxying Google Maps Platform REST APIs.

## Highlights

- **Pre-Seeded Trip Planner (`PlaceAutocompleteElement` + Places API (New)):** Resolves Los Angeles Union Station (pickup) and Santa Monica Pier (drop-off) live on load via [`app/api/places/search/route.ts`](app/api/places/search/route.ts) (`places:searchText`), with interactive `<gmp-place-autocomplete>` (`ongmp-select`) inputs and a one-click swap control.
- **Fastest vs. Eco-Friendly Route Comparison (Routes API v2):** Computes both the `TRAFFIC_AWARE_OPTIMAL` fastest route (`DEFAULT_ROUTE`) and the `FUEL_EFFICIENT` eco-friendly route with `FUEL_CONSUMPTION` telemetry via [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts), supporting `GASOLINE`, `HYBRID`, and `ELECTRIC` vehicle emission profiles.
- **Transparent Fare Estimator:** Dynamically calculates itemized **Economy**, **Comfort**, and **Green EV / Hybrid** fares (base fare, per-mile distance, per-minute duration, and booking fee) from the selected route's live distance and duration, plus estimated tailpipe CO₂ savings.
- **Live Driver Dispatch & Smooth Marker Animation (`RouteMatrix` + `AdvancedMarkerElement`):** Evaluates 5 nearby Los Angeles candidate drivers via [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) (`distanceMatrix/v2:computeRouteMatrix`), dispatches the closest vehicle, draws its dashed approach path, and smoothly animates its custom `AdvancedMarkerElement` along the pickup and trip polylines with heading rotation and live ETA updates.

## Quickstart & Setup

### 1. Obtain a Google Maps Platform API Key

#### Option A — Free Maps Demo Key (Zero-Billing Prototyping)
1. Open [Google Maps Platform Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key (supports Maps JavaScript API, Places API (New), and Routes API for prototyping; subject to daily limits and not for production use).

#### Option B — Google Cloud Console (Production)
1. Create an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
3. Follow [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) to restrict browser keys by HTTP referrer and API scope, and optionally configure a separate IP-restricted `GOOGLE_MAPS_API_KEY` for server-side Route Handlers.

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=...

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000` in your browser. For local hot-reloading development, run `npm run dev`.

## Architecture Overview

- **Runtime Secret-Safe SSR ([`app/layout.tsx`](app/layout.tsx), [`app/page.tsx`](app/page.tsx)):** Uses `export const dynamic = 'force-dynamic'` and runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` bracket lookup so secrets are never baked into static build artifacts. Renders self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />`.
- **Backend-for-Frontend (BFF) Route Handlers:**
  - [`app/api/places/search/route.ts`](app/api/places/search/route.ts) -> `https://places.googleapis.com/v1/places:searchText`
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) -> `https://routes.googleapis.com/directions/v2:computeRoutes`
  - [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) -> `https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`
- **Client Interactive Map & Telemetry ([`components/RideshareWorkspace.tsx`](components/RideshareWorkspace.tsx), [`components/RideshareMap.tsx`](components/RideshareMap.tsx)):** Wraps `<gmp-map>`, `<gmp-advanced-marker>`, and `<gmp-place-autocomplete>` inside `<MapsErrorBoundary>` and `<MapsLibraryLoader>`, using the Maps JS SDK `geometry` library (`encoding.decodePath`, `spherical.interpolate`, `spherical.computeHeading`) for smooth 60fps vehicle animation. Also includes automatic Maps JS SDK fallbacks (`Place.searchByText`, `Route.computeRoutes`, `RouteMatrix.computeRouteMatrix`) if server-side REST calls are blocked by an HTTP-referrer-restricted key.

### Core Implementation Snippet

```tsx
// app/api/routes/compute/route.ts — Traffic-aware Fastest vs. Eco-Friendly Route
const payload = {
  origin: { location: { latLng: { latitude: origin.lat, longitude: origin.lng } } },
  destination: { location: { latLng: { latitude: destination.lat, longitude: destination.lng } } },
  travelMode: 'DRIVE',
  routingPreference: 'TRAFFIC_AWARE_OPTIMAL',
  polylineQuality: 'HIGH_QUALITY',
  extraComputations: ['FUEL_CONSUMPTION'],
  requestedReferenceRoutes: ['FUEL_EFFICIENT'],
  routeModifiers: { vehicleInfo: { emissionType } },
};
```

## Compliance & Licensing Notice

- **Usage & Billing:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond the free Maps Demo Key.
- **Terms of Service:** Use of this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full project output.

## Related Standalone Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/) *(current implementation)*
- [`sveltekit`](../sveltekit/)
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
