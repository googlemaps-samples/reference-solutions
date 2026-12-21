# Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`)

A standalone Dallas fleet telematics, road-snapping, and multi-stop dispatch dashboard built with **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`**, powered by modern zero-deprecation Google Maps Platform APIs: **`AdvancedMarker`** / **`Pin`** (`AdvancedMarkerElement` / `PinElement`), **`PlaceAutocompleteElement`**, **`Place.searchByText`**, **`Route.computeRoutes`**, **`RouteMatrix.computeRouteMatrix`**, **`TrafficLayer`**, **Roads API (`v1/snapToRoads`)**, and the **Maps JavaScript Geometry Library** (`spherical.computeDistanceBetween`, `encoding.decodePath`).

## Key Capabilities

- **Live Fleet Telemetry & Vector Map:** Displays active Dallas fleet units (`En Route`, `Delayed`, `Idle`) using status-coded `AdvancedMarker` + `Pin` components on a clean vector map (`mapId="DEMO_MAP_ID"`, `clickableIcons={false}`) with optional `TrafficLayer` overlay and anchored `InfoWindow` inspection.
- **Noisy GPS Trace vs. Roads API Snapping:** Captures raw vehicle GPS breadcrumbs (dashed red `Polyline`) and snaps them to Dallas road corridors via a server-side Vite middleware proxy (`/api/roads/snap` -> `roads.googleapis.com/v1/snapToRoads?interpolate=true`), computing distinct road segment Place IDs and mean snap offset distance in meters.
- **Live Dallas Hub Discovery & Search:** Discovers Dallas distribution centers and logistics hubs at runtime via Places API (New) `Place.searchByText` and supports interactive hub search via an imperatively mounted `PlaceAutocompleteElement` (`gmp-select` -> `toPlace().fetchFields()`).
- **Multi-Stop Dispatch & Route Matrix:** Computes traffic-aware multi-stop corridor routes (`Route.computeRoutes` with optional `optimizeWaypointOrder`) and hub-to-stop travel time/distance matrices (`RouteMatrix.computeRouteMatrix`) from a central Dallas depot.

## Prerequisites & Setup

1. **Install dependencies:**
   ```bash
   npm install --no-audit --no-fund
   ```
2. **Configure your Google Maps Platform API Key:**
   Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_MAPS_API_KEY`:
   ```bash
   cp .env.example .env.local
   ```
   - **Quick Prototyping (No Billing Required):** Mint a free zero-billing [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) by signing in with a Google account and accepting the Maps Demo Project Terms. *(Note: Maps Demo Keys have daily quota limits, support Maps JS API, Places API, and `computeRoutes`, and exclude `computeRouteMatrix` and Roads API.)*
   - **Full Feature Set (Production / Cloud Project):** Create an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) and enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Roads API**. Restrict your key following [API Key Security Best Practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
3. **Run development server, typecheck, and production preview:**
   ```bash
   npm run dev
   npx tsc --noEmit
   npm run build
   npx vite preview --host 127.0.0.1 --port 4173 --strictPort
   ```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Wraps the application in `<APIProvider>` loading `core`, `maps`, `marker`, `places`, `routes`, and `geometry`, coordinates StrictMode-safe hub discovery, vehicle status filtering, Roads API trace snapping, and multi-stop dispatch calculation.
- **[`src/components/FleetMapCanvas.tsx`](src/components/FleetMapCanvas.tsx):** Renders `<Map>` (aliased as `GoogleMap` to avoid shadowing `window.Map`) with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `mapId="DEMO_MAP_ID"`, `clickableIcons={false}`, status-coded `<AdvancedMarker>`/`<Pin>` markers, raw vs. road-snapped `<Polyline>` overlays, `TrafficLayer`, and anchored `<InfoWindow>` popups.
- **[`src/components/PlaceAutocompleteInput.tsx`](src/components/PlaceAutocompleteInput.tsx):** Imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` for React 18 compatibility and listens to `gmp-select`.
- **[`src/services/gmpLogisticsService.ts`](src/services/gmpLogisticsService.ts):** Integrates `Place.searchByText`, `Route.computeRoutes`, `RouteMatrix.computeRouteMatrix`, `geometry.spherical` / `geometry.encoding.decodePath`, and the `/api/roads/snap` proxy endpoint.
- **[`server/gmpProxy.ts`](server/gmpProxy.ts) & [`vite.config.ts`](vite.config.ts):** Exposes server-side BFF middleware routes (`/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`, `/api/places/search`) for both `vite dev` and `vite preview`, injecting `X-Goog-Maps-Solution-ID: gmp_git_agentsamples_v1.0.0` and security headers.

### Core Implementation Snippet

```tsx
const request: google.maps.routes.ComputeRoutesRequest = {
  origin: depot.location,
  destination: finalStop.location,
  intermediates: intermediateStops.map((stop) => ({ location: stop.location })),
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  optimizeWaypointOrder: hasIntermediates ? optimizeWaypointOrder : false,
  fields: ['path', 'legs', 'distanceMeters', 'durationMillis', 'optimizedIntermediateWaypointIndices'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
};
const { routes } = await routesLib.Route.computeRoutes(request);
```

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service:** Use of Google Maps Platform APIs and SDKs in this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)). Usage may incur costs against your Google Cloud billing account when using a billed project key.
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets and does not replace your responsibility to review and test the full application for security and Terms of Service compliance.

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

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Roads API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
