# Hyperlocal Neighborhood Directory & Spot Mapper — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`, `AdvancedMarker`, `PlaceAutocompleteElement`, `Place`, `Geocoder`)

A neighborhood directory, place comparison, and community spot-mapping app set in Central London, built with **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`**.

## Highlights

- Search for an address or neighborhood via `PlaceAutocompleteElement` (`gmp-select`) and forward `Geocoder` and browse nearby places within a 5 km radius.
- Filter results across restaurants, cafes, museums, and parks using color-coded `AdvancedMarker` + `Pin` map markers and `Place.searchNearby` / `Place.searchByText`.
- Open a details drawer showing live ratings, price levels, weekly opening hours (`regularOpeningHours.weekdayDescriptions`), photos with author attributions, and reviews fetched via `Place.fetchFields`, and compare up to three places side by side.
- Click anywhere on the map to reverse-geocode a street address and coordinates via `Geocoder` or pin a new session-scoped community spot.

## Prerequisites & Setup

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping (no credit card or Google Cloud billing account required):
1. Open the [Google Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Mint and copy your Demo Key.

For production deployments:
1. Create an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Geocoding API**.
3. Restrict the key by HTTP referrer and limit it to the enabled APIs following [API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-key>

npm install --no-audit --no-fund
npm run dev
```

### 3. Typecheck, Build & Preview

```bash
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

This standalone single-page application uses `@vis.gl/react-google-maps` (`<APIProvider>`, `<Map>`, `<Circle>`, `<AdvancedMarker>`, `<Pin>`) alongside imperative Maps JavaScript SDK libraries via `useMapsLibrary()`:

- **2D Vector Map & Attribution:** [`src/components/NeighborhoodMap.tsx`](src/components/NeighborhoodMap.tsx) renders `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>`, a non-clickable 5 km `<Circle>`, and color-coded `<AdvancedMarker>` + `<Pin glyphText={...} />` pins.
- **Imperative Web Components (React 18):** [`src/components/PlaceAutocompleteBox.tsx`](src/components/PlaceAutocompleteBox.tsx) mounts `PlaceAutocompleteElement` imperatively via `useRef` + `useEffect`, binds `gmp-select`, and exposes a forward `Geocoder` form.
- **Live Places Discovery:** [`src/hooks/useNeighborhoodDiscovery.ts`](src/hooks/useNeighborhoodDiscovery.ts) executes `Place.searchNearby` across `restaurant`, `cafe`, `museum`, and `park` within a 5,000 m radius, supports `Place.searchByText`, and fetches live reviews, photos, price levels, and `regularOpeningHours.weekdayDescriptions` via `place.fetchFields()`.
- **Details, Comparison & Reverse Geocoding:** [`src/components/PlaceDetailsDrawer.tsx`](src/components/PlaceDetailsDrawer.tsx) and [`src/components/ComparisonPanel.tsx`](src/components/ComparisonPanel.tsx) present live place details, side-by-side comparison for up to 3 places, and a map-click reverse-geocode inspector for pinning session community spots.

### Core Implementation Snippet

```tsx
const { places } = await placesLibrary.Place.searchNearby({
  fields: ['id', 'displayName', 'formattedAddress', 'location', 'primaryType', 'rating', 'priceLevel', 'regularOpeningHours'],
  locationRestriction: { center: { lat: 51.5118, lng: -0.128 }, radius: 5000 },
  includedPrimaryTypes: ['restaurant'],
  maxResultCount: 6,
  rankPreference: placesLibrary.SearchNearbyRankPreference.POPULARITY,
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Other Standalone Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/) *(current implementation)*
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing

- **Terms of Service:** Use of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Maps Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). Usage of Google Maps Platform services in production may incur billing charges against your Google Cloud account.
- **Documentation:** [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0) · [Places API (New)](https://developers.google.com/maps/documentation/javascript/place?utm_campaign=gmp_git_agentsamples_v1.0.0) · [Geocoding API](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
