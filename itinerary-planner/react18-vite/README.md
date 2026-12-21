# Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`)

A multi-day city trip planner and hotel and attraction discovery app pre-seeded for Tokyo, built with **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`** using modern Google Maps Platform APIs (`AdvancedMarker`, `Pin`, `PlaceAutocompleteElement`, `Place.searchByText`, `Place.searchNearby`, `Place.fetchFields`, `Route.computeRoutes`, `StreetViewPanorama`, `StreetViewService`, and the Time Zone API).

## Highlights

- **Search & Live Discovery:** Search a destination city or landmark via `PlaceAutocompleteElement` (or switch via quick presets) to browse top-rated attractions, restaurants, and nearby hotels via **Places API (New)** with live ratings, photos (with author attributions), and opening hours.
- **Multi-Day Itinerary Tabs:** Organize stops into separate **Day 1** (Teal `#0F766E`) and **Day 2** (Amber `#D97706`) tabs with reorder and removal controls.
- **Time Zone Hub:** Displays the destination's live local clock, date, time zone name, and UTC offset via the **Time Zone API** (`/api/timezone` Vite middleware proxy) with graceful `Place.utcOffsetMinutes` fallback.
- **Numbered Markers, Multi-Stop Routing & Street View:** Renders numbered, day-colored `AdvancedMarker` + `Pin` (`glyphText`) pins, computes multi-stop route polylines and optional waypoint order optimization (`optimizeWaypointOrder`) via `Route.computeRoutes` (`DRIVE`, `WALK`, `TRANSIT`), and previews selected landmarks or hotels in an embedded `StreetViewPanorama`.

## Getting Started

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping (no credit card or Google Cloud billing setup required), generate a free **Maps Demo Key**:

1. Open the [Google Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key.

For production workloads, provision a key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Time Zone API**, and restrict your key following the [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

> **Note:** Usage of Google Maps Platform APIs in production may incur charges against your Google Cloud billing account. The Maps Demo Key is for prototyping only and has a daily reset quota.

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npm run dev
```

### 3. Typecheck, Build & Preview

```bash
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Wraps the app in `<APIProvider>` from `@vis.gl/react-google-maps`, coordinates live Tokyo pre-seeding via Places API (New), manages Day 1 / Day 2 itineraries, and deduplicates route/place requests across React 18 `<StrictMode>` remounts.
- **[`src/components/TopHeader.tsx`](src/components/TopHeader.tsx):** Imperatively mounts `PlaceAutocompleteElement` (`gmp-select` -> `toPlace()` -> `fetchFields()`) and displays the live Time Zone Hub clock.
- **[`src/components/MapWorkspace.tsx`](src/components/MapWorkspace.tsx):** Renders `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>`, numbered day-colored `<AdvancedMarker>` + `<Pin glyphText={...} />` pins, `<InfoWindow>`, and an imperative `google.maps.Polyline` for the active day's route.
- **[`src/components/StreetViewPanel.tsx`](src/components/StreetViewPanel.tsx):** Resolves the nearest outdoor imagery via `StreetViewService.getPanorama()` and renders an interactive `StreetViewPanorama`.
- **[`vite.config.ts`](vite.config.ts):** Binds to `127.0.0.1`, sets security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`), and proxies `/api/timezone` to `maps.googleapis.com/maps/api/timezone/json`.

### Core Implementation Snippet

```tsx
const { routes } = await Route.computeRoutes({
  origin: stops[0].location,
  destination: stops[stops.length - 1].location,
  intermediates: stops.slice(1, -1).map((s) => ({ location: s.location })),
  travelMode: 'DRIVING',
  optimizeWaypointOrder: true,
  fields: ['path', 'distanceMeters', 'durationMillis', 'legs', 'optimizedIntermediateWaypointIndices'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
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

## Compliance & Licensing

- **Terms of Service:** Use of Google Maps Platform APIs and this sample is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Time Zone API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
