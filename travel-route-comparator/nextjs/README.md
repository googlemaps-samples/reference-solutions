# Multi-Modal Commute Comparator & Trail Elevation Tracker — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

A multi-modal commute comparator and outdoor route elevation tracker centered on Denver and Boulder, built with **Next.js App Router**, **React 19**, **TypeScript**, **`@googlemaps/react`**, and Google Maps Platform web components (`<gmp-map>`, `<gmp-advanced-marker>`, `<gmp-place-autocomplete>`) paired with server-side Next.js Route Handlers for **Places API (New)**, **Routes API v2**, and **Elevation API**.

## Highlights

- Enter origin and destination points via `<gmp-place-autocomplete>` (pre-seeded live on load with Denver Union Station and Chautauqua Park, Boulder) and switch between **Driving**, **Cycling**, **Walking**, and **Transit**.
- Toggle route preferences such as **Avoid Tolls**, **Avoid Highways**, and **Eco-Friendly** (`FUEL_EFFICIENT` reference routing with fuel estimates).
- Compare alternative routes on the map alongside color-matched travel time, distance, and toll cards.
- Inspect an interactive 64-sample **Elevation & Slope Profile** chart for cycling and walking routes, synchronized bidirectionally with an `<gmp-advanced-marker>` beacon on the map as you hover.

## Google Maps Platform APIs & Classes Used

- **Maps JavaScript API (`maps`, `marker`, `core`)**: `<gmp-map>` (`MapElement` with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), `<gmp-advanced-marker>` (`AdvancedMarkerElement`), `Polyline`, and `BicyclingLayer`.
- **Places API (New) (`places`)**: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement` listening to `gmp-select` -> `event.placePrediction.toPlace()` -> `place.fetchFields()`), `Place.searchByText`, and server-side BFF proxies to `places.googleapis.com/v1/places:searchText` and `places.googleapis.com/v1/places:autocomplete`.
- **Routes API v2 (`routes`)**: Server-side BFF proxy to `routes.googleapis.com/directions/v2:computeRoutes` with `X-Goog-FieldMask` (and Maps JS `Route.computeRoutes` fallback).
- **Elevation API (`elevation`)**: Server-side BFF proxy to `maps.googleapis.com/maps/api/elevation/json` sampling 64 equidistant points along the active cycling/walking polyline (and Maps JS `ElevationService.getElevationAlongPath` fallback).

## Architecture Summary

1. **Runtime Loader Initialization ([`src/app/layout.tsx`](src/app/layout.tsx))**: Uses `export const dynamic = 'force-dynamic'` and runtime bracket lookup `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` to mount a self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` sibling element.
2. **BFF Route Handlers ([`src/app/api/`](src/app/api/))**: Server-side endpoints ([`places/search`](src/app/api/places/search/route.ts), [`places/autocomplete`](src/app/api/places/autocomplete/route.ts), [`routes/compute`](src/app/api/routes/compute/route.ts), and [`elevation/profile`](src/app/api/elevation/profile/route.ts)) proxy CORS-restricted Google Maps REST Web Services with explicit `X-Goog-Api-Key` and `X-Goog-FieldMask` headers.
3. **Interactive Workspace ([`src/components/TravelRouteComparator.tsx`](src/components/TravelRouteComparator.tsx))**: Wrapped in `<MapsErrorBoundary>` and `<MapsLibraryLoader>` from `@googlemaps/react`, rendering `<gmp-map>` in [`src/components/RouteMapView.tsx`](src/components/RouteMapView.tsx), `<gmp-place-autocomplete>` in [`src/components/PlaceSearchInput.tsx`](src/components/PlaceSearchInput.tsx), and the synchronized SVG chart in [`src/components/ElevationProfileChart.tsx`](src/components/ElevationProfileChart.tsx).

### Core Implementation Snippet

```tsx
// src/app/layout.tsx
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';
  return (
    <html lang="en">
      <body>
        <MapsSetup
          options={{
            key: apiKey,
            v: 'weekly',
            solutionChannel: 'gmp_git_agentsamples_v1.0.0',
          }}
        />
        {children}
      </body>
    </html>
  );
}
```

## Setup & Running Locally

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping without setting up a billing account:
1. Open the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Maps Demo Key.

For production workloads:
1. Create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Elevation API**.
3. Restrict your API key by HTTP referrer (for browser calls) or server IP (for `GOOGLE_MAPS_API_KEY`) and limit allowed APIs following [API Security Best Practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your_api_key>
```

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000`.

## Compliance & Licensing Notice

- **Terms of Service & Pricing:** Usage of Google Maps Platform APIs and SDKs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and may incur charges against your Google Cloud billing account when moving beyond free prototype limits. Walking and cycling directions are beta features; Eco-Friendly (`FUEL_EFFICIENT`) routing is a Preview feature — review [Google Cloud Launch Stages](https://cloud.google.com/terms/launch-stages?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only those Google-sourced snippets, not the entire project output. You are responsible for reviewing, restricting API keys, and testing for security and compliance.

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
