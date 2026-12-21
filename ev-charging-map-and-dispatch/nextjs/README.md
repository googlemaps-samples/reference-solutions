# On-Demand Local Services & EV Roadside Dispatch — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

A Seattle-centered on-demand roadside assistance, auto repair, and EV fast-charging locator & dispatch application built with **Next.js App Router**, **React 19**, **TypeScript**, **`@googlemaps/react`**, and modern Google Maps Platform APIs (`<gmp-map>`, `<gmp-advanced-marker>`, `<gmp-place-autocomplete>`, `Place`, `Route.computeRoutes`, `RouteMatrix`, `Circle`, `Polyline`, `InfoWindow`, and `Geocoder`).

## Highlights

- Search for an address or drag the driver pin on the map to set a location and look up its street address via reverse geocoding.
- Find nearby EV charging stations (`electric_vehicle_charging_station`) and auto repair providers (`car_repair`) within a configurable **5 km to 15 km** radius.
- Compare options ranked by live driving arrival time via **Routes API Compute Route Matrix**, with ratings, opening hours, and EV connector counts / kW rates.
- Select a station or provider to render the driving route polyline and turn-by-turn maneuver steps via **Routes API Compute Routes**.

## Google Maps Platform APIs & Classes Used

- **Maps JavaScript API**: `<gmp-map>` (`MapElement`), `<gmp-advanced-marker>` (`AdvancedMarkerElement`), `Circle`, `Polyline`, `InfoWindow`
- **Places API (New)**: `<gmp-place-autocomplete>` (`PlaceAutocompleteElement` with `ongmp-select`), `places:searchNearby`, `places:searchText`, `evChargeOptions`, `regularOpeningHours`
- **Routes API**: `distanceMatrix/v2:computeRouteMatrix`, `directions/v2:computeRoutes` (`Route.computeRoutes`, `RouteMatrix.computeRouteMatrix`)
- **Geocoding API**: Reverse geocoding (`maps/api/geocode/json` & `Geocoder`)

## Getting Started

### 1. Obtain a Google Maps API Key (Zero-Billing Demo Key or Cloud Key)

For fast prototyping without configuring a Cloud billing account, you can mint a free **Maps Demo Key**:

1. Open the [Maps Demo Key quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key (note: Demo Keys have daily limits and are for prototyping only).

For production deployments, create a restricted key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**, and follow the [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Key Restriction Guide](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local` and set:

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

Open `http://127.0.0.1:3000` in your browser.

## Architecture Summary

- **Root Loader Setup ([`app/layout.tsx`](app/layout.tsx))**: Uses `export const dynamic = 'force-dynamic'` and runtime bracket lookup `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` to pass the key to `<MapsSetup>` as a self-closing sibling element with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`.
- **Interactive Client Dashboard ([`components/DispatchDashboard.tsx`](components/DispatchDashboard.tsx))**: Wraps `<gmp-map>`, `<gmp-advanced-marker>`, and `<gmp-place-autocomplete>` inside `<MapsErrorBoundary>` and `<MapsLibraryLoader>` with stable module-level constants (`internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` and `mapId="DEMO_MAP_ID"`).
- **BFF Route Handlers (`app/api/*`)**:
  - [`app/api/places/nearby/route.ts`](app/api/places/nearby/route.ts) — Proxies `places.googleapis.com/v1/places:searchNearby` with explicit `X-Goog-Api-Key` and `X-Goog-FieldMask` headers.
  - [`app/api/places/search-text/route.ts`](app/api/places/search-text/route.ts) — Proxies `places.googleapis.com/v1/places:searchText`.
  - [`app/api/routes/matrix/route.ts`](app/api/routes/matrix/route.ts) — Proxies `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` to sort providers by live driving ETA.
  - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) — Proxies `routes.googleapis.com/directions/v2:computeRoutes` for the active dispatch polyline and turn-by-turn steps.
  - [`app/api/geocode/reverse/route.ts`](app/api/geocode/reverse/route.ts) — Proxies `maps.googleapis.com/maps/api/geocode/json` for pin drag and map-click reverse geocoding.

### Core `@googlemaps/react` Initialization Snippet

```tsx
// app/layout.tsx
import { MapsSetup } from '@googlemaps/react';

export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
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

## Compliance, Attribution & Licensing

- **Terms of Service**: Use of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and EEA terms.
- **Cost Notice**: Usage of Google Maps Platform services may incur costs against your Google Cloud billing account once moving beyond the free Demo Key to production.
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full application output; review and test security, API key restrictions, and Terms of Service compliance before production use.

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
