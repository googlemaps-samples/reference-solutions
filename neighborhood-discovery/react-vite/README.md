# Hyperlocal Neighborhood Directory & Spot Mapper — React 19 + Vite + TypeScript (`@googlemaps/react`) using `MapElement`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, and `Geocoder`

A neighborhood directory, place comparison, and community spot-mapping app set in Central London (Covent Garden / West End), built as a standalone **React 19 + Vite + TypeScript** application using [`@googlemaps/react`](https://www.npmjs.com/package/@googlemaps/react).

## Highlights

- Search for an address or neighborhood via `PlaceAutocompleteElement` (`<gmp-place-autocomplete>`) and forward `Geocoder`, or jump between Central London presets (Covent Garden, Soho, South Bank, Bloomsbury, Marylebone).
- Filter live nearby places within a **5 km radius** across restaurants, cafes, museums, and parks using `Place.searchNearby` and `Place.searchByText` with color-coded `<gmp-advanced-marker>` pins.
- Open a slide-over details drawer populated by `place.fetchFields()` showing live ratings, price levels, weekly opening hours (`regularOpeningHours.weekdayDescriptions`), photos, and customer reviews, and compare up to three places side by side.
- Click anywhere on the map to reverse-geocode the human-readable street address and coordinates via `Geocoder.geocode()` or pin a session-scoped community spot.

## Google Maps Platform Products & APIs Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`<gmp-map>`, `<gmp-advanced-marker>`, `Circle`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`<gmp-place-autocomplete>`, `Place.searchNearby`, `Place.searchByText`, `Place.fetchFields`)
- [Geocoding API](https://developers.google.com/maps/documentation/geocoding/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Geocoder.geocode` for forward address lookup and map-click reverse geocoding)

## Quickstart & Setup

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping without setting up a Cloud billing account, you can generate a **Maps Demo Key**:

1. Open the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with your Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key. *(Note: Demo Keys have daily quota limits and are for prototyping only, not production.)*

For production deployments, create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Geocoding API**, and restrict the key by HTTP referrer and designated APIs following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure `.env.local`

```bash
cp .env.example .env.local
```

Edit `.env.local` and set your key:

```env
VITE_GOOGLE_MAPS_API_KEY=your_actual_api_key_here
```

### 3. Install, Typecheck, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npm run dev
```

To run the production preview server bound to `127.0.0.1`:

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary & Core Snippet

- **[`src/App.tsx`](src/App.tsx)**: Renders self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` and wraps the workspace in `<MapsErrorBoundary>` + `<MapsLibraryLoader libraries={REQUIRED_LIBRARIES}>`.
- **[`src/components/HeaderBar.tsx`](src/components/HeaderBar.tsx)**: Hosts `<gmp-place-autocomplete>` listening to `ongmp-select` (`event.placePrediction.toPlace().fetchFields(...)`), a forward `Geocoder` action, neighborhood presets, 5 km radius toggle, and comparison toggle.
- **[`src/components/NeighborhoodWorkspace.tsx`](src/components/NeighborhoodWorkspace.tsx)**: Coordinates balanced `Place.searchNearby` across `restaurant`, `cafe`, `museum`, and `park`, keyword `Place.searchByText` within the 5 km bias circle, `place.fetchFields` detail enrichment, side-by-side comparison state, and `Geocoder` reverse geocoding.
- **[`src/components/NeighborhoodMap.tsx`](src/components/NeighborhoodMap.tsx)**: Renders `<gmp-map mapId="DEMO_MAP_ID">` in uncontrolled mode with module-scope `INITIAL_CENTER` and `ATTRIBUTION_IDS`, `<gmp-advanced-marker>` pins, an imperative non-clickable 5 km `Circle`, and `innerMap` click listeners.

```tsx
<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={REQUIRED_LIBRARIES} fallback={<MapsLoadingFallback />}>
    <gmp-map
      mapId="DEMO_MAP_ID"
      center={INITIAL_CENTER}
      zoom={13}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={{ width: '100%', height: '100%' }}
    />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service**: Usage of Google Maps Platform APIs and SDKs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and may incur costs against your Google Cloud billing account in production. Review regional terms (including [EEA Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)) and [API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) before shipping.
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

## Related Implementations

Explore this solution across all standalone web framework implementations:

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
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
