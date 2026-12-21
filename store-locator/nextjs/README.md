# Multi-Branch Store, ATM & Inventory Locator — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

A split-screen New York City multi-branch flagship store, express kiosk, and 24/7 ATM locator built with **Next.js App Router + TypeScript**, **`@googlemaps/react`** (`<MapsSetup>`, `<MapsLibraryLoader>`, `<gmp-map>`), **`AdvancedMarkerElement`**, **`MarkerClusterer`** (`SuperClusterAlgorithm`), **Places API (New)** (`places:searchText`, `places:autocomplete`, `places/{id}` + `Place`, `AutocompleteSuggestion`), **Routes API v2** (`computeRouteMatrix`, `computeRoutes` + `RouteMatrix`, `Route`), and **Geocoding API**.

## Highlights

- Search a starting location across New York City with Places API (New) Autocomplete (with session tokens and Geocoding fallback) and switch between driving (`DRIVE`), walking (`WALK`), and transit (`TRANSIT`) travel modes.
- Explore a dense network of Manhattan locations grouped into numbered clusters at city zoom via `@googlemaps/markerclusterer` and expanded into distinct custom `AdvancedMarkerElement` pins by branch type when zoomed in.
- Filter locations by branch type (`Flagship Store`, `Express Kiosk`, `24/7 ATM`) and service or inventory availability (`Click & Collect`, `Express Espresso`, `Cash Deposit`, `Open 24h`).
- View live road distances and travel times (`computeRouteMatrix`) from the customer origin to candidate branches, automatically badge the fastest nearby branch, and draw the optimal route polyline (`computeRoutes`) to any selected branch.

## Prerequisites & API Key Setup

1. **Node.js 20+** and **npm 10+** installed locally.
2. Obtain a Google Maps Platform API key:
   - **Quickest prototyping path (no billing card required):** Mint a free **Maps Demo Key** at [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (sign in with a Google account, accept the Maps Demo Project Terms, and reveal your key; note daily reset limits and non-production terms — see [Demo Key Docs](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0)).
   - **Production / Google Cloud Console path:** Create a key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0) and enable:
     - **Maps JavaScript API**
     - **Places API (New)**
     - **Routes API**
     - **Geocoding API**
   - Always restrict production keys by HTTP referrer (for browser keys) or server IP (for `GOOGLE_MAPS_API_KEY`) and limit enabled APIs per [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Restricting API Keys](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Local Development & Verification

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=...
# (Optional: set GOOGLE_MAPS_API_KEY=... for server-only Route Handlers)

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

## Architecture Summary

- **Root Layout & Runtime Key Injection ([`app/layout.tsx`](app/layout.tsx))**: Uses `export const dynamic = 'force-dynamic'` and runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` bracket lookup to render self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` without baking secrets into build output.
- **Next.js Route Handlers (BFF Proxy)**:
  - [`app/api/places/search/route.ts`](app/api/places/search/route.ts) -> `POST https://places.googleapis.com/v1/places:searchText`
  - [`app/api/places/autocomplete/route.ts`](app/api/places/autocomplete/route.ts) -> `POST https://places.googleapis.com/v1/places:autocomplete`
  - [`app/api/places/details/route.ts`](app/api/places/details/route.ts) -> `GET https://places.googleapis.com/v1/places/{placeId}`
  - [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) -> `POST https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) -> `POST https://routes.googleapis.com/directions/v2:computeRoutes`
- **Client Map & Clustering ([`components/StoreLocatorMap.tsx`](components/StoreLocatorMap.tsx))**: Wraps `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` inside `<MapsErrorBoundary>` and `<MapsLibraryLoader>`, attaches `AdvancedMarkerElement` pins and `@googlemaps/markerclusterer` (`SuperClusterAlgorithm`) to `innerMap`, decodes route polylines with `geometry.encoding.decodePath`, and includes an automatic Maps JS SDK fallback if the configured API key is HTTP-referrer restricted on server requests.

### Core Snippet

```tsx
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={MAP_LIBRARIES} fallback={<div>Loading map...</div>}>
    <gmp-map
      ref={mapElementRef}
      mapId="DEMO_MAP_ID"
      center={INITIAL_CENTER}
      zoom={12}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

## Key Files

- [`app/layout.tsx`](app/layout.tsx) — Dynamic root layout with `<MapsSetup>`
- [`app/page.tsx`](app/page.tsx) — Main page entry rendering `<StoreLocatorApp>`
- [`app/globals.css`](app/globals.css) — Viewport-locked split-screen layout and marker/cluster styles
- [`components/StoreLocatorApp.tsx`](components/StoreLocatorApp.tsx) — Split-screen UI, filters, origin autocomplete, and Route Matrix ranking
- [`components/StoreLocatorMap.tsx`](components/StoreLocatorMap.tsx) — `<gmp-map>`, `AdvancedMarkerElement`, `MarkerClusterer`, `InfoWindow`, and `Polyline` rendering
- [`components/MapsErrorBoundary.tsx`](components/MapsErrorBoundary.tsx) — Error boundary with retry for Maps library loading
- [`lib/branch-classifier.ts`](lib/branch-classifier.ts) — Deterministic branch type & service tag classification and formatters
- [`lib/types.ts`](lib/types.ts) — Shared TypeScript interfaces
- [`next.config.ts`](next.config.ts) — Security headers (`X-Content-Type-Options`, `X-Frame-Options`)

## Standalone Sample Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/) *(current implementation)*
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service:** Use of Google Maps Platform APIs and SDKs in this sample is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)). Usage of Google Maps Platform services may incur costs against your Google Cloud billing account when moving beyond the free Maps Demo Key to production.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0?utm_campaign=gmp_git_agentsamples_v1.0.0). This license covers only the Google-sourced snippets, not the full generated project output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
