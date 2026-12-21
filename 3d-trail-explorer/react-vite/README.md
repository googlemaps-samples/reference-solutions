# Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route — React 19 + Vite + TypeScript (`@googlemaps/react`, `Map3DElement`, `Polyline3DElement`, `Marker3DInteractiveElement`, `PlaceAutocompleteElement`, `ElevationService`)

An interactive 3D trail explorer and guided camera tour set in Lake Tahoe, with standalone implementations in 8 web frameworks. Use it as a starting point to let visitors inspect realistic terrain, follow a hiking route, and move through a guided set of viewpoints.

## Highlights

- Explore photorealistic 3D terrain (`<gmp-map-3d>`) with a highlighted bright-red `rgb(255, 0, 0)` extruded hiking route (`<gmp-polyline-3d>`) and clickable trailhead and viewpoint markers (`<gmp-marker-3d-interactive>` + `PinElement`).
- Step through 5 guided tour stops (`1. Emerald Bay Overview` through `5. Tahoe Summit Panorama`) or turn on Auto-Play to move smoothly across scenic overlooks using `Map3DElement.flyCameraTo()`.
- Inspect an interactive SVG elevation chart sampled live via `ElevationService.getElevationAlongPath()` with trail distance, minimum and maximum altitude, and total climb and descent.
- Search for any Lake Tahoe landmark with `<gmp-place-autocomplete>` (`gmp-select`) or `Place.searchByText()` to fly the 3D camera directly to the destination and view live place details and point elevation.

## Google Maps Platform Products & Classes Used

- **Maps JavaScript API (Photorealistic 3D Maps):** [`Map3DElement`](https://developers.google.com/maps/documentation/javascript/reference/3d-map?utm_campaign=gmp_git_agentsamples_v1.0.0), [`Polyline3DElement`](https://developers.google.com/maps/documentation/javascript/reference/3d-map-draw?utm_campaign=gmp_git_agentsamples_v1.0.0), [`Marker3DInteractiveElement`](https://developers.google.com/maps/documentation/javascript/reference/3d-map-draw?utm_campaign=gmp_git_agentsamples_v1.0.0), [`PopoverElement`](https://developers.google.com/maps/documentation/javascript/reference/3d-map-draw?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Maps JavaScript API (Marker Library):** [`PinElement`](https://developers.google.com/maps/documentation/javascript/reference/advanced-markers?utm_campaign=gmp_git_agentsamples_v1.0.0) (with `glyphText`)
- **Elevation API:** [`ElevationService.getElevationAlongPath()` & `getElevationForLocations()`](https://developers.google.com/maps/documentation/javascript/elevation?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New):** [`PlaceAutocompleteElement`](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new?utm_campaign=gmp_git_agentsamples_v1.0.0), [`Place.searchByText()`](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0), [`Place.fetchFields()`](https://developers.google.com/maps/documentation/javascript/place-details?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Map Tiles API:** Photorealistic 3D Tiles rendered natively through the `maps3d` library (`mode="HYBRID"`)

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

#### Option A: Free Maps Demo Key (Zero-Billing Prototyping)
1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no credit card or billing setup required).
3. Accept the Maps Demo Project Terms when prompted and reveal your demo key.
4. Note: Maps Demo Keys are for prototyping only and have daily usage quotas.

#### Option B: Production Google Cloud API Key
1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Map Tiles API**, **Places API (New)**, and **Elevation API**.
3. Restrict the key by HTTP referrer and allowed APIs following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and set `VITE_GOOGLE_MAPS_API_KEY`:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
VITE_GOOGLE_MAPS_API_KEY=your_actual_api_key_here
```

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npm run dev
```

For production preview on `127.0.0.1`:

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture & Core Implementation

This implementation uses **React 19** with **`@googlemaps/react`** (`<MapsSetup>`, `<MapsLibraryLoader>`, and `useMapsLibrary`) to render native `<gmp-*>` custom elements cleanly in uncontrolled mode:

- **Root Loader Configuration ([`src/App.tsx`](src/App.tsx)):** Renders a self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` and wraps `<TrailExplorerView />` in `<MapsErrorBoundary>` + `<MapsLibraryLoader libraries={REQUIRED_LIBRARIES}>`.
- **3D Scene & Camera Choreography ([`src/components/TrailExplorerView.tsx`](src/components/TrailExplorerView.tsx)):** Renders `<gmp-map-3d mode="HYBRID">` with `internalUsageAttributionIds={ATTRIBUTION_IDS}`, an extruded red `rgb(255, 0, 0)` `<gmp-polyline-3d>`, 5 interactive `<gmp-marker-3d-interactive>` stops, a `<gmp-popover>` for searched places, and imperative `flyCameraTo()` transitions.
- **Interactive 3D Markers ([`src/components/ViewpointMarker3D.tsx`](src/components/ViewpointMarker3D.tsx)):** Slots a modern `PinElement` (using `glyphText`) directly into `<gmp-marker-3d-interactive>` via `replaceChildren()`.
- **Elevation Profile ([`src/components/ElevationProfilePanel.tsx`](src/components/ElevationProfilePanel.tsx)):** Computes trail distance, min/max altitude, and climb/descent from `ElevationService.getElevationAlongPath()` and synchronizes chart hover/click events with the 3D camera.
- **Places Search ([`src/components/LandmarkSearchBar.tsx`](src/components/LandmarkSearchBar.tsx)):** Combines `<gmp-place-autocomplete>` (`ongmp-select`) and `Place.searchByText()` with targeted field masks.

```tsx
<gmp-map-3d
  ref={mapRef}
  mode="HYBRID"
  center={INITIAL_MAP_CENTER}
  range={INITIAL_CAMERA_VIEW.range}
  tilt={INITIAL_CAMERA_VIEW.tilt}
  heading={INITIAL_CAMERA_VIEW.heading}
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  ongmp-headingchange={syncTelemetry}
  ongmp-tiltchange={syncTelemetry}
  ongmp-rangechange={syncTelemetry}
>
  <gmp-polyline-3d
    path={TRAIL_POLYLINE_PATH}
    strokeColor="rgb(255, 0, 0)"
    strokeWidth={8}
    altitudeMode="RELATIVE_TO_GROUND"
    extruded
  />
</gmp-map-3d>
```

## Key Files

- [`src/App.tsx`](src/App.tsx) — Root `<MapsSetup>`, `<MapsErrorBoundary>`, and `<MapsLibraryLoader>` setup
- [`src/components/TrailExplorerView.tsx`](src/components/TrailExplorerView.tsx) — 3D map, trail polyline, markers, camera tour, and Elevation/Places orchestration
- [`src/components/ViewpointMarker3D.tsx`](src/components/ViewpointMarker3D.tsx) — Interactive `<gmp-marker-3d-interactive>` with modern `PinElement`
- [`src/components/LandmarkSearchBar.tsx`](src/components/LandmarkSearchBar.tsx) — `<gmp-place-autocomplete>` (`gmp-select`) + `Place.searchByText()` search bar
- [`src/components/ChapterTourPanel.tsx`](src/components/ChapterTourPanel.tsx) — Guided 5-stop tour presets and Auto-Play toggle
- [`src/components/SelectedViewpointCard.tsx`](src/components/SelectedViewpointCard.tsx) — Live Places & Elevation detail card
- [`src/components/ElevationProfilePanel.tsx`](src/components/ElevationProfilePanel.tsx) — Interactive SVG elevation chart and trail metrics
- [`src/data/trailData.ts`](src/data/trailData.ts) — Lake Tahoe waypoints, tour camera presets, and elevation/distance utilities
- [`.env.example`](.env.example) — Environment variable template (`VITE_GOOGLE_MAPS_API_KEY`)

## Terms of Service & Licensing

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond prototyping or Demo Key limits.
- **Terms of Service:** Use of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) and [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`). This license covers only the Google-sourced snippets, not the full generated project output. Review and test all code to ensure security and compliance with relevant Terms of Service.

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

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
