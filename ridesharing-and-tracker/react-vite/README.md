# Rideshare Booking, Fare Estimator & Live Driver Tracking — React 19 + Vite + TypeScript (`@googlemaps/react`) with `MapElement`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place.searchByText`, and `Route.computeRoutes`

A rideshare booking, fare estimator, and live driver-tracking app set in Los Angeles, built with **React 19 + Vite + TypeScript** and the official [`@googlemaps/react`](https://www.npmjs.com/package/@googlemaps/react) bindings for Google Maps Platform Web Components. Use it as a starting point for mobility apps that quote trip options, compare routes, and track pickups live.

## Highlights

- Enter pickup and drop-off locations to plan a trip immediately on the map (pre-seeded with Los Angeles Union Station to Santa Monica Pier).
- Compare the fastest traffic-aware route (`TRAFFIC_AWARE_OPTIMAL`) against an eco-friendly route (`FUEL_EFFICIENT` + `FUEL_CONSUMPTION`), including estimated fuel or energy savings and CO2 reduction.
- Review transparent **Economy**, **Comfort**, and **Green** fare estimates calculated live from trip distance and duration.
- Follow a simulated dispatch of the closest nearby driver (ranked via Routes API `computeRouteMatrix`) as its custom `AdvancedMarkerElement` moves smoothly along the pickup and trip route with live arrival time updates.

## Google Maps Platform APIs & Libraries Used

- **Maps JavaScript API** (`<gmp-map>` / `MapElement` with `mapId="DEMO_MAP_ID"` and `<gmp-advanced-marker>` / `AdvancedMarkerElement`) — [Maps JS API Documentation](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`<gmp-place-autocomplete>` / `PlaceAutocompleteElement` with `gmp-select`, `Place.searchByText`, and `places:searchText`) — [Places API (New) Documentation](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Routes API** (`Route.computeRoutes`, `directions/v2:computeRoutes` with `FUEL_EFFICIENT` & `FUEL_CONSUMPTION`, and `distanceMatrix/v2:computeRouteMatrix`) — [Routes API Eco-Friendly Routing Documentation](https://developers.google.com/maps/documentation/routes/eco-routes?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Maps JavaScript API Geometry Library** (`encoding.decodePath`, `spherical.computeHeading`, `spherical.computeDistanceBetween`, and `spherical.interpolate`) — [Geometry Library Documentation](https://developers.google.com/maps/documentation/javascript/geometry?utm_campaign=gmp_git_agentsamples_v1.0.0)

> **Pre-GA Note:** Eco-friendly routing (`FUEL_EFFICIENT`) and fuel consumption estimation (`FUEL_CONSUMPTION`) are Preview (pre-GA) features governed by the [Google Cloud Launch Stages](https://cloud.google.com/terms/launch-stages?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Quickstart & API Key Setup

### Option A: Free Maps Demo Key (Prototyping Only, No Billing Card Needed)

1. Open the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Click to generate and copy your Maps Demo Key (subject to daily quota limits; not for production).

### Option B: Production Google Cloud API Key

1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
3. Restrict your API key by HTTP referrer and enabled APIs following [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### Configure & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run dev
```

To build and serve the production preview locally (including the `/api/*` BFF proxy routes):

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **Root Loader (`src/App.tsx`):** Configures `@googlemaps/react` via a self-closing `<MapsSetup options={MAPS_OPTIONS} />` (with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`) and wraps the workspace in `<MapsErrorBoundary>` + `<MapsLibraryLoader libraries={LIBRARIES}>`.
- **Vite BFF Proxy (`vite.config.ts`):** Exposes `POST /api/places/search`, `POST /api/routes/compute`, and `POST /api/routes/matrix` on both `vite dev` and `vite preview` (bound strictly to `127.0.0.1`), keeping REST `X-Goog-Api-Key` headers and strict `X-Goog-FieldMask` headers on the server side while falling back cleanly to client-side `Place.searchByText` / `Route.computeRoutes` if needed.
- **Interactive Controls & Map (`src/components/TripSidebar.tsx`, `src/components/RideshareMap.tsx`):** Uses `<gmp-place-autocomplete>` with `ongmp-select`, `<gmp-map>` with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `<gmp-advanced-marker>` custom pins, and `requestAnimationFrame` spherical interpolation for smooth 60fps driver tracking.

### Core `@googlemaps/react` Setup Snippet

```tsx
const MAPS_OPTIONS = {
  key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '',
  v: 'weekly',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
  language: 'en',
  region: 'US',
};

const LIBRARIES = ['core', 'maps', 'marker', 'places', 'routes', 'geometry'];

export function App() {
  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader libraries={LIBRARIES}>
          <RideshareWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}
```

## Key Implementation Files

- [package.json](./package.json) — React 19, Vite, TypeScript, and `@googlemaps/react` dependencies.
- [vite.config.ts](./vite.config.ts) — `127.0.0.1` server configuration, security headers, and `/api/*` proxy middleware for Places & Routes APIs.
- [src/App.tsx](./src/App.tsx) — `<MapsSetup>`, `<MapsLibraryLoader>`, initial Los Angeles seeding, dual route orchestration, and 60fps driver animation loop.
- [src/services/rideshareApi.ts](./src/services/rideshareApi.ts) — Places resolution, dual `FUEL_EFFICIENT` / `FUEL_CONSUMPTION` routing, `computeRouteMatrix` dispatch ranking, fare itemization, and spherical interpolation.
- [src/components/RideshareMap.tsx](./src/components/RideshareMap.tsx) — `<gmp-map>`, `<gmp-advanced-marker>` pins, `Polyline` comparison overlays, and floating route legend.
- [src/components/TripSidebar.tsx](./src/components/TripSidebar.tsx) — Places Autocomplete inputs, Fastest vs. Eco comparison cards, fare tier cards, and live ETA telemetry.
- [src/components/PlaceAutocompleteInput.tsx](./src/components/PlaceAutocompleteInput.tsx) — `<gmp-place-autocomplete>` wrapper using `ongmp-select` and `place.fetchFields()`.
- [src/components/MapsErrorBoundary.tsx](./src/components/MapsErrorBoundary.tsx) — React `ErrorBoundary` for Google Maps library load failures and retries.

## Other Standalone Implementations

Explore this same solution implemented across all supported web frameworks:

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & Licensing Notice

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond prototyping with a Maps Demo Key.
- **Terms of Service:** Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable [Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
