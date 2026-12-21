# Multi-Branch Store, ATM & Inventory Locator — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`) (`AdvancedMarkerElement`, `Place.searchByText`, `AutocompleteSuggestion`, `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`)

A multi-branch store, express kiosk, and 24/7 ATM locator set in New York City, with standalone implementations in 8 web frameworks. Use it as a starting point for retail or banking locators that handle dense branch networks and guide customers to the closest option.

## Highlights

- **Search a starting location and switch between driving, walking, and transit modes** using `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `AutocompleteSessionToken`, `Place.fetchFields`, and a `Geocoder` fallback.
- **Explore a dense network of branches grouped into clusters when zoomed out and shown as distinct markers when zoomed in** via `@googlemaps/markerclusterer` (`MarkerClusterer` + `SuperClusterAlgorithm`) and custom `AdvancedMarkerElement` pins.
- **Filter locations by branch type and service or inventory availability** (`Flagship Store`, `Express Kiosk`, `24/7 ATM`, `Click & Collect`, `Express Espresso`, `Cash Deposit`, `Open 24h`).
- **View real road distances and travel times to candidate branches** computed on load with `RouteMatrix.computeRouteMatrix` (with automatic `Route.computeRoutes` fallback), highlight the fastest nearby option, and display the route polyline via `Route.computeRoutes` + `createPolylines()`.

## Google Maps Platform APIs & Classes Used

- **Maps JavaScript API** (`<APIProvider>`, `<Map>`, `<InfoWindow>`, `DEMO_MAP_ID`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`) — [Maps JavaScript API Overview](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Marker Library & Clustering** (`AdvancedMarkerElement`, `<AdvancedMarker>`, `MarkerClusterer`, `SuperClusterAlgorithm`) — [Advanced Markers](https://developers.google.com/maps/documentation/javascript/advanced-markers/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) & [Marker Clustering](https://developers.google.com/maps/documentation/javascript/marker-clustering?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`Place.searchByText`, `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `AutocompleteSessionToken`, `Place.fetchFields`) — [Places API (New) Overview](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Routes API** (`RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, `createPolylines()`) — [Routes in Maps JS](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Geocoding & Geometry Libraries** (`Geocoder`, `geometry.spherical`) — [Geocoding Service](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Quickstart & Setup

### 1. Obtain an API Key

For zero-billing prototyping, mint a free **Maps Demo Key** (daily quota limits apply; not for production):

1. Open the [Maps Demo Key quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Copy the generated key.

For production deployments, create a key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and follow the [API Key Restrictions guide](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local` and set:

```env
VITE_GOOGLE_MAPS_API_KEY=your_actual_api_key_here
```

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local development with HMR:

```bash
npm run dev
```

## Architecture Summary

- **[src/App.tsx](src/App.tsx)**: Initializes `<APIProvider>` with `VITE_GOOGLE_MAPS_API_KEY` (`version="weekly"`) and coordinates origin selection, travel mode state, type/service filtering, and fastest-branch ranking.
- **[src/hooks/useBranchDiscovery.ts](src/hooks/useBranchDiscovery.ts)**: Executes live `Place.searchByText` queries across Manhattan/NYC (`40.7549, -73.9840`) to populate Flagship Stores, Express Kiosks, and 24/7 ATMs with live names, addresses, coordinates, ratings, and `regularOpeningHours.weekdayDescriptions`.
- **[src/hooks/useOriginAutocomplete.ts](src/hooks/useOriginAutocomplete.ts)**: Debounces user origin searches and calls `AutocompleteSuggestion.fetchAutocompleteSuggestions` with `AutocompleteSessionToken`, resolving coordinates via `Place.fetchFields` and falling back to `Geocoder.geocode`.
- **[src/hooks/useRouteMatrix.ts](src/hooks/useRouteMatrix.ts)**: Computes road travel times and distances from the active origin to all candidate branches using `RouteMatrix.computeRouteMatrix`, falling back gracefully to batched `Route.computeRoutes` when running with a Maps Demo Key.
- **[src/hooks/useActiveRoute.ts](src/hooks/useActiveRoute.ts)**: Renders the active route polyline via `Route.computeRoutes` + `createPolylines()` and fits map bounds cleanly.
- **[src/components/LocatorMap.tsx](src/components/LocatorMap.tsx)**: Renders `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>`, `MarkerClusterer` with `SuperClusterAlgorithm`, custom `AdvancedMarkerElement` pins, origin `<AdvancedMarker>`, and `<InfoWindow>`.

### Core Implementation Snippet

```tsx
<GoogleMap
  mapId="DEMO_MAP_ID"
  internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
  defaultCenter={{ lat: 40.7549, lng: -73.984 }}
  defaultZoom={12}
  gestureHandling="greedy"
>
  <ClusteredBranchMarkers
    branches={filteredBranches}
    selectedBranchId={selectedBranchId}
    fastestBranchId={fastestBranchId}
    onSelectBranch={setSelectedBranchId}
  />
  <AdvancedMarker position={origin.location} zIndex={2000} />
</GoogleMap>
```

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/) *(current implementation)*
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms, Cost & License Notice

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond free prototyping quotas.
- **Terms of Service:** Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) (including applicable [Regional / EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. Developers are responsible for reviewing and testing their deployments for security and compliance.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
