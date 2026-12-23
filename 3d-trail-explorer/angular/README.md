# Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route — Angular Standalone Components + TypeScript (@angular/google-maps) with `Map3DElement`, `Polyline3DElement`, `Marker3DInteractiveElement`, `ElevationService` & `PlaceAutocompleteElement`

An interactive 3D trail explorer and guided camera tour set in Lake Tahoe, with standalone implementations in 9 web frameworks. Use it as a starting point to let visitors inspect realistic terrain, follow a hiking route, and move through a guided set of viewpoints.

## Highlights

- Explore photorealistic 3D terrain (`<gmp-map-3d>` / `Map3DElement`) with a highlighted bright-red extruded 3D hiking route (`Polyline3DElement`) and clickable trailhead and viewpoint markers (`Marker3DInteractiveElement` + `PinElement` + `PopoverElement`).
- Step through guided tour stops (`1. Emerald Bay Overview` through `5. Tahoe Summit Panorama`) or turn on auto-play to move smoothly across scenic overlooks via `map3d.flyCameraTo()`.
- Check an interactive SVG elevation chart (`ElevationService.getElevationAlongPath`) with trail distance, minimum and maximum altitude, and total climb and descent—click any elevation point to focus the 3D camera.
- Search for any Lake Tahoe landmark (`PlaceAutocompleteElement` `gmp-select` and `Place.searchByText`) to jump straight to it and view live place details and terrain elevation.
- Includes a 2D Topo Map toggle powered by official `@angular/google-maps` (`GoogleMap`, `MapAdvancedMarker`, `MapPolyline`) with `mapId: 'DEMO_MAP_ID'`.

## Prerequisites & Setup

- **Node.js** `>= 22.0.0` and `npm`
- A **Google Maps Platform API Key**

### 1. Obtain a Google Maps API Key (Zero-Billing Maps Demo Key for Prototyping)

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing setup required for prototyping).
3. Accept the Maps Demo Project Terms when prompted and generate your key.
4. For production deployments, create and restrict an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) with HTTP referrer and API restrictions ([API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0)), and enable **Maps JavaScript API**, **Places API (New)**, **Elevation API**, and **Map Tiles API**.

> **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond the free prototyping tier or Maps Demo Key daily limits.

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in a WebGL2-capable browser.

## Architecture Summary

- **Dynamic API Loading (`src/app/services/maps-loader.service.ts`):** Uses `@googlemaps/js-api-loader` v2 (`setOptions` + `importLibrary`) reading `GOOGLE_MAPS_API_KEY` at runtime from `/env-config.js` served by [`serve-dist.mjs`](serve-dist.mjs) (strictly bound to `127.0.0.1`).
- **3D Scene & Guided Camera Tour (`src/app/app.component.ts`):** Mounts `<gmp-map-3d>` with `CUSTOM_ELEMENTS_SCHEMA` and `internalUsageAttributionIds = ['gmp_git_agentsamples_v1.0.0']`, renders the extruded red `rgb(255, 0, 0)` `Polyline3DElement` trail path, interactive `Marker3DInteractiveElement` pins with `PinElement` (`glyphText`) and `PopoverElement`, and smooth `flyCameraTo` transitions.
- **Interactive Elevation Chart (`src/app/components/elevation-profile/elevation-profile.component.ts`):** Samples 64 equidistant points via `ElevationService.getElevationAlongPath` and renders a reactive SVG elevation profile with distance, peak/base altitude, and cumulative ascent/descent metrics.
- **Places Search (`src/app/app.component.ts`):** Combines `PlaceAutocompleteElement` (`gmp-select` -> `placePrediction.toPlace()` -> `place.fetchFields()`) with `Place.searchByText()` seeded initially on `"Emerald Bay State Park, Lake Tahoe"`.

### Core 3D Trail & Camera Tour Snippet

```ts
const [{ Polyline3DElement, Marker3DInteractiveElement }, { PinElement }] = await Promise.all([
  importLibrary('maps3d'),
  importLibrary('marker'),
]);

map3d.internalUsageAttributionIds = ['gmp_git_agentsamples_v1.0.0'];

const trailPolyline = new Polyline3DElement({
  path: LAKE_TAHOE_TRAIL_PATH.map((pt) => ({ lat: pt.lat, lng: pt.lng, altitude: 18 })),
  strokeColor: 'rgb(255, 0, 0)',
  strokeWidth: 8,
  altitudeMode: 'RELATIVE_TO_GROUND',
  extruded: true,
});
map3d.append(trailPolyline);

map3d.flyCameraTo({
  endCamera: {
    center: { lat: 38.9519, lng: -120.1190, altitude: 2010 },
    heading: 58,
    tilt: 68,
    range: 1150,
  },
  durationMillis: 2400,
});
```

## Key Files

- [`package.json`](package.json) — Angular 22, `@angular/google-maps`, `@googlemaps/js-api-loader` v2, and TypeScript 6.0 dependencies
- [`serve-dist.mjs`](serve-dist.mjs) — Loopback-only (`127.0.0.1`) static server injecting runtime `/env-config.js` from `.env`
- [`src/app/trail-data.ts`](src/app/trail-data.ts) — Lake Tahoe trail coordinates and 5 guided camera tour chapters
- [`src/app/services/maps-loader.service.ts`](src/app/services/maps-loader.service.ts) — Dynamic Maps JS loader, Elevation API, and Places API (New) wrapper
- [`src/app/components/elevation-profile/elevation-profile.component.ts`](src/app/components/elevation-profile/elevation-profile.component.ts) — Interactive SVG elevation profile chart
- [`src/app/app.component.ts`](src/app/app.component.ts) — Main Angular standalone explorer component

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/) *(current implementation)*
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & License

- Use of this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) terms.
- For API key security guidance, see [Restricting API Keys](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Maps JS API Documentation](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output; you are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
