# Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components)

A hyperlocal weather, air quality, pollen, and rooftop solar dashboard set in Phoenix, built with **SvelteKit 3**, **Svelte 5**, **TypeScript**, and **Google Maps Platform** (`Map`, `AdvancedMarkerElement`, `PinElement`, `PlaceAutocompleteElement`, `Geocoder`, `ImageMapType`, and `Rectangle` via `@googlemaps/js-api-loader` v2).

A hyperlocal weather, air quality, pollen, and rooftop solar dashboard set in Phoenix, with standalone implementations in 8 web frameworks. Use it as a starting point for environmental monitoring or property sustainability apps.

## Highlights

- Search for any address or city, or click a building on the map, to inspect local conditions.
- Check current weather conditions and multi-day forecasts.
- Review the local Air Quality Index, dominant pollutant, health guidance, an optional air quality map overlay, and tree, grass, and weed pollen levels.
- Inspect rooftop solar panel capacity and annual sunshine hours for the selected building, with a clear status message when coverage is unavailable.

## Google Maps Platform Products Used

- **Maps JavaScript API** (`Map` with `mapId="DEMO_MAP_ID"`, `AdvancedMarkerElement`, `PinElement`, `ImageMapType`, `Rectangle`, `Geocoder`) — [Maps JS API Documentation](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`PlaceAutocompleteElement` with `gmp-select`, `places:searchText`) — [Places API Documentation](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Weather API** (`currentConditions:lookup`, `forecast/days:lookup`) — [Weather API Documentation](https://developers.google.com/maps/documentation/weather/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Air Quality API** (`currentConditions:lookup`, `mapTypes/US_AQI/heatmapTiles`) — [Air Quality API Documentation](https://developers.google.com/maps/documentation/air-quality/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Pollen API** (`forecast:lookup`) — [Pollen API Documentation](https://developers.google.com/maps/documentation/pollen/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Solar API** (`buildingInsights:findClosest`) — [Solar API Documentation](https://developers.google.com/maps/documentation/solar/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Prerequisites & Setup

- **Node.js** `>=22.0.0` and **npm**
- A Google Maps Platform API key stored in `.env` as `PUBLIC_GOOGLE_MAPS_API_KEY` (see [`.env.example`](.env.example)).

### Option 1: Free Maps Demo Key (Prototyping)

If you do not yet have a Google Cloud billing account configured, you can prototype at zero cost using a **Maps Demo Key** (daily quota reset; not for production):

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no billing card required).
3. Accept the Maps Demo Project Terms when prompted.
4. Click to generate and reveal your Demo Key.
5. Copy `.env.example` to `.env` and set `PUBLIC_GOOGLE_MAPS_API_KEY`.

### Option 2: Production Google Cloud API Key

1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Geocoding API**, **Weather API**, **Air Quality API**, **Pollen API**, and **Solar API**.
3. Restrict your API key by HTTP referrer (for browser Maps JS usage) and API targets per [API Key Security Best Practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Run Locally

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local hot-reload development:

```bash
npm run dev
```

## Architecture Summary

- **Frontend (`src/routes/+page.svelte`, `src/lib/components/`)**: Browser-only Maps JS API initialization is guarded inside Svelte's `onMount` in [`src/lib/components/MapCanvas.svelte`](src/lib/components/MapCanvas.svelte) using `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`. It mounts `PlaceAutocompleteElement` (listening to `gmp-select`), an `AdvancedMarkerElement` with `PinElement`, a `Geocoder` for map-click reverse geocoding, an `ImageMapType` overlay for `US_AQI` tiles, and a `Rectangle` for Solar building bounds.
- **Backend-for-Frontend (`src/routes/api/`)**: Server-side SvelteKit endpoints proxy Places Text Search, Weather, Air Quality (current + heatmap PNG tiles), Pollen, and Solar APIs using `X-Goog-Api-Key` and `X-Goog-FieldMask` headers, keeping upstream requests off browser CORS paths. Security headers (`X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN`) are applied in [`src/hooks.server.ts`](src/hooks.server.ts).

```ts
setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [mapsLib, markerLib, placesLib, geocodingLib] = await Promise.all([
  importLibrary('maps'),
  importLibrary('marker'),
  importLibrary('places'),
  importLibrary('geocoding')
]);

const map = new mapsLib.Map(mapElement, {
  center: { lat: 33.4484, lng: -112.074 },
  zoom: 16,
  mapId: 'DEMO_MAP_ID',
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Key Files

- [`vite.config.ts`](vite.config.ts) — SvelteKit 3 + Vite 8 configuration with `@sveltejs/adapter-auto`
- [`src/hooks.server.ts`](src/hooks.server.ts) — Security response headers (`X-Content-Type-Options`, `X-Frame-Options`)
- [`src/lib/server/gmp.ts`](src/lib/server/gmp.ts) — Shared server proxy helper with coordinate validation and `X-Goog-Api-Key` / `X-Goog-FieldMask` handling
- [`src/routes/api/`](src/routes/api/) — BFF endpoints for Places, Weather, Air Quality, Pollen, and Solar
- [`src/lib/components/MapCanvas.svelte`](src/lib/components/MapCanvas.svelte) — Maps JS API v2 map, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `ImageMapType`, and Solar bounds
- [`src/lib/components/EnvironmentalSidebar.svelte`](src/lib/components/EnvironmentalSidebar.svelte) — Weather, 5-day forecast, AQI, Pollen, and Solar cards
- [`src/lib/components/HeaderBar.svelte`](src/lib/components/HeaderBar.svelte) — Search bar host, Phoenix reset, units toggle, AQI tile toggle, and map type toggle
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Root dashboard state & API orchestration

## Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & License Notice

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud billing account. Review the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Air Quality API, Pollen API, Solar API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
