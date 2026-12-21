# Next.js App Router + TypeScript (@googlemaps/react + Route Handlers) — Photorealistic 3D Map Explorer, Camera Tour & 3D Trail Route (`Map3DElement`, `Polyline3DElement`, `Marker3DInteractiveElement`, `PinElement`, `PlaceAutocompleteElement`, `ElevationService`)

An interactive 3D trail explorer and guided camera tour set in Lake Tahoe, built with Next.js App Router, React 19, TypeScript, and `@googlemaps/react`.

- Explore photorealistic 3D terrain with an extruded red (`rgb(255, 0, 0)`) hiking route and clickable trailhead and viewpoint markers.
- Step through guided tour stops or turn on auto-play to move smoothly across scenic overlooks using `Map3DElement.flyCameraTo()`.
- Check an interactive elevation chart with trail distance, minimum and maximum altitude, and total climb and descent powered live by the Elevation API.
- Search for any landmark via the Places API (New) BFF proxy and `<gmp-place-autocomplete>` widget to fly straight to it and view live place details.

## Google Maps Platform Products Used

- **Maps JavaScript API (`maps3d`)**: `Map3DElement` (`<gmp-map-3d>`), `Polyline3DElement` (`<gmp-polyline-3d>`), `Marker3DInteractiveElement` (`<gmp-marker-3d-interactive>`), and `PopoverElement` (`<gmp-popover>`).
- **Maps JavaScript API (`marker`)**: `PinElement` with `glyphText` attached to interactive 3D markers.
- **Map Tiles API**: Photorealistic 3D Tiles rendered inside `<gmp-map-3d>`.
- **Places API (New)**: `PlaceAutocompleteElement` (`<gmp-place-autocomplete>` listening to `gmp-select`), `Place.searchByText`, and server-side BFF proxies for `places:searchText` and `places:autocomplete`.
- **Elevation API**: Server-side `/api/elevation/profile` BFF proxy and client `ElevationService.getElevationAlongPath` / `getElevationForLocations`.

## Quickstart & Maps Demo Key Setup

### 1. Obtain a Free Google Maps Demo Key (No Credit Card Needed)

For prototyping, you can generate a free **Maps Demo Key** without creating a Google Cloud billing account:

1. Open the [Maps Demo Key Quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Click to generate and copy your Demo Key. *(Note: Demo Keys have a daily quota reset and are for prototyping only, not production deployments.)*

For production deployments, create an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Map Tiles API**, **Places API (New)**, and **Elevation API**, and restrict your key following the [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

Copy [`.env.example`](.env.example) to `.env.local` and paste your key:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

## Architecture Summary

- **Runtime Loader Initialization ([`src/app/layout.tsx`](src/app/layout.tsx))**: Uses `export const dynamic = 'force-dynamic'` and runtime bracket lookup `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` to pass options to self-closing `<MapsSetup>` (`solutionChannel: 'gmp_git_agentsamples_v1.0.0'`) without baking secrets at build time.
- **3D Map & Overlays ([`src/components/Map3DCanvas.tsx`](src/components/Map3DCanvas.tsx))**: Wraps `<gmp-map-3d>` in `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={['maps3d', 'marker', 'places', 'elevation']}>`, passes `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, renders an extruded `rgb(255, 0, 0)` `<gmp-polyline-3d>` using `path`, and binds interactive `<gmp-marker-3d-interactive>` stops with `PinElement`.
- **Next.js BFF Route Handlers**:
  - [`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts) (`POST /api/places/search`) -> `places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`
  - [`src/app/api/places/autocomplete/route.ts`](src/app/api/places/autocomplete/route.ts) (`POST /api/places/autocomplete`) -> `places.googleapis.com/v1/places:autocomplete` with `X-Goog-FieldMask`
  - [`src/app/api/elevation/profile/route.ts`](src/app/api/elevation/profile/route.ts) (`POST /api/elevation/profile`) -> `maps.googleapis.com/maps/api/elevation/json`

### Core 3D Trail & Camera Snippet

```tsx
<gmp-map-3d
  ref={mapRef}
  mode="SATELLITE"
  center={INITIAL_MAP_CENTER}
  range={3600}
  tilt={64}
  heading={38}
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={{ width: '100%', height: '100%', display: 'block' }}
>
  <gmp-polyline-3d
    path={TRAIL_PATH}
    strokeColor="rgb(255, 0, 0)"
    strokeWidth={8}
    altitudeMode="RELATIVE_TO_GROUND"
    extruded
  />
</gmp-map-3d>
```

## Compliance & Licensing Notice

- **Billing & Terms of Service**: Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account. Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/) *(current implementation)*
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
