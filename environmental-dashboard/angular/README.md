# Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard — Angular Standalone Components + TypeScript (`@angular/google-maps`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `Geocoder`, `ImageMapType`)

A hyperlocal weather, air quality, pollen, and rooftop solar dashboard set in Phoenix, with standalone implementations in 9 web frameworks. Use it as a starting point for environmental monitoring or property sustainability apps.

## Highlights

- Search for any address or city using `PlaceAutocompleteElement` (`gmp-select`), or click a building on the map (reverse-geocoded via `Geocoder`), to inspect local conditions.
- Check current weather conditions and 5-day forecasts via the Google Maps Platform Weather API with Imperial/Metric unit switching.
- Review the local Air Quality Index, dominant pollutant, pollutant concentrations, health guidance, an optional US AQI `ImageMapType` raster tile overlay, and tree, grass, and weed pollen levels via the Air Quality and Pollen APIs.
- Inspect rooftop solar panel capacity, array kW, roof area, CO₂ offset, and annual sunshine hours for the selected building via the Solar API, with a clear status fallback when coverage is unavailable.

## Architecture Summary

- **Frontend (`src/app/`)**: Angular 22 Standalone Components using `@angular/google-maps` (`GoogleMap`, `MapAdvancedMarker`, `MapRectangle`) dynamically initialized via `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Runtime Config & BFF Proxy (`serve-dist.mjs`)**: Bound strictly to `127.0.0.1`, serving the production Angular bundle, injecting `GOOGLE_MAPS_API_KEY` from `.env` via `/env-config.js`, and proxying `/api/weather/*`, `/api/air-quality/*`, `/api/pollen/*`, `/api/solar/*`, and `/api/places/*` with `X-Goog-Api-Key`, `X-Goog-FieldMask`, and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).

### Core Implementation Snippet

```typescript
setOptions({
  key: apiKey,
  v: 'weekly',
  language: 'en',
  region: 'US',
});

const [coreLib, mapsLib, markerLib, placesLib, geocodingLib] = await Promise.all([
  importLibrary('core'),
  importLibrary('maps'),
  importLibrary('marker'),
  importLibrary('places'),
  importLibrary('geocoding'),
]);
```

## Quickstart

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping (no billing setup required for supported APIs):

1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key.

For production deployments, create a key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Geocoding API**, **Weather API**, **Air Quality API**, **Pollen API**, and **Solar API**, and apply [API key restrictions](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure `.env`

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=<your_key>
```

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in your browser.

## Key Files

- [package.json](package.json) — Angular 22, `@angular/google-maps`, `@googlemaps/js-api-loader`, TypeScript 6 dependencies and scripts
- [serve-dist.mjs](serve-dist.mjs) — Local HTTP server (`127.0.0.1`), `/env-config.js`, and `/api/*` BFF proxies
- [src/app/services/google-maps-loader.service.ts](src/app/services/google-maps-loader.service.ts) — Dynamic `setOptions` / `importLibrary` loader, `Place.searchByText`, `Geocoder`, `PinElement`, and `ImageMapType`
- [src/app/services/environmental-api.service.ts](src/app/services/environmental-api.service.ts) — Typed BFF client for Weather, Air Quality, Pollen, Solar, and Places
- [src/app/app.component.ts](src/app/app.component.ts) — Standalone dashboard state, map click inspection, and telemetry cards

## Compliance & Licensing

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond prototyping quotas.
- **Terms of Service:** Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and applicable regional terms ([EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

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

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Air Quality API, Pollen API, Solar API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
