# Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics — Angular Standalone Components + TypeScript (@angular/google-maps) with AdvancedMarkerElement, PlaceAutocompleteElement, Place & ElevationService

A spatial analytics workbench for exploring infrastructure districts and sensor data in New York City, with standalone implementations in 8 web frameworks. Use it as a starting point for mapping tools where analysts filter dense point datasets and compare regional metrics.

## Highlights

- Switch between `roadmap`, `satellite`, `hybrid`, and `terrain` basemaps.
- Inspect GeoJSON district boundary overlays styled by capacity metrics, and select a district to zoom in smoothly (`fitBounds`) and view its summary analytics.
- Visualize 2,400 infrastructure sensor points as toggleable `ScatterplotLayer` or `HexagonLayer` WebGL overlays via deck.gl `GoogleMapsOverlay` (with graceful headless WebGL2 checks).
- Draw a custom study zone on the map using **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`) to filter sensors inside that area, recalculate summary metrics, and inspect terrain elevation via the **Elevation API** (`ElevationService`).
- Jump to NYC locations via `PlaceAutocompleteElement` (`gmp-select`) and inspect live civic transit reference anchors fetched at runtime via **Places API (New)** (`Place.searchByText`) and rendered with `AdvancedMarkerElement` (`<map-advanced-marker>`).

## Prerequisites

- **Node.js** `>= 22.0.0` and `npm`
- A **Google Maps Platform API key** enabled for:
  - [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Elevation API](https://developers.google.com/maps/documentation/elevation/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

### Option A: Zero-Billing Prototyping with Maps Demo Key

1. Open the [Maps Demo Key generator](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms (no billing card required).
3. Copy the generated key into a local `.env` file (see Setup below).
4. Note: The Maps Demo Key has daily quota limits and is intended strictly for prototyping, not production workloads.

### Option B: Production Key Setup

1. Create an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Elevation API**.
3. Restrict the key by **HTTP referrer** and **API target** following [Google Maps API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Setup & Verification

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in your browser.

For local hot-reload development, ensure `/env-config.js` is available or run the production build via `serve-dist.mjs` which dynamically injects `GOOGLE_MAPS_API_KEY` from `.env` at runtime without hardcoding credentials in `src/`.

## Architecture Summary

- **Runtime Bootstrap ([`src/app/services/google-maps-loader.service.ts`](src/app/services/google-maps-loader.service.ts)):** Reads `window.__ENV__.GOOGLE_MAPS_API_KEY` served by [`serve-dist.mjs`](serve-dist.mjs) and initializes `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) for `core`, `maps`, `marker`, `places`, and `elevation` before mounting `<google-map>`.
- **Map & Layers ([`src/app/app.component.ts`](src/app/app.component.ts)):** Mounts Angular's `<google-map>` with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`, attaches a dedicated `google.maps.Data` layer for NYC infrastructure district polygons, mounts deck.gl `GoogleMapsOverlay` (`ScatterplotLayer` / `HexagonLayer`) after verifying WebGL2 availability, and initializes `TerraDraw` (`TerraDrawGoogleMapsAdapter` with `isolatedData: true`) for interactive polygon study-zone filtering.
- **Places & Elevation Services ([`src/app/services/gis-api.service.ts`](src/app/services/gis-api.service.ts)):** Queries live NYC civic transit hubs with `Place.searchByText` (rendered via `<map-advanced-marker>`) and samples terrain elevation profiles via `ElevationService.getElevationForLocations`.

### Core Implementation Snippet

```typescript
// Dynamic Maps JS v2 initialization + deck.gl GoogleMapsOverlay + Terra Draw
setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });
await Promise.all([
  importLibrary('core'),
  importLibrary('maps'),
  importLibrary('marker'),
  importLibrary('places'),
  importLibrary('elevation'),
]);

const mapOptions: google.maps.MapOptions = {
  mapId: 'DEMO_MAP_ID',
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
};

const draw = new TerraDraw({
  adapter: new TerraDrawGoogleMapsAdapter({
    map,
    lib: google.maps,
    coordinatePrecision: 9,
    isolatedData: true,
  }),
  modes: [new TerraDrawPolygonMode({ editable: true }), new TerraDrawSelectMode(...)],
});
draw.start();
```

## Key Implementation Files

- [`src/app/app.component.ts`](src/app/app.component.ts) — Root GIS workbench orchestrating `<google-map>`, GeoJSON districts, deck.gl `GoogleMapsOverlay`, Terra Draw, and `<map-advanced-marker>`
- [`src/app/components/workbench-header.component.ts`](src/app/components/workbench-header.component.ts) — Top bar with basemap switcher, layer toggles, and autocomplete jumper
- [`src/app/components/place-autocomplete-jumper.component.ts`](src/app/components/place-autocomplete-jumper.component.ts) — `PlaceAutocompleteElement` (`gmp-select`) location jumper
- [`src/app/components/analytics-sidebar.component.ts`](src/app/components/analytics-sidebar.component.ts) — Zone KPIs, Elevation API inspector, District selector, and Live Places panel
- [`src/app/services/google-maps-loader.service.ts`](src/app/services/google-maps-loader.service.ts) — `@googlemaps/js-api-loader` v2 bootstrap service
- [`src/app/services/gis-api.service.ts`](src/app/services/gis-api.service.ts) — `Place.searchByText` & `ElevationService` client integration
- [`src/app/data/nyc-spatial-data.ts`](src/app/data/nyc-spatial-data.ts) — NYC district GeoJSON polygons, 2,400 sensor points, point-in-polygon & area math
- [`src/app/utils/webgl-check.ts`](src/app/utils/webgl-check.ts) — Safe WebGL2 capability probe for headless environments
- [`serve-dist.mjs`](serve-dist.mjs) — Loopback-only (`127.0.0.1`) static server with runtime `/env-config.js` injection

## Other Standalone Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/) *(current implementation)*
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing

- **Terms of Service:** Usage of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Usage in production incurs billing charges on your Google Cloud account.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full application output; review and test thoroughly for security and Terms of Service compliance before production deployment.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
