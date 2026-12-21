# Multi-Branch Store, ATM & Inventory Locator — React 19 + Vite + TypeScript (`@googlemaps/react`)

A split-screen New York City multi-branch store, express kiosk, and 24/7 ATM locator built with **React 19 + Vite + TypeScript (`@googlemaps/react`)** using modern, zero-deprecation Google Maps Platform APIs (`<gmp-map>`, `AdvancedMarkerElement`, `MarkerClusterer`, `Place.searchByText`, `AutocompleteSuggestion`, `AutocompleteSessionToken`, `RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, and `Geocoder`).

A multi-branch store, express kiosk, and 24/7 ATM locator set in New York City, with standalone implementations in multiple web frameworks. Use it as a starting point for retail or banking locators that handle dense branch networks and guide customers to the closest option.

## Highlights

- Search a starting location with Places API (New) Autocomplete (with `Geocoder` fallback) and switch between driving, walking, and transit modes.
- Explore a dense network of live Manhattan locations grouped into clusters via `@googlemaps/markerclusterer` (`SuperClusterAlgorithm`) when zoomed out and shown as distinct custom `AdvancedMarkerElement` pins when zoomed in.
- Filter locations by branch type (`Flagship Store`, `Express Kiosk`, `24/7 ATM`) and service or inventory availability (`Click & Collect`, `Express Espresso`, `Cash Deposit`, `Open 24h`).
- View real road distances and travel times to candidate branches computed via `RouteMatrix.computeRouteMatrix`, highlight the fastest nearby option, and display the active route polyline (`Route.computeRoutes` + `createPolylines()`).

## Google Maps Platform Products Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`<gmp-map>`, `AdvancedMarkerElement`, `InfoWindow`)
- [Places API (New)](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Place.searchByText`, `AutocompleteSuggestion.fetchAutocompleteSuggestions`, `AutocompleteSessionToken`, `Place.fetchFields`)
- [Routes API](https://developers.google.com/maps/documentation/javascript/routes/get-a-route-matrix?utm_campaign=gmp_git_agentsamples_v1.0.0) (`RouteMatrix.computeRouteMatrix`, `Route.computeRoutes`, `Route.createPolylines()`)
- [Geocoding API](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Geocoder` address fallback)

## Setup & Local Development

### 1. Obtain an API Key

**Option A — Free Maps Demo Key (Zero-Billing Prototyping):**

1. Open [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key. *(Note: Maps Demo Keys have daily quota limits, are not intended for production use, and may exclude `computeRouteMatrix` — the app automatically falls back to `Route.computeRoutes` for the nearest candidate branches if `RouteMatrix` is unavailable.)*

**Option B — Google Cloud Console (Production & Full Route Matrix):**

1. Create or select a project in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) page.
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**.
3. Restrict your API key by HTTP referrer and enabled APIs following [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npm run dev
```

### 3. Typecheck, Build & Preview

```bash
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture & Core Implementation

- [`src/App.tsx`](src/App.tsx): Initializes `<MapsSetup>` once at the root (`v: 'weekly'`, `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`) and wraps the workspace in [`MapsErrorBoundary`](src/components/MapsErrorBoundary.tsx) and `<MapsLibraryLoader>`.
- [`src/services/placesService.ts`](src/services/placesService.ts): Runs live NYC `Place.searchByText` queries on load and deterministically classifies real Places into `Flagship Store`, `Express Kiosk`, and `24/7 ATM` with live `rating`, `userRatingCount`, and `regularOpeningHours.weekdayDescriptions`.
- [`src/services/routesService.ts`](src/services/routesService.ts): Calls `RouteMatrix.computeRouteMatrix` for all candidate branches and `Route.computeRoutes` for the active branch route polyline.
- [`src/components/OriginSearchBox.tsx`](src/components/OriginSearchBox.tsx): Implements NYC-biased `AutocompleteSuggestion.fetchAutocompleteSuggestions` + `AutocompleteSessionToken` + `Place.fetchFields` with `Geocoder` Enter-key fallback.
- [`src/components/StoreMap.tsx`](src/components/StoreMap.tsx): Mounts `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>`, manages custom `AdvancedMarkerElement` pins and `@googlemaps/markerclusterer` (`SuperClusterAlgorithm`), renders `Route.createPolylines()`, and opens safe DOM-constructed `InfoWindow` popups.

```tsx
<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={LIBRARIES} fallback={<WorkspaceLoadingFallback />}>
    <gmp-map
      ref={mapRef}
      center={INITIAL_MAP_CENTER}
      zoom={INITIAL_MAP_ZOOM}
      mapId="DEMO_MAP_ID"
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Other Standalone Framework Samples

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

- **Usage & Billing:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account. Restrict your API keys by HTTP referrer and API scope via [Google Cloud API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Terms of Service:** Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable Regional and [Acceptable Use Policies](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
