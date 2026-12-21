# Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub — Next.js App Router + TypeScript (`@googlemaps/react` + Route Handlers)

Built with **Next.js App Router**, **React 19**, **TypeScript**, **`@googlemaps/react`**, and Google Maps Platform modern APIs: **`MapElement` (`<gmp-map>`)**, **`AdvancedMarkerElement` (`<gmp-advanced-marker>`)**, **`PlaceAutocompleteElement` (`<gmp-place-autocomplete>`)**, **Places API (New)** (`places:searchText`, `places:searchNearby`, `Place`, Photo Media proxy), **Routes API v2** (`computeRoutes` with `optimizeWaypointOrder` / `Route.computeRoutes`), **Time Zone API**, and **`StreetViewPanorama` + `StreetViewService`**.

A multi-day city trip planner and hotel and attraction discovery app set in Tokyo, with standalone implementations in 8 web frameworks. Use it as a starting point for travel apps where visitors discover places, organize daily schedules, and preview stops before going.

## Highlights

- Search a destination city or landmark to browse top-rated attractions, restaurants, and nearby hotels with live ratings, photos, and opening hours.
- Organize stops into separate **Day 1** (`#0F766E` Teal) and **Day 2** (`#D97706` Amber) itinerary tabs.
- Check the destination's local time and UTC offset via the live Time Zone Hub.
- Follow numbered, day-colored `AdvancedMarkerElement` pins with optimized multi-stop routes (`Routes API v2`) and preview selected hotels or landmarks in an embedded 360° Street View panel.

## Architecture Summary

- **Server-Side BFF Route Handlers (`127.0.0.1`)**:
  - [`app/api/places/search/route.ts`](app/api/places/search/route.ts) → `places.googleapis.com/v1/places:searchText`
  - [`app/api/places/nearby/route.ts`](app/api/places/nearby/route.ts) → `places.googleapis.com/v1/places:searchNearby`
  - [`app/api/places/details/route.ts`](app/api/places/details/route.ts) → `places.googleapis.com/v1/places/{placeId}`
  - [`app/api/places/photo/route.ts`](app/api/places/photo/route.ts) → `places.googleapis.com/v1/{photoName}/media` (proxies photo bytes without exposing API keys in `<img>` URLs)
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) → `routes.googleapis.com/directions/v2:computeRoutes`
  - [`app/api/timezone/route.ts`](app/api/timezone/route.ts) → `maps.googleapis.com/maps/api/timezone/json`
- **Client Components (`@googlemaps/react`)**:
  - [`app/layout.tsx`](app/layout.tsx) renders self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` with `dynamic = 'force-dynamic'`.
  - [`components/DestinationSearchBar.tsx`](components/DestinationSearchBar.tsx) renders `<gmp-place-autocomplete>` listening for `ongmp-select`.
  - [`components/MapAndStreetViewWorkspace.tsx`](components/MapAndStreetViewWorkspace.tsx) wraps `<gmp-map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={ATTRIBUTION_IDS}`) and numbered `<gmp-advanced-marker>` elements inside `<MapsLibraryLoader>` and `<MapsErrorBoundary>`, alongside `Polyline`, `InfoWindow`, and `StreetViewPanorama`.

### Core Implementation Snippet

```tsx
<MapsLibraryLoader libraries={MAPS_LIBRARIES} fallback={<div>Loading map...</div>}>
  <gmp-map
    ref={mapElRef}
    mapId="DEMO_MAP_ID"
    center={INITIAL_CENTER}
    zoom={INITIAL_ZOOM}
    internalUsageAttributionIds={ATTRIBUTION_IDS}
    style={{ width: '100%', height: '100%' }}
  >
    {activeStops.map((stop, idx) => (
      <gmp-advanced-marker
        key={stop.id}
        position={stop.location}
        title={`${stop.name}`}
        gmpClickable
        ongmp-click={() => handleSelect(stop)}
      >
        <div className="map-stop-pin">{idx + 1}</div>
      </gmp-advanced-marker>
    ))}
  </gmp-map>
</MapsLibraryLoader>
```

## Quickstart & API Key Setup

### 1. Obtain a Free Maps Demo Key (Prototyping)

For zero-cost prototyping with no billing card required:

1. Open [Google Maps Platform Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account.
3. Accept the Maps Demo Project Terms when prompted.
4. Generate and copy your Demo Key.

*(Note: The Maps Demo Key has a daily reset limit and is for prototyping only. For production, create a standard key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Time Zone API**, and apply [API Key Restrictions](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).)*

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

## Compliance & Licensing

- **Terms of Service**: Use of Google Maps Platform APIs in this sample is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Cost Notice**: Usage of Google Maps Platform products and services in production may incur costs against your Google Cloud billing account.
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the entire generated application; review and test your deployment for security and Terms of Service compliance.
- **Documentation References**:
  - [Maps JavaScript API Overview](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Places API (New) Overview](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Routes API Overview](https://developers.google.com/maps/documentation/routes/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
  - [Time Zone API Overview](https://developers.google.com/maps/documentation/timezone/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Other Standalone Framework Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Time Zone API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
