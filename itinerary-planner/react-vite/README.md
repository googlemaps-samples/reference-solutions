# Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub — React 19 + Vite + TypeScript (@googlemaps/react) (`AdvancedMarkerElement`, `Place`, `PlaceAutocompleteElement`, `Route.computeRoutes`, `StreetViewPanorama`)

A standalone React 19 + Vite + TypeScript web application powered by [`@googlemaps/react`](https://www.npmjs.com/package/@googlemaps/react) and native Google Maps Platform `<gmp-*>` web components. Pre-seeded for Tokyo with live Places API (New) discovery results, a live Time Zone Hub clock, Day 1 and Day 2 itinerary tabs with numbered day-colored `AdvancedMarkerElement` pins, multi-stop Routes API polylines and waypoint optimization, and an embedded 360° Street View preview panel.

## Highlights

- **Live Destination Search & Discovery:** Search any city or landmark via [`<gmp-place-autocomplete>`](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new?utm_campaign=gmp_git_agentsamples_v1.0.0) (`gmp-select` + `place.fetchFields`) or switch presets, then browse top-rated **Attractions**, **Restaurants**, and nearby **Hotels** via `Place.searchByText` and `Place.searchNearby` with live photos, ratings, review counts, and opening hours.
- **Multi-Day Itinerary Tabs:** Organize stops across **Day 1** (`#0F766E`) and **Day 2** (`#D97706`) with reordering, day-to-day transfer, and removal controls.
- **Time Zone Hub:** Displays the destination's live ticking local clock, localized time zone name, and UTC offset via the [Time Zone API](https://developers.google.com/maps/documentation/timezone/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (served through a local Vite `/api/timezone` middleware with automatic `Place.utcOffsetMinutes` fallback).
- **Routes & Street View:** Computes multi-stop routes and waypoint optimization (`optimizeWaypointOrder`) via [`Route.computeRoutes`](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0), draws day-colored polylines and numbered `<gmp-advanced-marker>` pins, and previews selected hotels or landmarks inside a docked [`StreetViewPanorama`](https://developers.google.com/maps/documentation/javascript/streetview?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Quickstart

### 1. Obtain an API Key (Free Maps Demo Key Available)

You can prototype immediately with zero credit card or billing setup using a **Maps Demo Key**:

1. Open [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key.

For production deployments, provision a key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Time Zone API**, and follow [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=your_key

npm install --no-audit --no-fund
npx tsc --noEmit
npm run dev
```

To build and preview the production bundle on `127.0.0.1`:

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- [src/App.tsx](./src/App.tsx): Renders self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` and wraps `<PlannerWorkspace />` in `<MapsErrorBoundary>` and `<MapsLibraryLoader>`.
- [src/constants/maps.ts](./src/constants/maps.ts): Defines module-scope constants (`MAPS_OPTIONS`, `MAPS_LIBRARIES`, `ATTRIBUTION_IDS`, `INITIAL_TOKYO_CENTER`, `DESTINATION_PRESETS`) to keep React 19 custom-element props referentially stable.
- [src/services/placesService.ts](./src/services/placesService.ts): Live `Place.searchByText` and `Place.searchNearby` queries with targeted field masks (`PLACE_DISCOVERY_FIELDS`).
- [src/services/routesService.ts](./src/services/routesService.ts): Multi-stop `Route.computeRoutes` calculation, sequential `TRANSIT` leg stitching, and `optimizeWaypointOrder` support.
- [src/services/timezoneService.ts](./src/services/timezoneService.ts) & [vite.config.ts](./vite.config.ts): Local `/api/timezone` middleware querying `maps.googleapis.com/maps/api/timezone/json` without exposing CORS failures, plus `Place.utcOffsetMinutes` fallback.
- [src/components/MapWorkspace.tsx](./src/components/MapWorkspace.tsx) & [src/components/StreetViewPanel.tsx](./src/components/StreetViewPanel.tsx): 2D `<gmp-map mapId="DEMO_MAP_ID">` with numbered `<gmp-advanced-marker>` pins, `route.createPolylines()` overlays, safe DOM `InfoWindow`, and linked `StreetViewPanorama` + `StreetViewService.getPanorama`.

### Core Implementation Snippet

```tsx
<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={MAPS_LIBRARIES} fallback={<div />}>
    <gmp-map
      mapId="DEMO_MAP_ID"
      center={INITIAL_TOKYO_CENTER}
      zoom={INITIAL_ZOOM}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
    >
      {stops.map((stop, index) => (
        <gmp-advanced-marker
          key={stop.id}
          position={stop.location}
          title={stop.displayName}
          gmpClickable
          ongmp-click={handleMarkerClick}
        >
          <div className="numbered-pin">{index + 1}</div>
        </gmp-advanced-marker>
      ))}
    </gmp-map>
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Compliance & Licensing

- **Terms of Service & Cost Notice:** Usage of Google Maps Platform APIs and SDKs may incur costs against your Google Cloud billing account and is governed by the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0). Review the [Google Maps Platform Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) before deploying to production.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing the application for security and Terms of Service compliance.

## Other Stack Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Time Zone API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
