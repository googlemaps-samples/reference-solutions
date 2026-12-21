# Multi-Modal Commute Comparator & Trail Elevation Tracker — React 19 + Vite + TypeScript (`@googlemaps/react`, `<gmp-map>`, `<gmp-advanced-marker>`, `<gmp-place-autocomplete>`, `Place.searchByText`, `Route.computeRoutes`, `ElevationService`)

A multi-modal commute comparator and outdoor route elevation tracker centered on Denver and Boulder, built as a standalone **React 19 + Vite + TypeScript** application using [`@googlemaps/react`](https://developers.google.com/maps/documentation/javascript/libraries?utm_campaign=gmp_git_agentsamples_v1.0.0) and zero-deprecation Google Maps Platform Web Components and JS SDK services. Use it as a starting point for trip-planning or fitness apps that compare travel modes and terrain difficulty.

## Highlights

- Enter origin and destination points via `<gmp-place-autocomplete>` (`gmp-select` event) and switch between **Driving**, **Cycling**, **Walking**, and **Transit**.
- Pre-seeds **Denver Union Station, Denver, CO** and **Chautauqua Park, Boulder, CO** on load using `Place.searchByText()` (Places API New).
- Toggle route preferences such as **Avoid Tolls**, **Avoid Highways**, and **Eco-Friendly** (`FUEL_EFFICIENT` reference route + `FUEL_CONSUMPTION` estimates) via `Route.computeRoutes()`.
- Compare alternative routes on the map (`route.createPolylines()` and `<gmp-advanced-marker>`) alongside travel time, distance, toll, and fuel cards, plus a `BicyclingLayer` overlay in Cycling mode.
- Inspect an interactive **Elevation & Slope Profile** chart (`ElevationService.getElevationAlongPath` with 64 equidistant samples) for cycling and walking routes, synchronized with a hover `<gmp-advanced-marker>` on the map.

## Google Maps Platform APIs Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`<gmp-map>`, `mapId="DEMO_MAP_ID"`, `<gmp-advanced-marker>`, `BicyclingLayer`, `Polyline`)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`<gmp-place-autocomplete>` with `gmp-select`, `Place.searchByText`, `place.fetchFields`)
- [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes`, `route.createPolylines`)
- [Elevation API](https://developers.google.com/maps/documentation/elevation/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`ElevationService.getElevationAlongPath`)

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Maps Demo Key (Zero-Billing Prototyping):**
1. Visit the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Click to generate/reveal your key and copy it. *(Note: The Demo Key is subject to daily limits and is intended for prototyping only, not production.)*

**Option B — Google Cloud Project Key (Production):**
1. Open [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) and create an API key.
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Elevation API**.
3. Restrict the key by **HTTP referrer** and limit it to the APIs listed above ([API Key Restriction Guide](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)).

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run dev
```

To build and preview the production bundle on `127.0.0.1`:

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- [src/App.tsx](src/App.tsx): Renders self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` and wraps the workspace in `<MapsErrorBoundary>` + `<MapsLibraryLoader libraries={LIBRARIES}>`.
- [src/components/RouteWorkspace.tsx](src/components/RouteWorkspace.tsx): Loads `'core'`, `'maps'`, `'marker'`, `'places'`, `'routes'`, and `'elevation'` via `useMapsLibraries`, resolves seeded Denver/Boulder endpoints, computes multi-modal routes, and coordinates synchronized elevation scrubbing.
- [src/components/SidebarControls.tsx](src/components/SidebarControls.tsx): Renders `<gmp-place-autocomplete>` inputs (`ongmp-select`), mode comparison tiles, route modifiers, and clickable route cards.
- [src/components/RouteMapView.tsx](src/components/RouteMapView.tsx): Renders `<gmp-map mapId="DEMO_MAP_ID">` with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `<gmp-advanced-marker>` endpoint and hover pins, `BicyclingLayer`, and interactive `route.createPolylines()`.
- [src/components/ElevationProfilePanel.tsx](src/components/ElevationProfilePanel.tsx): Computes cumulative climb/descent and segment grade % from 64 equidistant Elevation API samples and plots an interactive SVG area chart.

### Core Implementation Snippet

```tsx
const { routes } = await Route.computeRoutes({
  origin: origin.location,
  destination: destination.location,
  travelMode: 'DRIVING',
  fields: [
    'path',
    'distanceMeters',
    'durationMillis',
    'localizedValues',
    'routeLabels',
    'description',
    'warnings',
    'viewport',
    'travelAdvisory',
  ],
  routingPreference: ecoFriendly ? 'TRAFFIC_AWARE_OPTIMAL' : 'TRAFFIC_AWARE',
  computeAlternativeRoutes: true,
  extraComputations: ecoFriendly ? ['TOLLS', 'FUEL_CONSUMPTION'] : ['TOLLS'],
  requestedReferenceRoutes: ecoFriendly ? ['FUEL_EFFICIENT'] : undefined,
  routeModifiers: {
    avoidTolls,
    avoidHighways,
    ...(ecoFriendly ? { vehicleInfo: { emissionType: 'GASOLINE' } } : {}),
  },
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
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

- **Billing Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond the free Maps Demo Key.
- **Beta Features Notice:** Walking and bicycling directions returned by the Routes API are in Beta; always verify real-world trail, bike lane, and sidewalk conditions.
- **Terms of Service:** Use of Google Maps Platform APIs and this sample is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
