# Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components) (`Map`, `AdvancedMarkerElement`, `PinElement`, `PlaceAutocompleteElement`, `Place`, `Route`)

A civic flood and storm hazard monitor, incident reporter, and emergency shelter router set in Miami, FL (`25.7743, -80.1937`). Built as a standalone SvelteKit 3 + Svelte 5 + TypeScript application using zero-deprecation Google Maps Platform SDKs, `deck.gl` `HeatmapLayer` via `GoogleMapsOverlay` (with automatic WebGL2 headless fallback), and live Weather API telemetry.

## Key Capabilities

- View a high-density `deck.gl` `HeatmapLayer` of reported storm and flooding incidents alongside active flood-hazard zone polygons (`google.maps.Polygon`).
- Click anywhere on the map—or search a street address via native `PlaceAutocompleteElement` (`gmp-select`)—to populate a geotagged civic incident report enriched in parallel with reverse-geocoded address (`Geocoder`), terrain elevation (`ElevationService`), and live wind/precipitation conditions (Weather API `currentConditions:lookup`).
- Log new civic hazard reports directly into the live `HeatmapLayer` and drop persistent `AdvancedMarkerElement` pins.
- Search nearby hospitals and community centers via Places API (New) (`Place.searchByText`) to locate safe emergency shelters.
- Calculate an evacuation route via `Route.computeRoutes` that verifies flood-zone containment (`geometry.poly.containsLocation`) and injects safe perimeter `via` waypoints to bypass active flood-hazard polygons.

## Google Maps Platform Products & Classes Used

- **Maps JavaScript API** (`Map`, `Polygon`, `Polyline`, `InfoWindow`, `Circle`, `geometry.poly`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`): [Maps JavaScript API Docs](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Advanced Markers & Web Components** (`AdvancedMarkerElement`, `PinElement`, `PlaceAutocompleteElement` with `gmp-select`): [Advanced Markers Docs](https://developers.google.com/maps/documentation/javascript/advanced-markers/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`Place.searchByText` with explicit `fields` mask): [Places API (New) JS Docs](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Routes API** (`Route.computeRoutes`, `createPolylines`, `via` intermediate bypass waypoints): [Routes Library JS Docs](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Geocoding API** (`Geocoder.geocode` reverse geocoding): [Geocoding Service JS Docs](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Elevation API** (`ElevationService.getElevationForLocations`): [Elevation Service JS Docs](https://developers.google.com/maps/documentation/javascript/elevation?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Weather API** (`weather.googleapis.com/v1/currentConditions:lookup`): [Weather API Docs](https://developers.google.com/maps/documentation/weather/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **deck.gl Integration** (`GoogleMapsOverlay` from `@deck.gl/google-maps`, `HeatmapLayer` from `@deck.gl/aggregation-layers`): [deck.gl HeatmapLayer Sample](https://developers.google.com/maps/documentation/javascript/examples/deckgl-heatmap?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Prerequisites & API Key Setup

1. **Node.js `>= 22.0.0`** and **npm**.
2. **Prototyping with a Free Maps Demo Key (No Billing Required):**
   1. Open the [Maps Demo Key Quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
   2. Sign in with a personal Google account and accept the Maps Demo Project Terms.
   3. Generate and copy your demo key (subject to daily quota resets and prototyping limits).
3. **Production Setup:**
   Create a restricted API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable Maps JavaScript API, Places API (New), Routes API, Geocoding API, Elevation API, and Weather API, and apply HTTP referrer + API restrictions per the [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) guide.

## Local Installation & Running

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For active development with HMR:

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

## Architecture Summary

- **SSR-Safe Lifecycle:** All Google Maps Platform SDK loading (`@googlemaps/js-api-loader` v2 `setOptions()` + `importLibrary()`) and DOM mounting occur inside Svelte 5 `onMount` in [src/routes/+page.svelte](src/routes/+page.svelte).
- **Dynamic Public Key Loading:** The API key is declared in [src/env.ts](src/env.ts) (`static: false`) and read at runtime via `$app/env/public` (`PUBLIC_GOOGLE_MAPS_API_KEY`), keeping `.env` secrets out of source files and build artifacts.
- **Core Client Services:** [src/lib/mapsClient.ts](src/lib/mapsClient.ts) encapsulates parallel library loading, reverse geocoding, terrain elevation lookup, Weather API calls, `Place.searchByText` shelter discovery, and flood-zone-bypass `Route.computeRoutes` calculation.
- **Geospatial Flood Avoidance:** [src/lib/geoUtils.ts](src/lib/geoUtils.ts) samples route paths against active `google.maps.Polygon` hazard zones using `geometry.poly.containsLocation` and computes safe perimeter `via` detour candidates when needed.

### Core Implementation Snippet

```typescript
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [core, maps, marker, places, routes, geocoding, elevation, geometry] = await Promise.all([
	importLibrary('core'),
	importLibrary('maps'),
	importLibrary('marker'),
	importLibrary('places'),
	importLibrary('routes'),
	importLibrary('geocoding'),
	importLibrary('elevation'),
	importLibrary('geometry')
]);

const map = new maps.Map(mapContainerEl, {
	center: { lat: 25.7743, lng: -80.1937 },
	zoom: 13,
	mapId: 'DEMO_MAP_ID',
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Key Implementation Files

- [package.json](package.json) — SvelteKit 3, Svelte 5, Vite 8, TypeScript, `@googlemaps/js-api-loader` v2, and `deck.gl` dependencies
- [vite.config.ts](vite.config.ts) — SvelteKit 3 Vite plugin and `@sveltejs/adapter-auto` configuration
- [src/routes/+page.svelte](src/routes/+page.svelte) — Viewport-locked split dashboard, `deck.gl` `HeatmapLayer` + WebGL2 fallback, `PlaceAutocompleteElement`, `AdvancedMarkerElement`, and interactive shelter/route UI
- [src/lib/mapsClient.ts](src/lib/mapsClient.ts) — Modern Google Maps Platform API wrappers (`Place.searchByText`, `Route.computeRoutes`, `Geocoder`, `ElevationService`, Weather API)
- [src/lib/geoUtils.ts](src/lib/geoUtils.ts) — `geometry.poly` flood-zone intersection detection and safe perimeter bypass candidate solver
- [src/lib/miamiData.ts](src/lib/miamiData.ts) — Miami flood-hazard polygon definitions and seed storm/flooding incident dataset
- [src/app.css](src/app.css) — Viewport-locked split-screen layout styles and responsive mobile stack

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service:** Use of this application and Google Maps Platform services is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Usage of Google Maps Platform APIs in production may incur billing charges against your Google Cloud account.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing the application for security and Terms of Service compliance before production deployment.
- **Civic Safety Disclaimer:** This application is a planning and situational-awareness reference sample. During an active storm or flood emergency, always follow official local emergency management orders (this sample is not intended for high-risk autonomous emergency dispatch per the [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0)).

## Other Framework Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
