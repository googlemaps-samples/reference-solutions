# SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components) — Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer (`AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `RouteMatrix`)

A split-screen property search, lot-boundary, and commute explorer set in San Francisco, implemented as a standalone **SvelteKit 3 + Svelte 5 + TypeScript** application using `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`), `@googlemaps/markerclusterer`, and `terra-draw` (`TerraDrawGoogleMapsAdapter`).

## Highlights

- Browse a filterable list of San Francisco property cards synced with custom HTML price-tag `AdvancedMarkerElement` map markers that group into clusters via `MarkerClusterer` when zoomed out and highlight bidirectionally on hover.
- Search neighborhoods and addresses with `PlaceAutocompleteElement` (`gmp-select`), draw a custom search area on the map with Terra Draw (`google.maps.geometry.poly.containsLocation`), switch between roadmap and satellite views, and inspect cadastral lot boundary `Polygon` outlines on selected properties.
- Preview the surrounding neighborhood in an embedded `StreetViewPanorama` and discover nearby schools, groceries, and transit within 5 km via `Place.searchNearby` (Places API (New)).
- Calculate live driving (traffic-aware) and public transit commute times from a selected listing to a workplace using `RouteMatrix.computeRouteMatrix` (with `Route.computeRoutes` fallback and route polyline overlay).

## Google Maps Platform Products & Classes Used

- **Maps JavaScript API:** `Map` (with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`), `Polygon`, `Polyline`, `StreetViewPanorama`, `geometry.poly.containsLocation`, `geometry.spherical.computeDistanceBetween` ([Maps JS Docs](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Advanced Markers & Clustering:** `AdvancedMarkerElement` + `@googlemaps/markerclusterer` (`MarkerClusterer`) ([Advanced Markers Docs](https://developers.google.com/maps/documentation/javascript/advanced-markers/overview?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Places API (New):** `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `AutocompleteSessionToken`, `Place.searchByText`, `Place.searchNearby` ([Places API Docs](https://developers.google.com/maps/documentation/javascript/place-overview?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Routes API:** `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes` ([Routes JS Docs](https://developers.google.com/maps/documentation/javascript/routes/get-a-route-matrix?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Geocoding API:** `Geocoder` fallback ([Geocoding JS Docs](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Terra Draw:** `terra-draw` & `terra-draw-google-maps-adapter` ([Terra Draw Sample](https://developers.google.com/maps/documentation/javascript/examples/map-drawing-terradraw?utm_campaign=gmp_git_agentsamples_v1.0.0))

## Prerequisites & Setup

- **Node.js `>= 22.0.0`** and **npm**
- A Google Maps Platform API key:
  - **Quickstart (No Billing Required for Prototyping):** Mint a free **Maps Demo Key** at [https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0). *(Note: the Maps Demo Key has daily quota limits, is for prototyping only, and covers `Route.computeRoutes` while excluding `computeRouteMatrix` — this app automatically falls back to `Route.computeRoutes` if `RouteMatrix.computeRouteMatrix` is unavailable on a Demo Key.)*
  - **Production Key:** Create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and [restrict your API key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) by HTTP referrer and enabled APIs.

### Configure Environment

```bash
cp .env.example .env
# Edit .env and set:
# PUBLIC_GOOGLE_MAPS_API_KEY=your_actual_key_here
```

The variable is declared in [src/env.ts](src/env.ts) with `static: false` and `public: true` via SvelteKit 3's `$app/env/public`, so `npm run build` never bakes secrets into the compiled bundle.

### Install, Typecheck, Build & Run

```bash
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

- **[src/lib/maps/gmpLoader.ts](src/lib/maps/gmpLoader.ts):** Client-side `@googlemaps/js-api-loader` v2 singleton calling `setOptions()` and loading `maps`, `core`, `marker`, `places`, `routes`, `streetView`, `geometry`, and `geocoding` in parallel via `importLibrary()`.
- **[src/lib/components/TopFilterBar.svelte](src/lib/components/TopFilterBar.svelte):** 64px top bar hosting `PlaceAutocompleteElement` (`gmp-select`), max price, min beds, property type filters, and live results counter.
- **[src/lib/components/PropertyMap.svelte](src/lib/components/PropertyMap.svelte):** Vector Google Map (`mapId: 'DEMO_MAP_ID'`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`) with HTML price-pill `AdvancedMarkerElement` pins, `MarkerClusterer`, Terra Draw polygon area filtering, roadmap/satellite toggle, selected cadastral lot `Polygon`, and commute `Polyline`.
- **[src/lib/components/ListingDetailPanel.svelte](src/lib/components/ListingDetailPanel.svelte):** Cadastral parcel metadata, embedded `StreetViewPanorama`, live 5 km `Place.searchNearby` amenity tabs (Schools, Groceries, Transit), and workplace Commute Time Calculator.
- **[src/lib/maps/placesAndRoutes.ts](src/lib/maps/placesAndRoutes.ts):** Places API (New) `searchNearby` / `searchByText` and Routes API `RouteMatrix.computeRouteMatrix` (with `Route.computeRoutes` fallback) orchestration.
- **[src/hooks.server.ts](src/hooks.server.ts):** Adds `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` response headers.

### Core Initialization & Marker Snippet

```ts
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [maps, marker] = await Promise.all([
	importLibrary('maps'),
	importLibrary('marker')
]);

const map = new maps.Map(container, {
	center: { lat: 37.7749, lng: -122.4194 },
	zoom: 13,
	mapId: 'DEMO_MAP_ID',
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Compliance & Licensing

- **Terms of Service:** Use of Google Maps Platform APIs and SDKs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)). Usage of Google Maps Platform products may incur costs against your Google Cloud billing account when moving beyond the free Maps Demo Key.
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0); this license applies only to Google-sourced snippets and not to the full generated application output.

## All Standalone Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
