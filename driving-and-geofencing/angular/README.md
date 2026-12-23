# Field Workforce Geofenced Attendance & Site Audit Router — Angular Standalone Components + TypeScript (`@angular/google-maps`) with `AdvancedMarkerElement`, `Place`, `Route`, and `Geocoder`

A field workforce attendance check-in and multi-site store audit planner set in Austin, TX, built with **Angular 22 Standalone Components**, **`@angular/google-maps`**, **`@googlemaps/js-api-loader` v2**, and **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`). Use it as a starting point for operations apps that verify on-site arrivals and plan efficient daily visits.

## Key Features

- View existing client site geofence zones and draw or edit new custom boundary areas on the map using **Terra Draw**.
- Test simulated worker locations inside or outside a geofence (`google.maps.geometry.poly.containsLocation`) to see live entry and exit status and unlock or lock verified clock-in.
- View the worker's current street address resolved from their coordinates via **`Geocoder`** reverse geocoding.
- Discover live Austin retail audit sites via **`Place.searchByText`** and generate an optimized multi-stop driving route connecting assigned audit sites with numbered **`AdvancedMarkerElement`** stops via **`Route.computeRoutes`** (`optimizeWaypointOrder: true`).

## Google Maps Platform APIs & Libraries Used

- **Maps JavaScript API** (`maps`, `marker`, `places`, `routes`, `geocoding`, `geometry`, `core` libraries) — [Documentation](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`Place.searchByText`) — [Documentation](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Routes API** (`Route.computeRoutes` with `optimizeWaypointOrder: true`) — [Documentation](https://developers.google.com/maps/documentation/javascript/routes/optimize-stops?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Geocoding API** (`Geocoder` reverse geocoding) — [Documentation](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`) — [Documentation](https://developers.google.com/maps/documentation/javascript/examples/map-drawing-terradraw?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Prerequisites & Setup

- **Node.js `>=22.0.0`** and **npm**
- A Google Maps Platform API key (either a free **Maps Demo Key** for prototyping or a restricted Google Cloud API key)

### 1. Get a Maps Demo Key (Zero-Billing Prototyping)

1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no billing card or Cloud project setup required).
3. Accept the Maps Demo Project Terms when prompted.
4. Click to generate/reveal your Demo Key and copy it.

> **Note:** The Maps Demo Key has a daily reset quota and is **not** intended for production workloads. For production deployments, create a key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and restrict your key by HTTP referrer and API scope following the [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Install Dependencies

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
```

### 3. Typecheck, Build, and Serve

```bash
# Typecheck TypeScript and syntax-check the static production server
npx tsc --noEmit && node --check serve-dist.mjs

# Build the Angular production bundle
npm run build

# Serve the built app on 127.0.0.1 with runtime /env-config.js injection
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in your browser.

## Architecture Summary

- [`src/app/services/google-maps-loader.service.ts`](src/app/services/google-maps-loader.service.ts): Reads `window.__ENV__.GOOGLE_MAPS_API_KEY` (injected at runtime by [`serve-dist.mjs`](serve-dist.mjs)) and initializes `@googlemaps/js-api-loader` v2 via `setOptions()` and `importLibrary()` before `<google-map>` mounts.
- [`src/app/services/workforce-maps.service.ts`](src/app/services/workforce-maps.service.ts): Encapsulates `google.maps.geometry.poly.containsLocation`, `Geocoder` reverse geocoding, `Place.searchByText`, and `Route.computeRoutes` waypoint optimization (`optimizeWaypointOrder: true`).
- [`src/app/app.ts`](src/app/app.ts): Angular 22 standalone root component managing reactive signals, `@angular/google-maps` components (`GoogleMap`, `MapAdvancedMarker`, `MapPolygon`, `MapPolyline`, `MapInfoWindow`), and Terra Draw polygon lifecycle (`Draw Polygon`, `Select / Edit`, `Pan`, `Clear Drawn`).
- [`serve-dist.mjs`](serve-dist.mjs): Loopback-only (`127.0.0.1`) Node static server that serves the compiled Angular bundle and dynamically exposes `/env-config.js` from `.env` / `process.env.GOOGLE_MAPS_API_KEY`.

### Core Route Optimization Snippet

```typescript
const { Route } = await importLibrary('routes');
const { routes } = await Route.computeRoutes({
  origin: workerPosition,
  destination: workerPosition,
  intermediates: stops.map((stop) => ({
    location: stop.location,
    vehicleStopover: true,
  })),
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  optimizeWaypointOrder: true,
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
  fields: [
    'path',
    'distanceMeters',
    'durationMillis',
    'optimizedIntermediateWaypointIndices',
    'legs',
    'localizedValues',
    'viewport',
  ],
});
```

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

## Terms of Service & Licensing Notice

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond prototyping with a Maps Demo Key.
- Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms (such as [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)) and Prohibited Territories restrictions.
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
