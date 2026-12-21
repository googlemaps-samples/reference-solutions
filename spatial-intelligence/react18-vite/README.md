# Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place.searchByText`, `ElevationService`)

A spatial analytics workbench for exploring infrastructure districts and sensor data in New York City, built as a standalone **React 18 + Vite + TypeScript** application powered by [`@vis.gl/react-google-maps`](https://visgl.github.io/react-google-maps/), `@deck.gl/google-maps`, `terra-draw`, and modern Google Maps Platform libraries.

## Highlights

- Switch between `roadmap`, `satellite`, `hybrid`, and `terrain` basemaps.
- Inspect NYC GeoJSON district boundary overlays styled by capacity metrics, and select a district to smoothly zoom (`fitBounds`) and view its summary analytics.
- Visualize 2,400 infrastructure sensor points as toggleable WebGL-accelerated `ScatterplotLayer` or `HexagonLayer` overlays via `GoogleMapsOverlay` (with a zero-error 2D Canvas `OverlayView` fallback in non-WebGL2 environments).
- Draw and edit a custom study zone polygon on the map via Terra Draw (`terra-draw` + `terra-draw-google-maps-adapter`) to dynamically filter sensors inside that area, recalculate summary metrics, and inspect terrain elevation via `ElevationService`.
- Jump to NYC landmarks via `PlaceAutocompleteElement` (`gmp-select`) and inspect live civic reference hubs fetched via `Place.searchByText()` and rendered with `<AdvancedMarker>` (`AdvancedMarkerElement`).

## Prerequisites & Setup

1. **Install dependencies:**

   ```bash
   npm install --no-audit --no-fund
   ```

2. **Obtain a Google Maps Platform API Key:**
   - **Quickstart (Free Maps Demo Key — No Credit Card Needed):**
     1. Visit the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
     2. Sign in with a Google account and accept the Maps Demo Project Terms.
     3. Generate and copy your demo key (subject to daily quota limits; for prototyping only).
   - **Production Key:** Create a key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Elevation API**, and restrict the key by HTTP referrer and API scope per [Google Maps API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

3. **Configure environment variables:**

   ```bash
   cp .env.example .env.local
   # Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-api-key>
   ```

4. **Run locally or verify production build:**

   ```bash
   npm run dev
   npx tsc --noEmit
   npm run build
   npx vite preview --host 127.0.0.1 --port 4173 --strictPort
   ```

## Architecture Summary

The workbench boots `<APIProvider>` from `@vis.gl/react-google-maps` in React 18 and renders a viewport-locked (`100vh`) split-screen layout with a 380px analytical sidebar and an explicitly sized `<Map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`):

```tsx
<APIProvider
  apiKey={rawApiKey}
  version="weekly"
  language="en"
  region="US"
  libraries={['places', 'elevation', 'marker']}
>
  <VisGlMap
    id="nyc-gis-map"
    defaultCenter={{ lat: 40.73061, lng: -73.98661 }}
    defaultZoom={12}
    mapId="DEMO_MAP_ID"
    mapTypeId={basemapType}
    internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
  >
    <DistrictGeoJsonLayer ... />
    <DeckGlSensorOverlay ... />
    <TerraDrawController ... />
    <CivicPlaceMarkers ... />
    <ElevationSamplerEffect ... />
  </VisGlMap>
</APIProvider>
```

### Key Implementation Files

- [package.json](./package.json) — Pinned React 18 dependencies, `@vis.gl/react-google-maps`, `@deck.gl/*`, `terra-draw`, and TypeScript/Vite toolchain.
- [vite.config.ts](./vite.config.ts) — Vite configuration bound to `127.0.0.1` with security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`).
- [src/App.tsx](./src/App.tsx) — Split-screen GIS workbench state orchestration, zone KPIs, basemap switcher, and map viewport bindings.
- [src/components/DistrictGeoJsonLayer.tsx](./src/components/DistrictGeoJsonLayer.tsx) — NYC district boundary GeoJSON polygons styled by capacity utilization via `map.data`.
- [src/components/DeckGlSensorOverlay.tsx](./src/components/DeckGlSensorOverlay.tsx) — WebGL2-checked `GoogleMapsOverlay` (`ScatterplotLayer` / `HexagonLayer`) for 2,400 sensors with a 2D Canvas `OverlayView` fallback.
- [src/components/TerraDrawController.tsx](./src/components/TerraDrawController.tsx) — Interactive polygon drawing/editing toolbar using `TerraDraw` and `TerraDrawGoogleMapsAdapter` (`isolatedData: true`).
- [src/components/PlaceAutocompleteJumper.tsx](./src/components/PlaceAutocompleteJumper.tsx) — Imperatively mounted `PlaceAutocompleteElement` listening to `gmp-select`.
- [src/components/CivicPlaceMarkers.tsx](./src/components/CivicPlaceMarkers.tsx) — Live NYC civic hubs queried via `Place.searchByText()` and rendered via `<AdvancedMarker>` and `<InfoWindow>`.
- [src/components/ElevationSamplerEffect.tsx](./src/components/ElevationSamplerEffect.tsx) — Terrain elevation sampling via `ElevationService.getElevationForLocations()`.
- [src/utils/geometry.ts](./src/utils/geometry.ts) — Ray-casting point-in-polygon filtering, geodesic area calculation, and boundary sampling utilities.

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

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform APIs in this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)). Usage may incur billing charges when using a standard Google Cloud billing account.
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0); this license covers only Google-sourced snippets, not the full project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
