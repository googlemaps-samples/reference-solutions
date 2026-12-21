# Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics — React 19 + Vite + TypeScript (@googlemaps/react)

Built with **React 19**, **Vite**, **TypeScript**, and **`@googlemaps/react`** using modern Google Maps Platform Web Components and JS SDK libraries (`<gmp-map>`, `<gmp-place-autocomplete>`, `AdvancedMarkerElement`, `PinElement`, `Place.searchByText`, `ElevationService`, and `google.maps.Data`).

A spatial analytics workbench for exploring infrastructure districts and sensor data in New York City, with standalone implementations in 9 web frameworks. Use it as a starting point for mapping tools where analysts filter dense point datasets and compare regional metrics.

## Highlights

- Switch between `roadmap`, `satellite`, `hybrid`, and `terrain` basemaps.
- Inspect GeoJSON district boundary overlays styled by capacity metrics, and select a district on the map or directory to smoothly zoom (`fitBounds`) and view its summary analytics.
- Visualize 2,400 infrastructure sensor points as toggleable `ScatterplotLayer` or `HexagonLayer` overlays via `@deck.gl/google-maps` `GoogleMapsOverlay` (with automatic WebGL2 detection and a 2D Canvas fallback when GPU acceleration is unavailable).
- Draw a custom study zone on the map with Terra Draw (`terra-draw` + `terra-draw-google-maps-adapter`) to filter sensors inside that polygon, compute area/capacity summary metrics, and inspect terrain elevation via `ElevationService`.
- Jump to NYC addresses via `<gmp-place-autocomplete>` (`gmp-select`) and explore live NYC civic transit hubs fetched via Places API (New) `Place.searchByText` rendered with `AdvancedMarkerElement`.

## Prerequisites & Setup

1. **Install dependencies:**

   ```bash
   npm install --no-audit --no-fund
   ```

2. **Configure your Google Maps API key in `.env.local`:**

   ```bash
   cp .env.example .env.local
   ```

   **Option A — Free Maps Demo Key (Prototyping, No Credit Card Required):**
   1. Open [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) and sign in with your Google account.
   2. Accept the Maps Demo Project Terms and generate your key.
   3. Set `VITE_GOOGLE_MAPS_API_KEY=<your_key>` inside `.env.local`.
   *(Note: The Maps Demo Key has a daily quota limit and is intended for prototyping, not production.)*

   **Option B — Production Google Cloud Key:**
   Create and restrict an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) with HTTP referrer and API restrictions ([Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)), enabling:
   - [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
   - [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
   - [Elevation API](https://developers.google.com/maps/documentation/elevation/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

3. **Run development, typecheck, and production preview:**

   ```bash
   npm run dev
   npx tsc --noEmit
   npm run build
   npx vite preview --host 127.0.0.1 --port 4173 --strictPort
   ```

## Architecture Summary

- **Root Loader (`src/App.tsx`):** Configures `<MapsSetup options={MAPS_OPTIONS} />` as a self-closing sibling with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, then wraps the workbench inside `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={['core', 'maps', 'marker', 'places', 'elevation']}>`.
- **Map & Layers (`src/components/SpatialMapView.tsx`):** Mounts `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` and attaches an isolated `google.maps.Data` layer for GeoJSON districts, `@deck.gl/google-maps` `GoogleMapsOverlay` (`ScatterplotLayer` / `HexagonLayer`), `TerraDraw` (`TerraDrawGoogleMapsAdapter`), and `AdvancedMarkerElement` civic hubs.
- **Spatial Analytics & Geometry (`src/utils/spatial.ts`, `src/data/nycSpatialData.ts`):** Pure TypeScript ray-casting point-in-polygon filtering and spherical polygon area computation across 2,400 NYC sensor points.

```tsx
const MAPS_OPTIONS = {
  key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
  v: 'weekly',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};
const LIBRARIES: LibraryName[] = ['core', 'maps', 'marker', 'places', 'elevation'];
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={LIBRARIES}>
    <gmp-map
      mapId="DEMO_MAP_ID"
      center={INITIAL_CENTER}
      zoom={12}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
    />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Key Implementation Files

- [src/App.tsx](src/App.tsx) — Loader setup, Places & Elevation API integration, and spatial filtering state
- [src/components/SpatialMapView.tsx](src/components/SpatialMapView.tsx) — `<gmp-map>`, GeoJSON Data layer, deck.gl overlay, Terra Draw, and Advanced Markers
- [src/components/WorkbenchHeader.tsx](src/components/WorkbenchHeader.tsx) — Top toolbar with `<gmp-place-autocomplete>`, basemap switcher, and deck.gl/GeoJSON toggles
- [src/components/AnalyticsSidebar.tsx](src/components/AnalyticsSidebar.tsx) — Zone KPIs, Elevation sparkline inspector, NYC district directory, and live Places list
- [src/utils/spatial.ts](src/utils/spatial.ts) — Point-in-polygon filtering, geodesic area calculation, and WebGL2 check
- [src/data/nycSpatialData.ts](src/data/nycSpatialData.ts) — NYC GeoJSON district boundaries and deterministic 2,400-sensor dataset

## Compliance & Licensing

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond prototyping with a Maps Demo Key.
- **Terms of Service:** Use of this application and its Google Maps Platform integrations is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) restrictions.
- **License Scope:** Any Google-sourced code snippets in this sample are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

## Standalone Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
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
