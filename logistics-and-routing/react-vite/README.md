# Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard — React 19 + Vite + TypeScript (`@googlemaps/react`)

A standalone Dallas fleet telematics, road-snapped GPS inspection, and multi-stop dispatch dashboard built with **React 19, Vite, TypeScript, and `@googlemaps/react`** using zero-deprecation Google Maps Platform web components and modern SDK classes (`<gmp-map>`, `<gmp-advanced-marker>`, `<gmp-place-autocomplete>`, `Place.searchByText`, `Route.computeRoutes`, `RouteMatrix.computeRouteMatrix`, `TrafficLayer`, `Polyline`, `spherical.computeDistanceBetween`, and Roads API `v1/snapToRoads`).

## Key Capabilities

- **Streamlined Vector Map & Status-Coded Fleet Markers**: Uses `<gmp-map>` with `mapId="DEMO_MAP_ID"`, `clickableIcons: false` to de-emphasize tourist POIs, optional `TrafficLayer`, and `<gmp-advanced-marker>` pins coded by status (`En Route`, `Delayed`, `Idle`) with interactive status filters and safe DOM `InfoWindow` popups.
- **Raw GPS Trace vs. Roads API Road-Snapped Path**: Proxies noisy vehicle GPS breadcrumbs through a local Vite server/preview middleware (`/api/roads/snap`) to Google Maps Platform Roads API (`https://roads.googleapis.com/v1/snapToRoads`), visualizing raw dashed traces vs. solid road-snapped geometry and computing mean snap offset (`spherical.computeDistanceBetween`).
- **Live Dallas Logistics Hub Discovery & Autocomplete**: Uses `Place.searchByText` on load to discover real Dallas distribution hubs and `<gmp-place-autocomplete>` (`ongmp-select`) to add custom hubs/addresses.
- **Multi-Stop Corridor Dispatch & Route Matrix**: Computes optimized multi-stop dispatch loops (`Route.computeRoutes` with `optimizeWaypointOrder`) and depot-to-hub travel matrices (`RouteMatrix.computeRouteMatrix`, with clean pairwise `Route.computeRoutes` fallback when using keys that exclude Route Matrix).

## Quickstart & Setup

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Maps Demo Key (Prototyping, no credit card required):**
1. Open [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key. *(Note: Demo Keys have daily quota limits, are not for production, and exclude `computeRouteMatrix` and server-side Roads API; the app automatically handles Demo Key limits cleanly.)*

**Option B — Google Cloud Console API Key (Full Capabilities & Production):**
1. Create a key in [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Roads API**.
3. Follow [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) to apply HTTP referrer and API restrictions.

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run dev
```

For production build & preview:

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- [App Entry (`src/App.tsx`)](src/App.tsx): Renders a self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` alongside `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={LIBRARIES}>`.
- [Dispatch Console (`src/components/TelematicsDashboard.tsx`)](src/components/TelematicsDashboard.tsx): Uses `useMapsLibrary()` for `core`, `maps`, `places`, `routes`, and `geometry`; renders `<gmp-map>`, `<gmp-place-autocomplete>`, `<gmp-advanced-marker>` vehicles/hubs, and manages `TrafficLayer`, `Polyline`, and `InfoWindow` instances.
- [Vite Roads API Proxy (`vite.config.ts`)](vite.config.ts): Exposes `POST /api/roads/snap` in both `configureServer` and `configurePreviewServer` so `roads.googleapis.com/v1/snapToRoads` is never called directly from browser `fetch()` (avoiding CORS and adding `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0`).

### Core `@googlemaps/react` Initialization Snippet

```tsx
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const INITIAL_CENTER = { lat: 32.7767, lng: -96.797 };

<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={LIBRARIES}>
    <gmp-map
      center={INITIAL_CENTER}
      zoom={12}
      mapId="DEMO_MAP_ID"
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={{ width: '100%', height: '100%' }}
    />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Google Maps Platform Products Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`<gmp-map>`, `<gmp-advanced-marker>`, `InfoWindow`, `Polyline`, `TrafficLayer`, `geometry.spherical`)
- [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Place.searchByText`, `<gmp-place-autocomplete>`)
- [Routes API](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes`, `RouteMatrix.computeRouteMatrix`)
- [Roads API](https://developers.google.com/maps/documentation/roads/snap?utm_campaign=gmp_git_agentsamples_v1.0.0) (`v1/snapToRoads` via local `/api/roads/snap` proxy)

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

## Compliance & License Notice

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud billing account.
- Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Roads API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
