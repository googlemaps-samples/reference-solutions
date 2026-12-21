# React 19 + Vite + TypeScript (@googlemaps/react) — On-Demand Local Services & EV Roadside Dispatch (`<gmp-map>`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `Route`, `RouteMatrix`, `Geocoder`)

A roadside assistance, mechanic, and EV fast-charging locator set in Seattle, with standalone implementations in 8 web frameworks. Use it as a starting point for on-demand driver support apps that connect stranded or traveling drivers with nearby help.

## Key Capabilities

- Search for an address or drag the driver pin on the map to set a location and look up its street address.
- Find nearby EV charging stations and auto repair providers within a configurable 5 km to 15 km radius.
- Compare options ranked by live driving arrival time, with ratings, opening hours, and charging or service details.
- Select a station or provider to view the driving route and turn-by-turn steps.

## Google Maps Platform APIs & Classes Used

- **Maps JavaScript API (`@googlemaps/react`)**: `<MapsSetup>`, `<MapsLibraryLoader>`, `useMapsLibraries`, `<gmp-map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds`), `<gmp-advanced-marker>` (`AdvancedMarkerElement`), `google.maps.Circle`, `google.maps.Polyline`, `google.maps.InfoWindow`
- **Places API (New)**: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement` with `gmp-select` + `place.fetchFields`), `Place.searchNearby`, `Place.searchByText`, `evChargeOptions`, `regularOpeningHours`
- **Routes API**: `RouteMatrix.computeRouteMatrix` (live driving ETA ranking), `Route.computeRoutes` (dispatch route polyline, `createPolylines()`, and turn-by-turn leg steps)
- **Geocoding API**: `Geocoder.geocode` (reverse geocoding on map click, marker drag, or map center capture)

## Architecture Summary

The application uses React 19's native custom element property bindings via `@googlemaps/react`:

1. [`src/App.tsx`](src/App.tsx) renders a self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `VITE_GOOGLE_MAPS_API_KEY`, `v: 'weekly'`, and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, then wraps [`src/components/DispatchWorkspace.tsx`](src/components/DispatchWorkspace.tsx) inside [`src/components/MapsErrorBoundary.tsx`](src/components/MapsErrorBoundary.tsx) and `<MapsLibraryLoader>`.
2. [`src/components/DispatchHeader.tsx`](src/components/DispatchHeader.tsx) renders `<gmp-place-autocomplete>` listening to `ongmp-select`, displays the reverse-geocoded driver address, and lets drivers snap the breakdown pin to the current map center.
3. [`src/components/DispatchWorkspace.tsx`](src/components/DispatchWorkspace.tsx) orchestrates reverse geocoding (`Geocoder`), dual-category discovery (`Place.searchNearby` for `electric_vehicle_charging_station` and `car_repair` with `Place.searchByText` fallback), live ETA ranking (`RouteMatrix.computeRouteMatrix`), and turn-by-turn dispatch routing (`Route.computeRoutes`).
4. [`src/components/DispatchMap.tsx`](src/components/DispatchMap.tsx) renders `<gmp-map>` with a draggable breakdown `<gmp-advanced-marker>`, category-colored provider `<gmp-advanced-marker>` pins, a dynamic 5 km–15 km `google.maps.Circle`, `route.createPolylines()` route geometry, and a DOM-safe `google.maps.InfoWindow`.
5. [`src/components/DispatchSidebar.tsx`](src/components/DispatchSidebar.tsx) renders category filters, 5 km / 10 km / 15 km radius pills, ETA-ranked provider cards with EV connector specs (`evChargeOptions`) and weekly-safe hours evaluation, and the active route summary with collapsible turn-by-turn maneuvers.

### Core Implementation Snippet

```tsx
const { routes } = await routesLib.Route.computeRoutes({
  origin: driverPosition,
  destination: provider.location,
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: ['path', 'distanceMeters', 'durationMillis', 'legs', 'viewport', 'localizedValues'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Quickstart & Setup

### 1. Obtain an API Key

For zero-cost prototyping without a billing card, generate a **Maps Demo Key**:

1. Open [Google Maps Demo Key Quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account.
3. Accept the Maps Demo Project Terms when prompted and copy your generated key.

For production deployments, create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) with **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API** enabled, and restrict it by HTTP referrer and API scope per [API Key Best Practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment

```bash
cp .env.example .env.local
```

Set `VITE_GOOGLE_MAPS_API_KEY` inside [`.env.local`](.env.example):

```env
VITE_GOOGLE_MAPS_API_KEY=your_api_key_here
```

### 3. Install, Typecheck, Build & Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local development with hot reload:

```bash
npm run dev
```

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing Notice

- **Billing Notice**: Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond the free Maps Demo Key tier.
- **Terms of Service**: Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms.
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing the application to ensure security and compliance with relevant Terms of Service.
- **Documentation References**: See the [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0), [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0), [Routes API](https://developers.google.com/maps/documentation/routes?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Geocoding API](https://developers.google.com/maps/documentation/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0) documentation for full reference.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
