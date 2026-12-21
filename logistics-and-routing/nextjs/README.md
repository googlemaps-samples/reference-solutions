# Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard — Next.js App Router + TypeScript (`@googlemaps/react` + Route Handlers) using `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Places API (New)`, `Roads API`, and `Routes API`

A fleet telematics and multi-stop dispatch dashboard set in Dallas, with standalone implementations in 8 web frameworks. Use it as a starting point for logistics tools that track vehicle status, clean up GPS traces, and plan hub-to-stop routes.

## Key Capabilities

- **Streamlined Fleet Map & Status Filtering:** Renders active Dallas fleet vehicles (`En Route`, `Delayed`, `Idle`) via `<gmp-map>` (`mapId="DEMO_MAP_ID"`, `clickableIcons: false`), status-coded `<gmp-advanced-marker>` badges, interactive `InfoWindow` popups, and an optional live `TrafficLayer` toggle.
- **Roads API GPS Trace Snapping:** Compares noisy raw GPS breadcrumb coordinates (dashed coral trace) against road-aligned, interpolated geometry (solid cyan path) via `POST /api/roads/snap` (`roads.googleapis.com/v1/snapToRoads`), reporting point counts, unique road segment Place IDs, and mean snap offset.
- **Live Dallas Hub Discovery & Autocomplete:** Discovers real Dallas logistics hubs at runtime via `POST /api/places/search` (`places.googleapis.com/v1/places:searchText`) and allows dispatchers to add or jump to facilities with `<gmp-place-autocomplete>` (`gmp-select`).
- **Multi-Stop Dispatch & Route Matrix:** Calculates traffic-aware multi-stop corridor routes (with optional `optimizeWaypointOrder`) via `POST /api/routes/compute` (`routes.googleapis.com/directions/v2:computeRoutes`) and hub-to-stop ETA/distance matrices via `POST /api/routes/matrix` (`routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`), decoding polylines with the Maps JS `geometry` library.

## Quickstart Setup

### 1. Obtain a Google Maps Platform API Key

#### Option A: Free Maps Demo Key (Fastest for Prototyping, No Credit Card Required)

1. Open the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing card required).
3. Accept the Maps Demo Project Terms when prompted and generate your Demo Key.
4. Copy the key for the next step. *(Note: The Demo Key has a daily quota limit, is not for production, and covers Maps JavaScript API, Places API, and Routes API `computeRoutes`. For Roads API `snapToRoads` and Routes API `computeRouteMatrix`, use a Google Cloud key below.)*

#### Option B: Google Cloud Project API Key (Full Feature Set & Production)

1. Provision an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable these APIs on your project:
   - [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
   - [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
   - [Roads API](https://developers.google.com/maps/documentation/roads/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
   - [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
3. Restrict your API key (HTTP referrers for browser keys; IP/API restrictions for server keys) following the [API Key Restrictions guide](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Maps API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

## Architecture Summary

This Next.js App Router application uses React 19 native custom element bindings from `@googlemaps/react` on the client and Backend-for-Frontend (BFF) Route Handlers on the server to prevent CORS errors and keep REST credentials server-side:

- **Runtime Setup ([`app/layout.tsx`](app/layout.tsx)):** Uses `export const dynamic = 'force-dynamic'` and self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` so API keys are read at runtime and never baked into static build artifacts.
- **Interactive Map & Controls ([`components/DispatchMapCanvas.tsx`](components/DispatchMapCanvas.tsx), [`components/HubAutocomplete.tsx`](components/HubAutocomplete.tsx)):** Wrapped in `<MapsErrorBoundary>` and `<MapsLibraryLoader>` loading `['core', 'maps', 'marker', 'places', 'routes', 'geometry']` with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`.
- **Server-Side BFF Proxies (`app/api/*`):**
  - [`app/api/places/search/route.ts`](app/api/places/search/route.ts) → `places.googleapis.com/v1/places:searchText`
  - [`app/api/roads/snap/route.ts`](app/api/roads/snap/route.ts) → `roads.googleapis.com/v1/snapToRoads`
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) → `routes.googleapis.com/directions/v2:computeRoutes`
  - [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) → `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`

### Core Implementation Snippet

```tsx
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

<gmp-map
  ref={mapRef}
  mapId="DEMO_MAP_ID"
  center={DALLAS_CENTER}
  zoom={12}
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={{ width: '100%', height: '100%', display: 'block' }}
>
  {vehicles.map((vehicle) => (
    <gmp-advanced-marker
      key={vehicle.id}
      position={vehicle.position}
      title={vehicle.callSign}
      gmpClickable
    />
  ))}
</gmp-map>
```

## Google Maps Platform Samples in This Solution

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/) *(current implementation)*
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & Licensing

- **Billing & Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account. Always configure [API key restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) before deploying.
- **Terms of Service:** Use of this application and Google Maps Platform APIs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and prohibited territory restrictions.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0?utm_campaign=gmp_git_agentsamples_v1.0.0). This license covers only the Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Roads API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
