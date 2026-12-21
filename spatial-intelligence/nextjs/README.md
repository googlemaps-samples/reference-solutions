# Enterprise GIS Workbench, GeoJSON Zones & Deck.gl Analytics — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

Built with Next.js App Router, React 19, `@googlemaps/react` (`<gmp-map>`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`), deck.gl (`GoogleMapsOverlay`, `ScatterplotLayer`, `HexagonLayer`), Terra Draw (`terra-draw`, `terra-draw-google-maps-adapter`), and secure server-side Route Handlers for **Places API (New)** and **Elevation API**.

A spatial analytics workbench for exploring infrastructure districts and sensor data in New York City (`40.73061, -73.98661`), with standalone implementations across multiple web frameworks. Use it as a starting point for mapping tools where analysts filter dense point datasets, draw custom study zones, and compare regional metrics.

## Key Capabilities

- **Basemap Layer Switcher:** Switch live between `roadmap`, `satellite`, `hybrid`, and `terrain` basemaps via `innerMap.setMapTypeId()`.
- **GeoJSON Infrastructure Districts:** Inspect 9 NYC infrastructure district polygons rendered on the Google Maps Data layer (`innerMap.data`), styled dynamically by capacity load (`capacityPct`), with smooth `map.fitBounds()` zoom-on-select from either the sidebar directory or direct map polygon clicks.
- **High-Density Spatial Overlays (`deck.gl` + WebGL2 Fallback):** Visualize 2,400 infrastructure sensor points using `@deck.gl/google-maps` (`GoogleMapsOverlay`) with toggleable `ScatterplotLayer` and 3D `HexagonLayer` modes. Automatically checks WebGL2 availability and switches to a lightweight 2D Canvas `OverlayView` fallback in headless/non-WebGL2 environments so zero console errors are emitted.
- **Interactive Terra Draw Study Zones:** Draw custom polygons (`terra-draw` + `terra-draw-google-maps-adapter` configured with `isolatedData: true` and `forwardMapElementEvents: true`) to dynamically filter sensors inside the polygon, compute geodesic area ($\text{km}^2$), recalculate KPI metrics, and profile terrain elevation.
- **Live Places API (New) & Elevation API BFF Route Handlers:** Server-side proxies at [`app/api/places/search/route.ts`](app/api/places/search/route.ts) and [`app/api/elevation/route.ts`](app/api/elevation/route.ts) keep credentials off client-side REST calls, enforce explicit `X-Goog-FieldMask` headers, and project minimal payloads.

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Zero-Billing Prototyping (Maps Demo Key):**
1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no credit card required) and accept the Maps Demo Project Terms.
3. Generate and copy your demo key. Note that the Demo Key is strictly for low-volume prototyping and has a daily reset limit.

**Option B — Google Cloud Console (Full & Production Setup):**
1. Provision an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Elevation API**.
3. Follow [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) to lock your key by HTTP referrer (for browser usage), server IP (for Route Handlers), and allowed APIs.

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and set:

```env
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_actual_key_here
```

### 3. Install, Typecheck, Build, and Start

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000` in your browser.

## Architecture & Core Implementation

- **Root Layout ([`app/layout.tsx`](app/layout.tsx)):** Forces dynamic runtime rendering (`export const dynamic = 'force-dynamic'`) so `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` is never baked into static build artifacts, and mounts self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />`.
- **Client Workbench ([`components/SpatialWorkbench.tsx`](components/SpatialWorkbench.tsx)):** Wraps native `<gmp-map>` and `<gmp-place-autocomplete>` elements in `<MapsErrorBoundary>` and `<MapsLibraryLoader libraries={['core', 'maps', 'marker', 'places', 'elevation']}>` using stable module-scope constants.
- **Core Map & Terra Draw Integration:**

```tsx
<gmp-map
  ref={mapElementRef}
  mapId="DEMO_MAP_ID"
  center={INITIAL_CENTER}
  zoom={INITIAL_ZOOM}
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={{ width: '100%', height: '100%' }}
>
  {combinedMarkers.map((place) => (
    <CivicMarker
      key={place.id}
      place={place}
      isSelected={selectedPlaceId === place.id}
      onSelect={handleSelectPlace}
    />
  ))}
</gmp-map>
```

- **Server Route Handlers (BFF):**
  - `POST /api/places/search` ([`app/api/places/search/route.ts`](app/api/places/search/route.ts)) -> `https://places.googleapis.com/v1/places:searchText` with `X-Goog-Api-Key` and `X-Goog-FieldMask: places.id,places.displayName,places.formattedAddress,places.location,places.types`.
  - `POST /api/elevation` ([`app/api/elevation/route.ts`](app/api/elevation/route.ts)) -> `https://maps.googleapis.com/maps/api/elevation/json` projecting only `elevation`, `location`, `resolution`, and `status`.
- **Security Headers ([`next.config.ts`](next.config.ts)):** Sends `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` on all routes.

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service:** Use of this application and Google Maps Platform APIs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Cost & Billing:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond free demo/credit tiers.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

## Sibling Implementations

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
