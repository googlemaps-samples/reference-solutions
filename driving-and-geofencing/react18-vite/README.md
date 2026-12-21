# Field Workforce Geofenced Attendance & Site Audit Router — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`)

A standalone Austin field workforce attendance check-in and multi-site store audit planner built with **React 18**, **Vite**, **TypeScript**, **`@vis.gl/react-google-maps`**, and **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`), powered by modern Google Maps Platform APIs (`AdvancedMarkerElement` / `<AdvancedMarker>`, `PinElement` / `<Pin>`, `Place.searchByText`, `Route.computeRoutes`, `Geocoder`, and `geometry.poly.containsLocation`).

A field workforce attendance check-in and multi-site store audit planner set in Austin, with standalone implementations across 8+ web frameworks. Use it as a starting point for operations apps that verify on-site arrivals and plan efficient daily visits.

## Highlights

- **Interactive Geofence Zones & Terra Draw:** View 3 pre-seeded Austin client site geofence polygons and draw or edit custom boundary polygons directly on the map using Terra Draw (`terra-draw` + `terra-draw-google-maps-adapter`).
- **Live Attendance Verification:** Test simulated worker GPS positions inside or outside active geofences (`google.maps.geometry.poly.containsLocation`) to dynamically unlock or lock the **Verified Clock-In** badge and action button.
- **Reverse-Geocoded Street Address:** Automatically resolve the simulated worker's latitude/longitude coordinates into a human-readable Austin street address via `google.maps.Geocoder`.
- **Optimized Multi-Stop Driving Route:** Discover live Austin retail audit sites via `Place.searchByText` (Places API New) and compute an optimized multi-stop driving route with numbered `<AdvancedMarker>` pins via `Route.computeRoutes` (`optimizeWaypointOrder: true`).

## Google Maps Platform Products & Classes Used

- **[Maps JavaScript API](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)** (`maps`, `marker`, `places`, `routes`, `geocoding`, `geometry` libraries)
  - `<APIProvider>`, `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />`, `<AdvancedMarker>`, `<Pin>`, `<InfoWindow>`
  - `google.maps.Polygon`, `google.maps.Polyline`, `google.maps.geometry.poly.containsLocation`
- **[Places API (New) — Text Search](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0)** (`Place.searchByText`)
- **[Routes API — Compute Routes & Waypoint Optimization](https://developers.google.com/maps/documentation/javascript/routes/optimize-stops?utm_campaign=gmp_git_agentsamples_v1.0.0)** (`Route.computeRoutes` with `optimizeWaypointOrder: true` and `optimizedIntermediateWaypointIndices`)
- **[Geocoding API — Reverse Geocoding](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)** (`Geocoder.geocode`)

## Quickstart & API Key Setup

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping (no credit card or Google Cloud billing setup required):

1. Open the **[Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0)** page and sign in with a Google account.
2. Accept the Maps Demo Project Terms and generate your demo key (supports Maps JavaScript API, Places API, Routes API, and Geocoding API; subject to daily prototyping quotas).

For production deployments, create a key in the **[Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0)**, enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and apply **[API key restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)** (HTTP referrers + designated APIs). Review **[API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0)** before shipping.

> **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond free demo/trial tiers.

### 2. Configure `.env.local` and Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-api-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npm run dev
```

To preview the production build locally:

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Configures `<APIProvider>` with `VITE_GOOGLE_MAPS_API_KEY` and coordinates shared state across the header, sidebar, and map canvas.
- **[`src/components/HeaderBar.tsx`](src/components/HeaderBar.tsx):** 56px top bar displaying the Austin district badge, active geofence count, clock-in eligibility pill, and route ETA/distance summary.
- **[`src/components/OperationsSidebar.tsx`](src/components/OperationsSidebar.tsx):** 380px scrollable sidebar containing Worker GPS & Geofenced Attendance, Geofence Zones & Terra Draw controls, and Multi-Stop Audit Router cards.
- **[`src/components/AuditMapCanvas.tsx`](src/components/AuditMapCanvas.tsx):** Full-height interactive map canvas with `mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, floating Terra Draw toolbar, pre-seeded polygons, worker `<AdvancedMarker>`, numbered audit stop `<AdvancedMarker>` + `<Pin>` components, and optimized route `google.maps.Polyline`.
- **[`src/hooks/useGeofenceAndGeocoding.ts`](src/hooks/useGeofenceAndGeocoding.ts):** Evaluates `geometry.poly.containsLocation` across pre-seeded and drawn zones and performs promise-based `Geocoder.geocode` reverse geocoding.
- **[`src/hooks/useAuditRouter.ts`](src/hooks/useAuditRouter.ts):** Discovers Austin retail sites with `Place.searchByText` and computes waypoint-optimized driving itineraries with `Route.computeRoutes`.

### Core Implementation Snippet

```tsx
const { routes } = await routesLib.Route.computeRoutes({
  origin,
  destination: origin,
  intermediates: sites.map((site) => ({ location: site.location })),
  travelMode: 'DRIVING',
  optimizeWaypointOrder: true,
  routingPreference: 'TRAFFIC_AWARE',
  fields: [
    'path',
    'distanceMeters',
    'durationMillis',
    'legs',
    'optimizedIntermediateWaypointIndices',
  ],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/) *(current implementation)*
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & Licensing Notice

Use of Google Maps Platform APIs and generated code is subject to the **[Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0)**, including applicable regional terms and **[Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)** restrictions. Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`); this license covers only Google-sourced snippets, not the full project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
