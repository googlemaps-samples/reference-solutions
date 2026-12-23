# Hyperlocal Neighborhood Directory & Spot Mapper — SvelteKit + TypeScript (`@googlemaps/js-api-loader` + Native Web Components: `Map`, `AdvancedMarkerElement`, `PinElement`, `Place`, `PlaceAutocompleteElement`, `Geocoder`)

A neighborhood directory, place comparison, and community spot-mapping app set in Central London, with standalone implementations in 9 web frameworks. Use it as a starting point for local guides that help people browse nearby venues, compare options, and note places of interest.

## Highlights

- Search for an address or neighborhood and browse nearby places within a 5 km radius.
- Filter results across restaurants, cafes, museums, and parks using color-coded map markers.
- Open a details drawer showing live ratings, price levels, opening hours, and reviews, and compare up to three places side by side.
- Click anywhere on the map to look up a street address and coordinates or pin a new community spot.

## Google Maps Platform APIs & Classes Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0): `Map` (`mapId: 'DEMO_MAP_ID'`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`), `Circle`, `InfoWindow`
- [Advanced Markers](https://developers.google.com/maps/documentation/javascript/advanced-markers/overview?utm_campaign=gmp_git_agentsamples_v1.0.0): `AdvancedMarkerElement`, `PinElement` (with `glyphText` and `marker.append(pin)`)
- [Places API (New)](https://developers.google.com/maps/documentation/javascript/place?utm_campaign=gmp_git_agentsamples_v1.0.0): `PlaceAutocompleteElement` (`gmp-select` event + `event.placePrediction.toPlace().fetchFields()`), `Place.searchNearby`, `Place.searchByText`, `place.fetchFields`
- [Geocoding API](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0): `Geocoder` for forward address geocoding and map-click reverse geocoding
- [JS API Loader v2](https://developers.google.com/maps/documentation/javascript/load-maps-js-api?utm_campaign=gmp_git_agentsamples_v1.0.0): `setOptions()` and `importLibrary()`

## Setup & Local Development

### 1. Get a Google Maps API Key

**Option A — Zero-billing prototyping (Maps Demo Key):**
1. Visit the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing card required) and accept the Maps Demo Project Terms.
3. Generate and copy your demo key. *(Note: the Demo Key has daily quota limits and is intended for prototyping only.)*

**Option B — Production Google Cloud API Key:**
1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Geocoding API**.
3. Restrict your key by HTTP referrer and allowed APIs following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npm run check
npm run dev
```

For production preview:

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **SSR-Safe Client Hydration:** All Google Maps loading (`setOptions` and `importLibrary`) is strictly guarded inside Svelte's `onMount` lifecycle in [`src/routes/+page.svelte`](src/routes/+page.svelte), reading `PUBLIC_GOOGLE_MAPS_API_KEY` via SvelteKit 3's dynamic public env module (`$app/env/public` configured in [`src/env.ts`](src/env.ts)) so builds succeed without baking secrets.
- **Zero-CORS Client Architecture:** Uses official Maps JS SDK classes (`Place.searchNearby`, `Place.fetchFields`, `PlaceAutocompleteElement`, `Geocoder`) directly through `importLibrary()`.
- **Modular Svelte 5 Components:**
  - [`src/lib/maps-service.ts`](src/lib/maps-service.ts) — Loader setup, Places API (New) queries, Geocoding, and `AdvancedMarkerElement` builders
  - [`src/lib/types.ts`](src/lib/types.ts) — Central London neighborhood presets, category styles, and formatting helpers
  - [`src/lib/components/HeaderBar.svelte`](src/lib/components/HeaderBar.svelte) — `PlaceAutocompleteElement` mount, Geocode trigger, neighborhood presets, 5 km circle toggle
  - [`src/lib/components/DirectorySidebar.svelte`](src/lib/components/DirectorySidebar.svelte) — Category filters, scrollable venue cards, and session Community Spots list
  - [`src/lib/components/PlaceDetailsDrawer.svelte`](src/lib/components/PlaceDetailsDrawer.svelte) — Live Place details, opening hours, reviews, and reverse-geocode Community Spot form
  - [`src/lib/components/ComparisonPanel.svelte`](src/lib/components/ComparisonPanel.svelte) — Side-by-side comparison for up to 3 places

### Core Implementation Snippet

```ts
setOptions({
  key: apiKey,
  v: 'weekly',
  language: 'en',
  region: 'GB'
});

const [mapsLib, markerLib, placesLib, geocodingLib] = await Promise.all([
  importLibrary('maps'),
  importLibrary('marker'),
  importLibrary('places'),
  importLibrary('geocoding')
]);

const map = new mapsLib.Map(container, {
  center: { lat: 51.5118, lng: -0.128 },
  zoom: 13,
  mapId: 'DEMO_MAP_ID',
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Compliance & License Notice

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud billing account when moving beyond the Maps Demo Key. See the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Key Restriction Documentation](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated application output.

## All Framework Implementations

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
