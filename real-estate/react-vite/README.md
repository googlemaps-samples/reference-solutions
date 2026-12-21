# Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer — React 19 + Vite + TypeScript (`@googlemaps/react`)

A Zillow-style split-screen property search, lot-boundary, and commute explorer set in San Francisco, built with **React 19 + Vite + TypeScript (`@googlemaps/react`)** and modern Google Maps Platform Web APIs (`MapElement` / `<gmp-map>`, `AdvancedMarkerElement`, `MarkerClusterer`, `PlaceAutocompleteElement`, `Place.searchByText`, `Place.searchNearby`, `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, `StreetViewPanorama`, `Polygon`, `geometry.poly.containsLocation`, and `Geocoder`).

## Highlights

- **Synchronized Split-Screen Search**: Browse a filterable list of San Francisco property cards synced with custom HTML price-pill `AdvancedMarkerElement` map pins, `@googlemaps/markerclusterer` clustering, and bidirectional hover highlighting.
- **Drawn Search Area & Cadastral Parcels**: Draw a custom search polygon on the map with Terra Draw (`terra-draw` + `terra-draw-google-maps-adapter`) to filter listings via `google.maps.geometry.poly.containsLocation`, toggle between roadmap and satellite views, and inspect cadastral lot boundary `Polygon` outlines on selected listings.
- **Street View & 5 km Neighborhood Discovery**: Preview the surrounding street in an embedded `StreetViewPanorama` and discover nearby schools, groceries, and transit stations within 5 km via Places API (New) `Place.searchNearby`.
- **Workplace Commute Time Calculator**: Compute live traffic-aware driving and public transit commute ETAs and route polylines from the selected listing to any workplace destination using `RouteMatrix.computeRouteMatrix` and `Route.computeRoutes`.

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

For quick zero-billing prototyping, mint a free **Maps Demo Key** (no credit card required):

1. Open [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key.

For production deployments, create a restricted key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and restrict the key by HTTP referrer and enabled APIs following [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

> **Note:** The free Maps Demo Key supports `Route.computeRoutes` and excludes `RouteMatrix.computeRouteMatrix`. The commute calculator automatically falls back to `Route.computeRoutes` when `RouteMatrix.computeRouteMatrix` is unavailable.

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npm run dev
```

To typecheck, build, and preview the production bundle:

```bash
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx)** & **[`src/constants/maps.ts`](src/constants/maps.ts)**: Configures a self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, wrapped around `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={MAPS_LIBRARIES}>` using stable module-scope constants.
- **[`src/components/TopFilterBar.tsx`](src/components/TopFilterBar.tsx)**: Hosts `<gmp-place-autocomplete>` listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`), max price, min bedrooms, property type filters, and live count badge.
- **[`src/components/PropertyMapPane.tsx`](src/components/PropertyMapPane.tsx)**: Renders `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` and connects `innerMap` to custom HTML price-pill `AdvancedMarkerElement` pins, `MarkerClusterer`, `TerraDraw` (`TerraDrawGoogleMapsAdapter`), cadastral lot `Polygon` outlines, and commute `Polyline` overlays.
- **[`src/components/StreetViewPreview.tsx`](src/components/StreetViewPreview.tsx)**: Mounts an interactive `StreetViewPanorama` synced to the selected property via `StreetViewService`.
- **[`src/components/NearbyAmenitiesPanel.tsx`](src/components/NearbyAmenitiesPanel.tsx)**: Queries `Place.searchNearby` within 5,000 m across schools, groceries, and transit categories using `spherical.computeDistanceBetween`.
- **[`src/components/CommuteCalculator.tsx`](src/components/CommuteCalculator.tsx)**: Resolves workplace destinations via `Place.searchByText` (with `Geocoder` fallback) and computes Driving (`TRAFFIC_AWARE`) and Transit ETAs via `RouteMatrix.computeRouteMatrix` and `Route.computeRoutes`.

### Core Implementation Snippet

```tsx
<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={MAPS_LIBRARIES} fallback={<div>Loading...</div>}>
    <gmp-map
      ref={mapElementRef}
      mapId="DEMO_MAP_ID"
      center={INITIAL_CENTER}
      zoom={INITIAL_ZOOM}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={{ width: '100%', height: '100%' }}
    />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Google Maps Platform Compliance & Licensing

- **Terms of Service**: Use of this application and Google Maps Platform services is governed by the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Billing & Key Security**: Usage of Google Maps Platform APIs may incur charges against your Google Cloud billing account in production. Always restrict production keys by HTTP referrer and API scope ([API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full application output.

## All Standalone Implementations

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
