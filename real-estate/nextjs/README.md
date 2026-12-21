# Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer — Next.js App Router + TypeScript (`@googlemaps/react` + Route Handlers) with `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `RouteMatrix`, and `StreetViewPanorama`

A split-screen property search, lot-boundary, and commute explorer set in San Francisco, built with Next.js App Router, React 19, TypeScript, [`@googlemaps/react`](https://www.npmjs.com/package/@googlemaps/react), [`@googlemaps/markerclusterer`](https://www.npmjs.com/package/@googlemaps/markerclusterer), and [Terra Draw](https://developers.google.com/maps/documentation/javascript/examples/map-drawing-terradraw?utm_campaign=gmp_git_agentsamples_v1.0.0). Use it as a starting point for real estate portals that combine listing discovery with neighborhood context and commute checks.

## Key Features

- Browse a filterable list of San Francisco property cards synced with custom HTML price-pill `AdvancedMarkerElement` markers that group into clusters when zoomed out (`MarkerClusterer`) and highlight bidirectionally on hover.
- Draw a custom search area polygon on the map with Terra Draw (`TerraDraw` + `TerraDrawGoogleMapsAdapter` + `google.maps.geometry.poly.containsLocation`) to filter listings, switch between `roadmap` and `satellite` views, and inspect cadastral lot boundary `google.maps.Polygon` outlines on selected properties.
- Preview the surrounding neighborhood in an interactive `StreetViewPanorama` and discover nearby schools, groceries, and transit within 5 km via Places API (New) `places:searchNearby`.
- Calculate live traffic-aware driving and public transit commute ETAs from a selected listing to any workplace via Routes API `distanceMatrix/v2:computeRouteMatrix` and render the route polyline via `directions/v2:computeRoutes`.

## Google Maps Platform Products Used

- **Maps JavaScript API**: Vector Map (`<gmp-map mapId="DEMO_MAP_ID">`), `Polygon` cadastral outlines, `StreetViewPanorama` / `StreetViewService`, `geometry.poly.containsLocation`, and `geometry.encoding.decodePath`.
- **Advanced Markers & Marker Clustering**: `AdvancedMarkerElement` custom HTML price-pill pins managed by `@googlemaps/markerclusterer`.
- **Places API (New)**: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement` with `gmp-select`), server-proxied `places.googleapis.com/v1/places:searchText`, and `places.googleapis.com/v1/places:searchNearby`.
- **Routes API**: Server-proxied `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` (Drive + Transit) and `routes.googleapis.com/directions/v2:computeRoutes`.

## Getting Started

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping (no credit card or billing account required), you can mint a free **Maps Demo Key**:

1. Open the [Maps Demo Key quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your key. *(The Maps Demo Key is for prototyping only and has daily quota limits.)*

For production use, create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**, and follow the [API Key Restrictions guide](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`:

```env
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

*(Optionally set `GOOGLE_MAPS_API_KEY` if you want a separate IP-restricted server key for Next.js Route Handlers; otherwise Route Handlers fall back to `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.)*

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

## Architecture Summary

- **[`app/layout.tsx`](app/layout.tsx)**: Uses `export const dynamic = 'force-dynamic'` and runtime bracket lookup `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` to configure the self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` sibling without baking secrets into the build.
- **[`components/RealEstateExplorer.tsx`](components/RealEstateExplorer.tsx)**: Wraps interactive `<gmp-*>` custom elements in [`MapsErrorBoundary`](components/MapsErrorBoundary.tsx) and `<MapsLibraryLoader libraries={LIBRARIES}>` using module-level constants so React 19 never re-triggers custom element upgrades.
- **[`components/MapPane.tsx`](components/MapPane.tsx)**: Renders `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS} />` and integrates `AdvancedMarkerElement`, `MarkerClusterer`, `Polygon` parcel boundaries, `TerraDrawGoogleMapsAdapter`, and commute `Polyline` overlays via `innerMap`.
- **[`components/ListingDetailPanel.tsx`](components/ListingDetailPanel.tsx)**: Renders parcel metadata, live `StreetViewPanorama`, tabbed 5 km nearby Places discovery, and the Routes API Commute Time Calculator.
- **Server-Side Route Handlers (BFF Proxy)**:
  - [`app/api/places/search-text/route.ts`](app/api/places/search-text/route.ts) → `places:searchText`
  - [`app/api/places/nearby/route.ts`](app/api/places/nearby/route.ts) → `places:searchNearby`
  - [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) → `distanceMatrix/v2:computeRouteMatrix`
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) → `directions/v2:computeRoutes`

### Core Implementation Snippet

```tsx
// app/layout.tsx (dynamic runtime key injection with self-closing MapsSetup)
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiKey = (process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '').trim();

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

```ts
// app/api/routes/matrix/route.ts (server-side Routes API Route Matrix proxy)
const response = await fetch(
  'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'originIndex,destinationIndex,status,condition,distanceMeters,duration,localizedValues',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  }
);
```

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

## Compliance, Terms & Licensing

- **Billing Notice**: Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond the Maps Demo Key.
- **API Key Security**: Always restrict production API keys by HTTP referrer (client) or IP address (server) and limit enabled APIs per the [Google Cloud API Key Restrictions documentation](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Terms of Service**: Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
