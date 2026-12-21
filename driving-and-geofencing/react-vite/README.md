# Field Workforce Geofenced Attendance & Site Audit Router — React 19 + Vite + TypeScript (`@googlemaps/react`) with `MapElement`, `AdvancedMarkerElement`, `Place`, `PlaceAutocompleteElement`, `Route`, and `Geocoder`

A field workforce attendance check-in and multi-site store audit planner set in Austin, TX. Built with **React 19**, **Vite**, **TypeScript**, **`@googlemaps/react`**, and **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`), demonstrating zero-deprecation Google Maps Platform web components and JavaScript SDK libraries.

## Highlights

- View existing Austin client site geofence zones and draw or edit new custom polygon boundary areas on the map using **Terra Draw**.
- Test simulated worker GPS locations inside or outside a geofence (evaluated via `google.maps.geometry.poly.containsLocation`) to see live entry/exit status and unlock or lock the **Verified Clock-In** badge.
- View the worker's current street address resolved dynamically from coordinates via **Geocoding (`Geocoder.geocode`)**.
- Discover live Austin audit sites via **Places API (New) (`Place.searchByText`)**, add custom stops via **`<gmp-place-autocomplete>` (`gmp-select`)**, and generate an optimized multi-stop driving route via **Routes API (`Route.computeRoutes` with `optimizeWaypointOrder: true`)** with numbered `<gmp-advanced-marker>` stops.

## Google Maps Platform APIs & Libraries Used

- **Maps JavaScript API (`maps`, `marker`, `geometry`)**: `<gmp-map mapId="DEMO_MAP_ID">` with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `<gmp-advanced-marker>`, `google.maps.Polygon`, `google.maps.InfoWindow`, and `google.maps.geometry.poly.containsLocation`.
- **Places API (New) (`places`)**: `Place.searchByText` for discovering Austin audit sites and `<gmp-place-autocomplete>` (`ongmp-select` + `placePrediction.toPlace()` + `place.fetchFields()`) for quick-adding stops.
- **Routes API v2 (`routes`)**: `Route.computeRoutes` with `optimizeWaypointOrder: true`, `routingPreference: 'TRAFFIC_AWARE'`, `optimizedIntermediateWaypointIndices`, and `route.createPolylines()`.
- **Geocoding API (`geocoding`)**: `Geocoder.geocode({ location })` for live reverse geocoding of worker coordinates.

## Quickstart & Setup

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping (no credit card or Cloud billing account required), generate a **Maps Demo Key**:

1. Open [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key (supports Maps JavaScript API, Places API, Routes API, and Geocoding API; subject to daily usage limits and not for production).

For production deployments, create a key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and restrict the key by HTTP referrer and API scope per [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

Or run the development server:

```bash
npm run dev
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx)**: Renders self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, the 56px operational header bar, and wraps the map workspace in `<MapsErrorBoundary>` + `<MapsLibraryLoader>`.
- **[`src/components/MapWorkspace.tsx`](src/components/MapWorkspace.tsx)**: Loads `'maps'`, `'marker'`, `'places'`, `'routes'`, `'geocoding'`, and `'geometry'` via `useMapsLibrary`, renders `<gmp-map>` and `<gmp-advanced-marker>` elements, attaches **Terra Draw** (`TerraDrawGoogleMapsAdapter`) to `innerMap`, evaluates polygon containment (`containsLocation`), reverse-geocodes worker coordinates, queries `Place.searchByText`, and renders `Route.computeRoutes` polylines.
- **[`src/components/OperationsSidebar.tsx`](src/components/OperationsSidebar.tsx)**: Provides the 3 operational control cards (Worker GPS & Geofenced Attendance, Geofence Zones & Terra Draw Controls, and Multi-Stop Audit Router with `<gmp-place-autocomplete>`).
- **[`src/components/MapsErrorBoundary.tsx`](src/components/MapsErrorBoundary.tsx)**: React Error Boundary handling Maps SDK initialization or network failures with retry recovery.
- **[`src/data/austinGeofences.ts`](src/data/austinGeofences.ts)**: Pre-seeded Austin client site geofence polygons and simulated worker GPS presets.

### Core Implementation Snippet

```tsx
const { routes } = await routesLib.Route.computeRoutes({
  origin: workerPosition,
  destination: workerPosition,
  intermediates: sitesToRoute.map((site) => ({ location: site.location })),
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  optimizeWaypointOrder: true,
  fields: [
    'path',
    'optimizedIntermediateWaypointIndices',
    'distanceMeters',
    'durationMillis',
    'legs',
  ],
});
```

## Framework Matrix

Explore standalone implementations of this solution across all web frameworks:

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing Notice

- **Cost Notice**: Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond the free Maps Demo Key.
- **Terms of Service**: Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and the [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope**: Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
