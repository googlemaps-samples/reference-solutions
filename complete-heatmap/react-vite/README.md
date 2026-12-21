# Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router — React 19 + Vite + TypeScript (`@googlemaps/react`) using `MapElement`, `AdvancedMarkerElement`, `PinElement`, `Place`, `PlaceAutocompleteElement`, `Route.computeRoutes`, `Geocoder`, `ElevationService`, `geometry.poly`, and Weather API

A civic flood/storm hazard monitor, citizen incident reporter, and emergency shelter evacuation router centered in Miami, FL (`25.7743, -80.1937`). Built with **React 19**, **Vite**, **TypeScript**, [`@googlemaps/react`](https://www.npmjs.com/package/@googlemaps/react), and **deck.gl** (`HeatmapLayer` via `GoogleMapsOverlay`).

## Features & Google Maps Platform Products

- **Interactive 2D Vector Map & Flood-Hazard Polygons:** Uses `<gmp-map>` (`MapElement`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` plus active Miami flood-hazard `google.maps.Polygon` overlays ([Maps JavaScript API](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **High-Density Incident Heatmap:** Renders a live `deck.gl` `HeatmapLayer` via `GoogleMapsOverlay` over `innerMap` (with automatic 2D density fallback when WebGL2 is unavailable in headless environments), replacing the retired `google.maps.visualization.HeatmapLayer`.
- **Parallel Incident Enrichment:** Clicking anywhere on the map or selecting an address via `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) drops an `AdvancedMarkerElement` (`PinElement`) and fetches in parallel:
  - Reverse-geocoded street address via `Geocoder` ([Geocoding API](https://developers.google.com/maps/documentation/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0))
  - Terrain elevation in meters via `ElevationService` ([Elevation API](https://developers.google.com/maps/documentation/elevation?utm_campaign=gmp_git_agentsamples_v1.0.0))
  - Live wind speed, gust, direction, and precipitation via `/api/weather/current` proxying `weather.googleapis.com/v1/currentConditions:lookup` ([Weather API](https://developers.google.com/maps/documentation/weather?utm_campaign=gmp_git_agentsamples_v1.0.0))
- **Live Emergency Shelters Search:** Queries nearby Miami hospitals and community centers via `Place.searchByText` ([Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)), renders `PinElement` `AdvancedMarkerElement` pins, and displays live ratings, status, and flood-zone checks.
- **Flood-Zone-Bypass Evacuation Routing:** Computes drivable routes via `Route.computeRoutes` ([Routes API](https://developers.google.com/maps/documentation/routes?utm_campaign=gmp_git_agentsamples_v1.0.0)), checks segment intersections with `google.maps.geometry.poly.containsLocation`, and injects safe perimeter `via: true` waypoints to bypass active flood polygons when enabled.

## Prerequisites & API Key Setup

1. **Node.js 20+** and **npm**
2. A Google Maps Platform API key with **Maps JavaScript API**, **Places API (New)**, **Routes API**, **Geocoding API**, **Elevation API**, and **Weather API** enabled.

### Option A: Zero-Billing Maps Demo Key (Prototyping)

1. Open [Google Maps Platform Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any personal Google Account (no credit card or GCP billing account required).
3. Accept the Maps Demo Project Terms and generate your Demo Key.
4. Note: Maps Demo Keys have daily quota limits and are for prototyping only.

### Option B: Google Cloud Production Key

1. Provision an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Follow [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Restrict API Keys](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) by HTTP referrer and allowed APIs.

## Local Setup & Commands

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npm run dev
```

To run the production preview server (bound to `127.0.0.1` with `/api/weather/current` proxy active):

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture & Core Implementation

`<MapsSetup>` configures `@googlemaps/react` once at the root (`src/App.tsx`), while `<MapsErrorBoundary>` and `<MapsLibraryLoader>` coordinate loading all required Maps JS libraries (`core`, `maps`, `marker`, `places`, `routes`, `geocoding`, `elevation`, `geometry`). Vite's `configureServer` and `configurePreviewServer` middleware in [`vite.config.ts`](vite.config.ts) proxies `/api/weather/current` to `weather.googleapis.com/v1/currentConditions:lookup` to avoid client-side CORS issues.

```tsx
const MAPS_OPTIONS = {
  key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '',
  v: 'weekly',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

// Root setup (self-closing sibling) + Suspense-driven library loader
<>
  <MapsSetup options={MAPS_OPTIONS} />
  <MapsErrorBoundary>
    <MapsLibraryLoader libraries={LIBRARIES}>
      <gmp-map
        mapId="DEMO_MAP_ID"
        center={MIAMI_CENTER}
        zoom={13}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
      />
    </MapsLibraryLoader>
  </MapsErrorBoundary>
</>
```

### Key Implementation Files

- [`src/App.tsx`](src/App.tsx) — Root `<MapsSetup>`, `<MapsLibraryLoader>`, parallel incident enrichment, Places shelter search, and flood-bypass `Route.computeRoutes` orchestration.
- [`src/components/MiamiHazardMap.tsx`](src/components/MiamiHazardMap.tsx) — `<gmp-map>` wrapper, `deck.gl` `HeatmapLayer` via `GoogleMapsOverlay` (with 2D fallback), flood polygons, `PinElement` `AdvancedMarkerElement` markers, `InfoWindow`, and evacuation `Polyline`.
- [`src/components/IncidentReporterCard.tsx`](src/components/IncidentReporterCard.tsx) — `<gmp-place-autocomplete>` (`ongmp-select`) and civic hazard report form.
- [`src/components/RouteSummaryCard.tsx`](src/components/RouteSummaryCard.tsx) — Evacuation ETA, distance, bypass verification badge, and flood-avoidance toggle.
- [`src/components/ShelterListCard.tsx`](src/components/ShelterListCard.tsx) — Emergency shelter search and live Places list.
- [`src/utils/geometry.ts`](src/utils/geometry.ts) — `geometry.poly.containsLocation` polygon intersection checks and safe perimeter waypoint generation.
- [`src/services/weatherService.ts`](src/services/weatherService.ts) — Weather API client via `/api/weather/current`.
- [`vite.config.ts`](vite.config.ts) — Dev and preview proxy middleware for Weather API.

## Related Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Terms of Service & Licensing

- Usage of Google Maps Platform APIs and SDKs may incur costs against your Google Cloud billing account (or operate within daily limits under a prototyping Maps Demo Key).
- Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0); this license covers only Google-sourced snippets, not the full project output. This sample is for civic planning demonstration only and is not intended for life-safety dispatch.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
