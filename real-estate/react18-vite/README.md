# Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`) with `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place.searchNearby`, `StreetViewPanorama` & `RouteMatrix.computeRouteMatrix`

A Zillow-style split-screen San Francisco real estate search, cadastral lot-boundary, and neighborhood commute explorer built with **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`**.

## Highlights

- **Synchronized Split-Screen Listings & Map:** Browse a filterable list of San Francisco property cards synced with custom HTML price-pill `AdvancedMarkerElement` pins that group into clusters via `@googlemaps/markerclusterer` when zoomed out and highlight bidirectionally on hover.
- **Custom Search Area & Lot Boundaries:** Draw a custom polygon search area on the map with Terra Draw (`terra-draw` + `terra-draw-google-maps-adapter`) to filter listings spatially via `google.maps.geometry.poly.containsLocation`, toggle between Roadmap and Satellite views, and inspect cadastral parcel `google.maps.Polygon` outlines on selected properties.
- **Street View & 5 km Amenities:** Preview the surrounding neighborhood in an embedded `StreetViewPanorama` and discover nearby schools, groceries, and transit stations within 5 km via `Place.searchNearby` (Places API New).
- **Workplace Commute Calculator:** Compute live traffic-aware driving and public transit commute ETAs from a selected property to any workplace destination using `RouteMatrix.computeRouteMatrix` (with automatic `Route.computeRoutes` fallback and route polyline rendering).

## Quickstart & API Key Setup

### 1. Obtain a Google Maps Platform API Key

#### Option A: Free Maps Demo Key (Zero-Billing Prototyping)
1. Open [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no Cloud project or billing card required).
3. Accept the Maps Demo Project Terms when prompted.
4. Generate and copy your demo key (daily quota limits apply; not for production).

#### Option B: Production Google Cloud API Key
1. Create a key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) page.
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**.
3. Follow [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) to restrict by HTTP referrer and enabled APIs.

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npm run dev
```

To typecheck, build, and preview the production bundle locally:

```bash
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Wraps the viewport-locked split-screen layout in `<APIProvider>` and synchronizes attribute filters, Terra Draw polygon spatial filtering (`geometry.poly.containsLocation`), selected property state, and commute/amenity overlays.
- **[`src/components/SearchFilterBar.tsx`](src/components/SearchFilterBar.tsx):** Imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` (listening to `gmp-select`, `event.placePrediction.toPlace()`, and `place.fetchFields()`), alongside price, bedroom, and property type filters.
- **[`src/components/RealEstateMap.tsx`](src/components/RealEstateMap.tsx):** Renders `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />`, clustered custom HTML price-pill `AdvancedMarkerElement` pins, the selected listing's cadastral parcel `Polygon`, Terra Draw polygon controls, and commute/amenity overlays.
- **[`src/components/ListingDetailPanel.tsx`](src/components/ListingDetailPanel.tsx):** Displays parcel metadata, [`StreetViewPreview`](src/components/StreetViewPreview.tsx), [`NearbyAmenitiesPanel`](src/components/NearbyAmenitiesPanel.tsx) (`Place.searchNearby`), and [`CommuteCalculatorPanel`](src/components/CommuteCalculatorPanel.tsx) (`RouteMatrix.computeRouteMatrix` / `Route.computeRoutes`).

### Core Implementation Snippet

```tsx
const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix({
  origins: [{ lat: property.lat, lng: property.lng }],
  destinations: [workplace.location],
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  units: coreLib.UnitSystem.IMPERIAL,
  fields: ['distanceMeters', 'durationMillis', 'condition', 'localizedValues'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Google Maps Platform Resources & Compliance

- **Terms of Service:** Use of Google Maps Platform APIs and services is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond free prototyping quotas.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0?utm_campaign=gmp_git_agentsamples_v1.0.0). Review and test generated code to ensure security and compliance.
- **Documentation:** [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) · [Places API (New)](https://developers.google.com/maps/documentation/javascript/place-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) · [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Standalone Sample Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/) *(current implementation)*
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
