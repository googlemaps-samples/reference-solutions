# Field Workforce Geofenced Attendance & Site Audit Router — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

A field workforce attendance check-in and multi-site store audit planner set in Austin, TX, built with **Next.js App Router**, **React 19**, **`@googlemaps/react`** (`<MapsSetup>`, `<MapsLibraryLoader>`, `<gmp-map>`, `<gmp-advanced-marker>`), **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`), and **Next.js Route Handlers** proxying **Places API (New)**, **Routes API (v2)**, and **Geocoding API (v4)**.

Use it as a starting point for operations apps that verify on-site arrivals and plan efficient daily visits:

- View existing client site geofence zones and draw or edit new custom boundary areas on the map.
- Test simulated worker locations inside or outside a geofence to see live entry and exit status and unlock or lock verified clock-in.
- View the worker's current street address resolved from their coordinates.
- Generate an optimized multi-stop driving route connecting assigned audit sites with numbered stops.

---

## Google Maps Platform Products & Classes Used

- **Maps JavaScript API** (`<gmp-map>`, `<gmp-advanced-marker>`, `google.maps.Polygon`, `google.maps.Polyline`, `google.maps.InfoWindow`, `google.maps.geometry.poly.containsLocation`, `google.maps.geometry.encoding`) — [Maps JavaScript API Docs](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`places.googleapis.com/v1/places:searchText` via `/api/places/search`, plus `Place.searchByText` fallback) — [Places API (New) Docs](https://developers.google.com/maps/documentation/places/web-service/text-search?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Routes API (v2)** (`routes.googleapis.com/directions/v2:computeRoutes` with `optimizeWaypointOrder: true` via `/api/routes/compute`, plus `Route.computeRoutes` fallback) — [Routes API Docs](https://developers.google.com/maps/documentation/routes?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Geocoding API (v4)** (`geocode.googleapis.com/v4/geocode/location/{lat},{lng}` via `/api/geocode/reverse`, plus `Geocoder` fallback) — [Geocoding API v4 Docs](https://developers.google.com/maps/documentation/geocoding/reverse-geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`) replacing the deprecated `google.maps.drawing` library — [Terra Draw Sample Guide](https://developers.google.com/maps/documentation/javascript/examples/map-drawing-terradraw?utm_campaign=gmp_git_agentsamples_v1.0.0)

---

## Quick Start & API Key Setup

### Option A: Zero-Billing Maps Demo Key (Prototyping)

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key (no credit card required; subject to daily reset limits and not intended for production).

### Option B: Production Google Cloud API Key

1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**.
3. Restrict your API keys following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### Configure & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

> **Note on API key restrictions:** Server-side Route Handlers (`app/api/*`) read `GOOGLE_MAPS_API_KEY` (falling back to `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`). If your browser key has HTTP referrer restrictions, set a separate IP/API-restricted `GOOGLE_MAPS_API_KEY` in `.env.local` for server requests; the client also automatically falls back to Maps JS SDK services when needed.

---

## Architecture Summary

- **[`app/page.tsx`](app/page.tsx)**: Uses `export const dynamic = 'force-dynamic'` and reads `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` at request time so secrets are never baked into build artifacts.
- **[`components/MapsClientSetup.tsx`](components/MapsClientSetup.tsx)**: Renders self-closing `<MapsSetup>` with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`.
- **[`components/FieldOperationsWorkspace.tsx`](components/FieldOperationsWorkspace.tsx)**: Wraps `<gmp-map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`) in `<MapsErrorBoundary>` and `<MapsLibraryLoader>`. Integrates Terra Draw on `innerMap`, evaluates `google.maps.geometry.poly.containsLocation` across pre-seeded and drawn geofence polygons, and synchronizes numbered `<gmp-advanced-marker>` audit pins and route polylines.
- **Backend-for-Frontend (BFF) Route Handlers**:
  - [`app/api/places/search/route.ts`](app/api/places/search/route.ts) → `places.googleapis.com/v1/places:searchText`
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) → `routes.googleapis.com/directions/v2:computeRoutes` (`optimizeWaypointOrder: true`)
  - [`app/api/geocode/reverse/route.ts`](app/api/geocode/reverse/route.ts) → `geocode.googleapis.com/v4/geocode/location/{lat},{lng}`

### Core Implementation Snippet

```tsx
<gmp-map
  id="map-container"
  ref={mapRef}
  mapId="DEMO_MAP_ID"
  center={INITIAL_CENTER}
  zoom={12}
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={{ height: '100%', width: '100%' }}
>
  <gmp-advanced-marker
    position={workerPosition}
    title="Simulated Field Worker GPS"
    gmpClickable
    gmpDraggable
    ongmp-click={handleWorkerMarkerClick}
    ongmp-dragend={handleWorkerMarkerDragEnd}
  >
    <div className={isInsideGeofence ? 'worker-marker-pin worker-inside' : 'worker-marker-pin worker-outside'}>
      WORKER
    </div>
  </gmp-advanced-marker>
</gmp-map>
```

---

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

---

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform APIs and SDKs in this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **Billing & Quotas:** Production usage may incur charges against your Google Cloud billing account.
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0); that license covers only Google-sourced snippets and not the complete generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
