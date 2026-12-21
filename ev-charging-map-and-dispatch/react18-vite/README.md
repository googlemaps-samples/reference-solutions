# On-Demand Local Services & EV Roadside Dispatch — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`) with `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place.searchNearby`, `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, and `Geocoder`

A roadside assistance, mechanic, and EV fast-charging locator set in Seattle, with standalone implementations in 8 web frameworks. Use it as a starting point for on-demand driver support apps that connect stranded or traveling drivers with nearby help.

## Highlights

- Search for an address or drag the driver pin on the map to set a location and look up its street address.
- Find nearby EV charging stations and auto repair providers within a configurable 5 km to 15 km radius.
- Compare options ranked by live driving arrival time, with ratings, opening hours, and charging or service details.
- Select a station or provider to view the driving route and turn-by-turn steps.

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API** (`maps`, `marker`, `core`): `<APIProvider>`, `<Map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), `<AdvancedMarker>`, `<Pin>`, `<Circle>`, `<InfoWindow>`, and `google.maps.Polyline`
- **Places API (New)** (`places`): `Place.searchNearby` (with `evChargeOptions`, `regularOpeningHours`, `rating`, `userRatingCount`) and imperatively mounted `PlaceAutocompleteElement` (`gmp-select` listener)
- **Routes API** (`routes`): `RouteMatrix.computeRouteMatrix` for live driving ETA ranking and `Route.computeRoutes` (`createPolylines()` + `legs[0].steps`) for route rendering and turn-by-turn navigation steps
- **Geocoding API** (`geocoding`): `Geocoder.geocode` for reverse-geocoding draggable or clicked driver breakdown locations

## Quick Start

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping without a Google Cloud billing account, mint a **Maps Demo Key**:

1. Open the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a personal Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key.

> **Production setup:** Create a restricted API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and apply [API key restrictions](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) (HTTP referrers + designated APIs).

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-api-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run dev
```

For a production build and preview server bound to `127.0.0.1`:

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Root `<APIProvider>` and viewport-locked `100vh` split-screen dispatch workspace managing the driver location, category filter (`All`, `EV Fast Charging`, `Auto Repair`), and `5 km / 10 km / 15 km` radius state.
- **[`src/components/PlaceAutocompleteControl.tsx`](src/components/PlaceAutocompleteControl.tsx):** Imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` (preventing React 18 JSX object-prop stringification) and listens to `gmp-select`.
- **[`src/hooks/useReverseGeocode.ts`](src/hooks/useReverseGeocode.ts):** Reverse-geocodes the driver pin via `Geocoder` with StrictMode-safe in-flight request deduplication.
- **[`src/hooks/useNearbyProviders.ts`](src/hooks/useNearbyProviders.ts):** Queries `Place.searchNearby` for `electric_vehicle_charging_station` and `car_repair` places, safely evaluates opening hours on the `weekly` channel via `regularOpeningHours.periods`, and ranks candidates by live driving ETA using `RouteMatrix.computeRouteMatrix` (with graceful `Route.computeRoutes` fallback).
- **[`src/hooks/useDispatchRoute.ts`](src/hooks/useDispatchRoute.ts):** Computes the active driving route polyline and turn-by-turn steps via `Route.computeRoutes`.
- **[`src/components/DispatchMap.tsx`](src/components/DispatchMap.tsx):** Renders the interactive map, draggable driver breakdown `<AdvancedMarker>`, dynamic `<Circle>` search ring, category-colored provider pins, `<InfoWindow>`, and imperative `Polyline` overlays.
- **[`src/components/DispatchSidebar.tsx`](src/components/DispatchSidebar.tsx):** Displays ETA-ranked EV charging and auto repair cards alongside the active route summary and collapsible turn-by-turn steps.

### Core Implementation Snippet

```tsx
const { matrix } = await RouteMatrix.computeRouteMatrix({
  origins: [origin],
  destinations: providers.map((p) => p.location),
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: ['condition', 'distanceMeters', 'durationMillis', 'localizedValues'],
});

const { routes } = await Route.computeRoutes({
  origin,
  destination: selectedProvider.location,
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: ['durationMillis', 'distanceMeters', 'localizedValues', 'path', 'viewport', 'legs'],
});
```

## Compliance & Licensing

- Usage of Google Maps Platform APIs and SDKs may incur costs against your Google Cloud billing account once moving beyond prototyping.
- Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0?utm_campaign=gmp_git_agentsamples_v1.0.0). This license covers only the Google-sourced snippets, not the full project output.

## All Sample Implementations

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
