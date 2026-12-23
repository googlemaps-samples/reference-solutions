# SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components) — Map3DElement, Polyline3DElement, Marker3DInteractiveElement, PinElement, PlaceAutocompleteElement, Place & ElevationService — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route

An interactive 3D trail explorer and guided camera tour set in Lake Tahoe, with standalone implementations in 8 web frameworks. Use it as a starting point to let visitors inspect realistic terrain, follow a hiking route, and move through a guided set of viewpoints.

## Highlights

- Explore photorealistic 3D terrain with a highlighted hiking route and clickable trailhead and viewpoint markers.
- Step through guided tour stops or turn on auto-play to move smoothly across scenic overlooks.
- Check an interactive elevation chart with trail distance, minimum and maximum altitude, and total climb and descent.
- Search for any landmark to jump straight to it and view live place details.

## Google Maps Platform APIs & Classes Used

- **Maps JavaScript API (`maps3d`)**: [`Map3DElement`](https://developers.google.com/maps/documentation/javascript/reference/3d-map?utm_campaign=gmp_git_agentsamples_v1.0.0), `Polyline3DElement`, `Marker3DInteractiveElement`, `Marker3DElement`, `PopoverElement`, and `flyCameraTo()`
- **Maps JavaScript API (`marker`)**: `PinElement` (`glyphText`, `background`, `borderColor`, `glyphColor`)
- **Places API (New)**: `PlaceAutocompleteElement` (`gmp-select` event), `Place.searchByText`, `Place.fetchFields`, plus server BFF proxies to `places.googleapis.com/v1/places:searchText` and `places.googleapis.com/v1/places:autocomplete`
- **Elevation API**: `ElevationService.getElevationAlongPath` & `getElevationForLocations`, plus server BFF proxy to `maps.googleapis.com/maps/api/elevation/json`
- **Map Tiles API**: Photorealistic 3D Tiles rendered through `Map3DElement` (`HYBRID` / `SATELLITE` modes)

## Quickstart & Setup

### 1. Obtain a Google Maps API Key (Maps Demo Key for Zero-Billing Prototyping)

To prototype without setting up Cloud billing, obtain a free **Maps Demo Key**:

1. Open [Google Maps Platform Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account (no billing card requested) and accept the Maps Demo Project Terms.
3. Generate and copy your demo key.

For production workloads, create a restricted key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Map Tiles API**, **Places API (New)**, and **Elevation API**, and follow the [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) guides.

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and set your key:

```env
PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

### 3. Install, Typecheck, Build & Run

Requires **Node.js >= 22.0.0**.

```bash
npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local development with hot module reload:

```bash
npm run dev
```

## Architecture Summary

1. **Browser-Only 3D Map Initialization ([`src/lib/components/Map3DViewer.svelte`](src/lib/components/Map3DViewer.svelte))**: Uses Svelte 5 `onMount` so SSR never touches `window` or `document`. Configures `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) and mounts `Map3DElement` with `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`, an extruded red `rgb(255, 0, 0)` `Polyline3DElement`, interactive `Marker3DInteractiveElement` + `PinElement` stops, `PopoverElement` cards, and smooth `flyCameraTo()` chapter transitions.
2. **SvelteKit BFF Proxy Endpoints**:
   - [`src/routes/api/places/search/+server.ts`](src/routes/api/places/search/+server.ts) — `POST /api/places/search` proxying `places:searchText` with strict `X-Goog-FieldMask`
   - [`src/routes/api/places/autocomplete/+server.ts`](src/routes/api/places/autocomplete/+server.ts) — `POST /api/places/autocomplete` proxying `places:autocomplete`
   - [`src/routes/api/elevation/profile/+server.ts`](src/routes/api/elevation/profile/+server.ts) — `POST /api/elevation/profile` proxying the Elevation REST API for path profiles and point altitudes
   - [`src/lib/mapsClient.ts`](src/lib/mapsClient.ts) automatically falls back to client-side `Place.searchByText`, `AutocompleteSuggestion.fetchAutocompleteSuggestions`, and `ElevationService` if a browser-referrer-restricted API key is used.
3. **Interactive SVG Elevation Profile ([`src/lib/components/ElevationProfile.svelte`](src/lib/components/ElevationProfile.svelte))**: Computes trail distance, min/max altitude, and climb/descent metrics from live Elevation API samples and lets visitors hover or click any point along the chart to fly the 3D camera directly to that coordinate.

### Core Implementation Snippet

```ts
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

setOptions({
  key: apiKey,
  v: 'beta',
  libraries: ['maps3d', 'marker', 'places', 'elevation']
});

const [{ Map3DElement, Polyline3DElement, Marker3DInteractiveElement }, { PinElement }] =
  await Promise.all([importLibrary('maps3d'), importLibrary('marker')]);

const map3d = new Map3DElement({
  center: { lat: 38.9555, lng: -120.1055, altitude: 1930 },
  range: 3400,
  tilt: 64,
  heading: 312,
  mode: 'HYBRID',
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});

const trailPolyline = new Polyline3DElement({
  path: trailPath3D,
  strokeColor: 'rgb(255, 0, 0)',
  strokeWidth: 8,
  altitudeMode: 'RELATIVE_TO_GROUND',
  extruded: true
});
map3d.append(trailPolyline);
```

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & Licensing Notice

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond the free Maps Demo Key.
- Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and [EEA Maps Service Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output; review and test your deployment to ensure security and ToS compliance.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
