# On-Demand Local Services & EV Roadside Dispatch — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components)

A standalone **SvelteKit 3 + Svelte 5 + TypeScript** geospatial dispatch dashboard built with `@googlemaps/js-api-loader` v2 (`setOptions`, `importLibrary`), `google.maps.Map` (`mapId: "DEMO_MAP_ID"`), `AdvancedMarkerElement`, `PinElement`, `PlaceAutocompleteElement`, `Place.searchNearby`, `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, `Geocoder`, `Circle`, `Polyline`, and `InfoWindow`.

A roadside assistance, mechanic, and EV fast-charging locator set in Seattle, with standalone implementations across multiple web frameworks. Use it as a starting point for on-demand driver support apps that connect stranded or traveling drivers with nearby help.

## Highlights

- Search for an address via `PlaceAutocompleteElement` (`gmp-select`) or drag/click the driver pin on the map to set a location and reverse-geocode its street address with `Geocoder`.
- Find nearby EV charging stations (`electric_vehicle_charging_station`) and auto repair providers (`car_repair`) within a configurable 5 km to 15 km radius using `Place.searchNearby`.
- Compare options ranked by live driving arrival time (`RouteMatrix.computeRouteMatrix`), with star ratings, opening hours, and EV connector availability / kW rates.
- Select a station or provider to draw the live driving dispatch polyline and view turn-by-turn steps (`Route.computeRoutes`).

## Quickstart & API Key Setup

### 1. Obtain an API Key

**Option A — Free Zero-Billing Maps Demo Key (Prototyping Only):**

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing card required).
3. Accept the Maps Demo Project Terms when prompted.
4. Generate and copy your demo key (subject to daily limits and demo terms; not for production).

**Option B — Google Cloud Console Key (Production):**

1. Create an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**.
3. Restrict the key by HTTP referrer and designated APIs following the [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Restricting API Keys guide](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local development with hot reload:

```bash
npm run dev
```

## Architecture Summary

- **SSR-Safe Client Loading ([`src/lib/maps/loader.ts`](src/lib/maps/loader.ts)):** Reads `PUBLIC_GOOGLE_MAPS_API_KEY` from `$env/dynamic/public` and loads `maps`, `marker`, `places`, `routes`, `geocoding`, and `core` libraries in parallel inside Svelte's `onMount` lifecycle using `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`).
- **Discovery, ETA Matrix & Dispatch Routing ([`src/lib/maps/dispatchService.ts`](src/lib/maps/dispatchService.ts)):** Queries `Place.searchNearby` for both `electric_vehicle_charging_station` and `car_repair`, ranks all discovered providers by live driving ETA via `RouteMatrix.computeRouteMatrix`, and calculates the active route polyline and turn-by-turn maneuver instructions via `Route.computeRoutes`.
- **Weekly-Channel Safe Parsing & Safe DOM ([`src/lib/maps/formatters.ts`](src/lib/maps/formatters.ts)):** Summarizes `evChargeOptions` and computes open-now status from `regularOpeningHours.periods` without calling beta-only `place.isOpen()` on the `weekly` channel; builds `InfoWindow` content via `document.createElement` and `textContent`.
- **Split-Viewport Dispatch UI ([`src/routes/+page.svelte`](src/routes/+page.svelte)):** Viewport-locked 100vh split layout with top autocomplete/address bar, filterable/ETA-sorted left dispatch sidebar, active route summary & turn-by-turn panel, and right interactive map pane with draggable `AdvancedMarkerElement`, dynamic `Circle` search ring, and `Polyline` route overlay.

### Core Implementation Snippet

```ts
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [{ Map }, { AdvancedMarkerElement }, { Place }, { RouteMatrix, Route }] =
	await Promise.all([
		importLibrary('maps'),
		importLibrary('marker'),
		importLibrary('places'),
		importLibrary('routes')
	]);

const map = new Map(mapElement, {
	center: { lat: 47.6062, lng: -122.3321 },
	zoom: 12,
	mapId: 'DEMO_MAP_ID',
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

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

## Compliance & License Notice

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud billing account once moving beyond the free prototyping Maps Demo Key.
- Use of this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including regional terms (such as [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
