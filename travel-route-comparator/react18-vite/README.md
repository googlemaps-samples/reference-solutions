# Multi-Modal Commute Comparator & Trail Elevation Tracker — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`) with `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `Route.computeRoutes`, and `ElevationService`

A multi-modal commute comparator and outdoor route elevation tracker centered on Denver and Boulder, built with **React 18**, **Vite**, **TypeScript**, and [`@vis.gl/react-google-maps`](https://visgl.github.io/react-google-maps/). Use it as a starting point for trip-planning or fitness apps that compare travel modes and terrain difficulty.

## Highlights

- **Pre-Seeded Places API (New) Resolution & Autocomplete:** On load, resolves `Denver Union Station, Denver, CO` and `Chautauqua Park, Boulder, CO` live via `Place.searchByText`, and mounts interactive `PlaceAutocompleteElement` inputs (`gmp-select` -> `event.placePrediction.toPlace()` -> `place.fetchFields()`).
- **Live Multi-Modal Routes API Comparison:** Computes alternative routes across **Driving**, **Cycling**, **Walking**, and **Transit** using `Route.computeRoutes` (`importLibrary('routes')`), with interactive comparative ETA/distance cards and clickable map polylines.
- **Route Modifiers & Eco-Friendly Reference Routing:** Supports **Avoid Tolls**, **Avoid Highways**, and **Eco-Friendly** (`FUEL_EFFICIENT` reference route + `FUEL_CONSUMPTION` telemetry) for Driving mode.
- **Interactive Elevation & Slope Profile:** Queries `ElevationService.getElevationAlongPath` (64 equidistant samples) along active Cycling and Walking routes, plotting elevation gain, altitude range, and slope grade % in an SVG chart synchronized bidirectionally with an `AdvancedMarkerElement` hover indicator on the map.
- **Zero-Deprecation Architecture:** Uses `AdvancedMarker` / `Pin` (with `mapId="DEMO_MAP_ID"`), `BicyclingLayer`, and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`.

## Prerequisites & API Key Setup

1. **Install dependencies:**

   ```bash
   npm install --no-audit --no-fund
   ```

2. **Obtain a Google Maps Platform API key:**

   - **Quick Prototyping (No billing card required):** Mint a free [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (sign in with a Google account, accept the Demo Project Terms, and copy your key; subject to daily quota limits and non-production terms).
   - **Production / Standard Cloud Key:** Create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) and enable:
     - [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
     - [Places API (New)](https://developers.google.com/maps/documentation/javascript/place-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
     - [Routes API](https://developers.google.com/maps/documentation/javascript/routes/route-class-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
     - [Elevation API](https://developers.google.com/maps/documentation/javascript/elevation?utm_campaign=gmp_git_agentsamples_v1.0.0)
   - **Restrict your production key** by HTTP referrer and allowed APIs following the [Google Maps API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

3. **Configure `.env.local`:**

   ```bash
   cp .env.example .env.local
   ```

   Edit `.env.local` and set:

   ```dotenv
   VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
   ```

## Run & Verify

```bash
# Development server (127.0.0.1:5173)
npm run dev

# Typecheck
npx tsc --noEmit

# Production build
npm run build

# Production preview server
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- [src/App.tsx](src/App.tsx) wraps the workspace in `<APIProvider>` loading `core`, `maps`, `marker`, `places`, `routes`, and `elevation`.
- [src/components/PlaceAutocompleteField.tsx](src/components/PlaceAutocompleteField.tsx) imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` (required in React 18 so object/array options like `locationBias` are not stringified) and listens to `gmp-select`.
- [src/services/routeService.ts](src/services/routeService.ts) resolves initial endpoints via `Place.searchByText`, computes multi-modal routes via `Route.computeRoutes`, and samples 64 elevation points via `ElevationService.getElevationAlongPath`.
- [src/components/RouteMapView.tsx](src/components/RouteMapView.tsx) renders the 2D vector map (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), clickable route `<Polyline>` overlays, `BicyclingLayer`, and `<AdvancedMarker>` pins for origin, destination, and elevation hover scrub.
- [src/components/ElevationProfilePanel.tsx](src/components/ElevationProfilePanel.tsx) plots cumulative gain, min/max altitude, slope grade ribbon, and an interactive SVG elevation area chart synced with the map.

### Core Route & Elevation Snippet

```ts
const { routes } = await routesLib.Route.computeRoutes({
  origin: origin.location,
  destination: destination.location,
  travelMode: 'DRIVING',
  routingPreference: preferences.ecoFriendly ? 'TRAFFIC_AWARE_OPTIMAL' : 'TRAFFIC_AWARE',
  computeAlternativeRoutes: true,
  extraComputations: preferences.ecoFriendly ? ['FUEL_CONSUMPTION', 'TOLLS'] : ['TOLLS'],
  requestedReferenceRoutes: preferences.ecoFriendly ? ['FUEL_EFFICIENT'] : undefined,
  routeModifiers: {
    avoidTolls: preferences.avoidTolls,
    avoidHighways: preferences.avoidHighways,
  },
  fields: [
    'distanceMeters',
    'durationMillis',
    'path',
    'routeLabels',
    'travelAdvisory',
    'warnings',
    'localizedValues',
  ],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform services in this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **Cost Notice:** Production usage of Maps JavaScript API, Places API (New), Routes API, and Elevation API may incur charges against your Google Cloud billing account.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license applies only to Google-sourced snippets and not to the full generated project output.

## Related Standalone Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
