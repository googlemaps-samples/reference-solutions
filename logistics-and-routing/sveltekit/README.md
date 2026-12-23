# Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard — SvelteKit + TypeScript (`@googlemaps/js-api-loader` + Native Web Components: `Map`, `AdvancedMarkerElement`, `PinElement`, `PlaceAutocompleteElement`, `Place`, `Route`, `RouteMatrix`)

A fleet telematics and multi-stop dispatch dashboard set in Dallas, with standalone implementations in 8 web frameworks. Use it as a starting point for logistics tools that track vehicle status, clean up GPS traces, and plan hub-to-stop routes.

## Highlights

- **Streamlined Fleet Telematics Map:** Monitor active fleet vehicles on a distraction-free vector map (`mapId` with `clickableIcons: false` and optional `TrafficLayer`) with status-coded `AdvancedMarkerElement` pins (`En Route`, `Delayed`, `Idle`), status filter pills, and a telemetry sidebar showing speed, next stop, and live ETA.
- **Raw GPS vs. Roads API Snapping:** Compare noisy raw GPS breadcrumb traces (dashed polyline) against paths snapped cleanly to actual Dallas road corridors (solid polyline) using the Roads API (`v1/snapToRoads` with `interpolate=true`).
- **Multi-Stop Corridor Dispatch:** Calculate multi-stop dispatch routes between a central Dallas depot and drop-off hubs discovered via Places API (New), with optional `optimizeWaypointOrder` stop sequencing.
- **Hub-to-Stop Travel Matrices:** Review travel times and distances across candidate hubs and active units using the Routes API (`computeRouteMatrix`).

## Google Maps Platform APIs & Classes Used

- **Maps JavaScript API:** `Map`, `InfoWindow`, `Polyline`, `TrafficLayer`, `AdvancedMarkerElement`, `PinElement` ([Maps JS API Docs](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Maps JavaScript API Geometry Library:** `encoding.decodePath` ([Geometry Library Docs](https://developers.google.com/maps/documentation/javascript/geometry?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Places API (New):** `PlaceAutocompleteElement` (`gmp-select`), `Place.searchByText`, and server-side `places:searchText` ([Places API (New) Docs](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Routes API:** `Route.computeRoutes`, `RouteMatrix.computeRouteMatrix`, and server-side `directions/v2:computeRoutes` / `distanceMatrix/v2:computeRouteMatrix` ([Routes API Docs](https://developers.google.com/maps/documentation/routes?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Roads API:** `v1/snapToRoads` ([Roads API Docs](https://developers.google.com/maps/documentation/roads/snap?utm_campaign=gmp_git_agentsamples_v1.0.0))

## Architecture Summary

This standalone SvelteKit v3 + Svelte 5 + Vite 8 application combines client-side dynamic library loading (`@googlemaps/js-api-loader` v2 `setOptions` + `importLibrary`) guarded inside `onMount` with SvelteKit `+server.ts` Backend-for-Frontend (BFF) REST proxies:

- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Full-viewport split-screen dispatch console with top command bar, fleet telemetry cards, Roads API inspector, multi-stop dispatch & matrix panel, and interactive vector map.
- [`src/routes/api/roads/snap/+server.ts`](src/routes/api/roads/snap/+server.ts) — Server-side proxy for Roads API `v1/snapToRoads` (`interpolate=true`, `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0`).
- [`src/routes/api/places/search/+server.ts`](src/routes/api/places/search/+server.ts) — Server-side proxy for Places API (New) `places:searchText` with explicit `X-Goog-FieldMask` (plus automatic client-side `Place.searchByText` fallback for browser-referrer-restricted keys).
- [`src/routes/api/routes/compute/+server.ts`](src/routes/api/routes/compute/+server.ts) — Server-side proxy for Routes API `directions/v2:computeRoutes` with explicit `X-Goog-FieldMask` (plus `Route.computeRoutes` client fallback).
- [`src/routes/api/routes/matrix/+server.ts`](src/routes/api/routes/matrix/+server.ts) — Server-side proxy for Routes API `distanceMatrix/v2:computeRouteMatrix` with explicit `X-Goog-FieldMask` (plus `RouteMatrix.computeRouteMatrix` client fallback).
- [`src/lib/fleetData.ts`](src/lib/fleetData.ts) — Dallas corridor vehicle telemetry and raw GPS breadcrumb traces.

### Core Implementation Snippet

```ts
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [{ Map }, { AdvancedMarkerElement, PinElement }, { PlaceAutocompleteElement }] =
	await Promise.all([
		importLibrary('maps'),
		importLibrary('marker'),
		importLibrary('places')
	]);

const map = new Map(mapContainer, {
	center: { lat: 32.7767, lng: -96.797 },
	zoom: 12,
	mapId: 'DEMO_MAP_ID',
	clickableIcons: false,
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Quickstart & Setup

### 1. Obtain a Google Maps Platform API Key

**Prototyping (Zero-Cost Maps Demo Key — No Billing Card Required):**
1. Open the [Maps Demo Key Portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key. *(Note: The Demo Key has daily reset quotas, is for prototyping only, and covers Maps JS, Places, and Routes `computeRoutes`; Roads API `snapToRoads` and `computeRouteMatrix` require a standard Google Cloud project key.)*

**Production (Google Cloud Project Key):**
1. Create a key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) and enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Roads API**.
2. Restrict your key by HTTP referrer / server IP and API scope following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=your_key_here

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Other Standalone Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & License Notice

- Usage of Google Maps Platform APIs and SDKs may incur costs against your Google Cloud billing account in production and is governed by the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the Apache 2.0 License. This license covers only the Google-sourced snippets, not the full project output; review and test your deployment for security and ToS compliance.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Roads API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
