# Lake Tahoe 3D Trail Explorer — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (`React 18 + Vite + TypeScript (@vis.gl/react-google-maps)`)

An interactive 3D trail explorer and guided camera tour set in Lake Tahoe, with standalone implementations in 8 web frameworks. Use it as a starting point to let visitors inspect realistic terrain, follow a hiking route, and move through a guided set of viewpoints.

Built with **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`** (`@vis.gl/react-google-maps/3d`) powered by modern Google Maps Platform Web Components and APIs: `Map3DElement` (`<gmp-map-3d>`), `Polyline3DElement`, `Marker3DInteractiveElement`, `PopoverElement`, `PinElement`, `PlaceAutocompleteElement`, `Place` (Places API New), and `ElevationService`.

## Highlights

- Explore photorealistic 3D terrain with a highlighted hiking route (`rgb(255, 0, 0)`) and clickable trailhead and viewpoint markers.
- Step through guided tour stops or turn on auto-play to move smoothly across scenic overlooks using `flyCameraTo` and `flyCameraAround`.
- Check an interactive elevation chart with trail distance, minimum and maximum altitude, and total climb and descent sampled live via `ElevationService.getElevationAlongPath`.
- Search for any landmark via `PlaceAutocompleteElement` and `Place.searchByText` to jump straight to it and view live place details.

## Google Maps Platform Products & Documentation

- [Maps JavaScript API — Photorealistic 3D Maps](https://developers.google.com/maps/documentation/javascript/3d-maps-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Maps JavaScript API — Marker Library (`PinElement`)](https://developers.google.com/maps/documentation/javascript/advanced-markers/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Elevation API (`ElevationService`)](https://developers.google.com/maps/documentation/javascript/elevation?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Places API (New) — Place Autocomplete & Text Search](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Map Tiles API — Photorealistic 3D Tiles](https://developers.google.com/maps/documentation/tile/3d-tiles-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Prerequisites & API Key Setup

1. **Node.js 18+** and **npm**
2. A Google Maps Platform API key:
   - **Option A — Free Zero-Billing Prototyping Key:** Generate a [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (no credit card or billing required, subject to daily quota resets and prototyping limits).
   - **Option B — Google Cloud Project Key:** Create an API key in [Google Cloud Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Map Tiles API**, **Places API (New)**, and **Elevation API**, and apply HTTP referrer & API restrictions per [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Quick Start

```bash
npm install
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>
npm run dev
```

Other available scripts:

```bash
npm run typecheck   # Run strict TypeScript check (tsc --noEmit)
npm run build       # Typecheck and bundle production assets into dist/
npm run preview     # Preview production build on http://127.0.0.1:4173
```

## Architecture & Core Implementation

- [src/App.tsx](./src/App.tsx) wraps the workspace in `<APIProvider>` loading `['maps3d', 'marker', 'places', 'elevation']`, fetches the live path elevation profile via `ElevationService.getElevationAlongPath`, runs the initial `Place.searchByText` query for `Emerald Bay State Park, Lake Tahoe`, and orchestrates `flyCameraTo` / `flyCameraAround` transitions.
- [src/components/TrailMap3D.tsx](./src/components/TrailMap3D.tsx) renders `<Map3D>` with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `<Polyline3D>` in bright red (`rgb(255, 0, 0)`), interactive `<Marker3D>` pins with `<Pin glyphText={...} />`, and `<Popover>` cards.
- [src/components/HeaderBar.tsx](./src/components/HeaderBar.tsx) imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` and listens to the modern `gmp-select` event (`event.placePrediction.toPlace()` -> `place.fetchFields()`), alongside a quick Text Search bar.
- [src/components/ElevationProfileChart.tsx](./src/components/ElevationProfileChart.tsx) renders the interactive SVG elevation profile and climb/descent summary tiles.
- [src/components/ChapterTourPanel.tsx](./src/components/ChapterTourPanel.tsx) provides the 5 guided camera chapter presets, Auto-Play tour toggle, Orbit View, and Hybrid/Satellite 3D mode switch.

```tsx
<APIProvider
  apiKey={API_KEY}
  libraries={['maps3d', 'marker', 'places', 'elevation']}
  version="weekly"
>
  <Map3D
    ref={map3dRef}
    internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
    mode={mapMode}
    defaultCenter={INITIAL_CAMERA.center}
    defaultRange={INITIAL_CAMERA.range}
    defaultTilt={INITIAL_CAMERA.tilt}
    defaultHeading={INITIAL_CAMERA.heading}
  >
    <Polyline3D
      path={TRAIL_3D_PATH}
      strokeColor="rgb(255, 0, 0)"
      strokeWidth={8}
      altitudeMode="RELATIVE_TO_GROUND"
      extruded={true}
      drawsOccludedSegments={true}
    />
  </Map3D>
</APIProvider>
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

## Terms of Service & Licensing

- Usage of Google Maps Platform products and services is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and may incur charges against your Google Cloud billing account.
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0).

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
