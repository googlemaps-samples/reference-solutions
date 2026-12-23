# Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router — Angular Standalone Components + TypeScript (@angular/google-maps)

A civic flood and storm hazard monitor, citizen incident reporter, and emergency shelter evacuation router centered in Miami, FL (`25.7743, -80.1937`). Built with **Angular Standalone Components + TypeScript (`@angular/google-maps`)** and modern, zero-deprecation Google Maps Platform classes: `GoogleMap`, `MapAdvancedMarker` (`AdvancedMarkerElement` + `PinElement`), `MapPolygon`, `MapPolyline`, `MapInfoWindow`, `Place.searchByText` (Places API New), `Route.computeRoutes` (Routes API), `Geocoder` (Geocoding API), `ElevationService` (Elevation API), `geometry.poly`, `Weather API` (`currentConditions:lookup`), and **deck.gl** `HeatmapLayer` via `GoogleMapsOverlay`.

## Highlights

- View a heat map of reported storm and flooding incidents alongside active flood-hazard zones.
- Click anywhere on the map to submit a geotagged incident report automatically filled with street address, elevation, and live wind and precipitation conditions.
- Search nearby hospitals and community centers to locate safe shelters.
- Calculate an evacuation route that avoids active flood-hazard zones.

## Google Maps Platform Products Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Map`, `Polygon`, `Polyline`, `InfoWindow`, `AdvancedMarkerElement`, `PinElement`, `geometry.poly`)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Place.searchByText`)
- [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes` with perimeter `via` waypoint flood-zone bypass)
- [Geocoding API](https://developers.google.com/maps/documentation/geocoding/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Geocoder` reverse geocoding)
- [Elevation API](https://developers.google.com/maps/documentation/elevation/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`ElevationService`)
- [Weather API](https://developers.google.com/maps/documentation/weather/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`weather.googleapis.com/v1/currentConditions:lookup`)
- **deck.gl** (`@deck.gl/aggregation-layers` `HeatmapLayer` + `@deck.gl/google-maps` `GoogleMapsOverlay`, with automatic 2D Canvas fallback when WebGL2 is unavailable)

## Setup & Local Execution

### Prerequisites

- **Node.js `>=22.0.0`** and npm

### 1. Configure `GOOGLE_MAPS_API_KEY`

Copy the template environment file and add your API key:

```bash
cp .env.example .env
```

**Option A — Free Zero-Billing Prototyping (Maps Demo Key):**
1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing card required) and accept the Maps Demo Project Terms.
3. Generate and copy the key into `.env` as `GOOGLE_MAPS_API_KEY=...`.

**Option B — Production Google Cloud Project:**
1. Create an API key in [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable Maps JavaScript API, Places API (New), Routes API, Geocoding API, Elevation API, and Weather API.
3. Restrict the key by HTTP referrer and designated APIs following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

> **Cost Notice:** Usage of Google Maps Platform products and services in production may incur costs against your Google Cloud billing account.

### 2. Install, Typecheck, Build & Serve

```bash
npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in your browser. `serve-dist.mjs` binds strictly to `127.0.0.1`, serves the Angular production bundle, and exposes `/env-config.js` at runtime from `.env` so no API key is ever hardcoded into compiled assets.

## Architecture Summary

- **[`src/app/services/gmp-loader.service.ts`](src/app/services/gmp-loader.service.ts)**: Reads `window.__ENV__.GOOGLE_MAPS_API_KEY` from `/env-config.js`, configures `@googlemaps/js-api-loader` v2 via `setOptions()`, and loads `core`, `maps`, `marker`, `places`, `routes`, `geocoding`, `elevation`, and `geometry` with `importLibrary()`.
- **[`src/app/services/hazard-api.service.ts`](src/app/services/hazard-api.service.ts)**: Enriches clicked coordinates in parallel via `Geocoder`, `ElevationService`, and Weather API (`currentConditions:lookup`), searches emergency shelters via `Place.searchByText`, and computes flood-zone-avoiding evacuation routes via `Route.computeRoutes` + `google.maps.geometry.poly`.
- **[`src/app/app.component.ts`](src/app/app.component.ts)**: Standalone Angular component managing reactive signals, `<google-map>` (`mapId: 'DEMO_MAP_ID'`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`), `<map-advanced-marker>` (`PinElement`), `<map-polygon>`, `<map-polyline>`, `<map-info-window>`, and the deck.gl `GoogleMapsOverlay` + `HeatmapLayer`.

### Core Implementation Snippet

```typescript
const [{ Place }, { Route }, { Geocoder }, { ElevationService }] = await Promise.all([
  importLibrary('places'),
  importLibrary('routes'),
  importLibrary('geocoding'),
  importLibrary('elevation'),
]);

const { places } = await Place.searchByText({
  textQuery: 'hospital and community center in Miami, FL',
  fields: ['id', 'displayName', 'formattedAddress', 'location', 'types', 'rating', 'businessStatus'],
  locationBias: { center: { lat: 25.7743, lng: -80.1937 }, radius: 12000 },
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});

const { routes } = await Route.computeRoutes({
  origin,
  destination: new Place({ id: shelter.id }),
  intermediates: bypassWaypoint ? [{ location: bypassWaypoint, via: true }] : undefined,
  travelMode: 'DRIVING',
  fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Compliance & Licensing Notice

- Use of Google Maps Platform APIs and generated integration code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- All real-world shelter names, addresses, coordinates, ratings, and status fields are retrieved live from Places API (New) at runtime rather than hardcoded.
- Google-sourced documentation code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full project output.

## Other Standalone Framework Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
