# Single-Venue Storefront, Booking & Get Directions Hub — Next.js App Router + TypeScript (`@googlemaps/react` + Route Handlers)

Built with **`AdvancedMarkerElement`**, **`PlaceAutocompleteElement`**, **`Place`**, **`Route.computeRoutes`**, **`StreetViewPanorama`**, **`StreetViewService`**, and Next.js Route Handlers proxying **Places API (New)** and **Routes API v2**.

A storefront, appointment-booking, and directions app for a multi-specialty dental clinic in San Francisco. Use it as a starting point for single-location business pages that help visitors inspect a venue, preview the street entrance, compare travel modes, and schedule a visit.

## Highlights

- View the clinic on an interactive 2D Google Map (`<gmp-map>` with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`) alongside a custom branded `AdvancedMarkerElement` pin and toggleable 3.5 km local home-visit service-area `Circle`.
- Preview the building entrance with a synchronized `StreetViewPanorama` toggle oriented via `StreetViewService.getPanorama` and `spherical.computeHeading`.
- Browse live Google Places business details (ratings, user reviews, weekly opening hours, computed open-now status, and photos streamed through a server-side BFF photo proxy).
- Enter a starting address with `<gmp-place-autocomplete>` (pre-seeded with `Ferry Building, San Francisco, CA`) to compare Driving, Transit, and Walking routes with live travel time, distance, and mode-styled polylines, then submit an appointment booking request.

## Architecture Overview

- **Root Loader (`app/layout.tsx`)**: Marks `export const dynamic = 'force-dynamic'` and renders self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` reading `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` at runtime.
- **Interactive Client Workspace (`components/StorefrontApp.tsx`, `components/MapWorkspace.tsx`, `components/OriginAutocomplete.tsx`)**: Wraps native `<gmp-*>` web components in `<MapsErrorBoundary>` and `<MapsLibraryLoader>` with module-scope constants to prevent camera resets and hydration mismatches.
- **Backend-for-Frontend Route Handlers**:
  - [`app/api/places/search/route.ts`](./app/api/places/search/route.ts) — Proxies `places.googleapis.com/v1/places:searchText` with targeted `X-Goog-FieldMask` headers.
  - [`app/api/places/photo/route.ts`](./app/api/places/photo/route.ts) — Validates photo resource names and streams resized binary images from Places Photo Media with `X-Goog-Api-Key`.
  - [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts) — Proxies `routes.googleapis.com/directions/v2:computeRoutes` for `DRIVE`, `TRANSIT`, and `WALK` modes.

### Core Implementation Snippet

```tsx
import { MapsSetup, MapsLibraryLoader } from '@googlemaps/react';

const LIBRARIES = ['core', 'maps', 'marker', 'places', 'routes', 'streetView', 'geometry'];
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const INITIAL_CENTER = { lat: 37.7896, lng: -122.4076 };

// In app/layout.tsx (Server Component with dynamic = 'force-dynamic')
<MapsSetup options={{ key: apiKey, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />

// In client MapWorkspace.tsx
<MapsLibraryLoader libraries={LIBRARIES} fallback={<div>Loading map...</div>}>
  <gmp-map
    mapId="DEMO_MAP_ID"
    center={INITIAL_CENTER}
    zoom={13}
    internalUsageAttributionIds={ATTRIBUTION_IDS}
  >
    <gmp-advanced-marker position={INITIAL_CENTER} title="450 Sutter Dental" gmpClickable />
  </gmp-map>
</MapsLibraryLoader>
```

## Getting Started

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Maps Demo Key (Fastest for Prototyping, No Billing Card Needed):**
1. Open the [Maps Demo Key quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with your Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key (note: daily reset limit applies; not for production).

**Option B — Production Google Cloud Key:**
1. Create or select a project in [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
3. Restrict your browser key by HTTP referrer and API restrictions following [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

## Key Implementation Files

- [`app/layout.tsx`](./app/layout.tsx) — Dynamic root layout with `<MapsSetup>`
- [`app/page.tsx`](./app/page.tsx) — Server Component entry point
- [`app/globals.css`](./app/globals.css) — Viewport-locked split-screen layout styles
- [`app/api/places/search/route.ts`](./app/api/places/search/route.ts) — Places API (New) Text Search BFF proxy
- [`app/api/places/photo/route.ts`](./app/api/places/photo/route.ts) — Places Photo Media BFF proxy
- [`app/api/routes/compute/route.ts`](./app/api/routes/compute/route.ts) — Routes API v2 `computeRoutes` BFF proxy
- [`components/StorefrontApp.tsx`](./components/StorefrontApp.tsx) — Main storefront, directions, and appointment booking client orchestrator
- [`components/MapWorkspace.tsx`](./components/MapWorkspace.tsx) — `<gmp-map>`, `<gmp-advanced-marker>`, `Circle` overlay, `Polyline`, and `StreetViewPanorama`
- [`components/OriginAutocomplete.tsx`](./components/OriginAutocomplete.tsx) — Pre-seeded `<gmp-place-autocomplete>` origin input
- [`components/MapsErrorBoundary.tsx`](./components/MapsErrorBoundary.tsx) — Retry-capable React Error Boundary
- [`lib/clinic.ts`](./lib/clinic.ts) — Shared types, coordinates, and `computeOpenNowStatus` helper
- [`next.config.ts`](./next.config.ts) — Security headers (`X-Content-Type-Options`, `X-Frame-Options`)

## Compliance & Licensing Notice

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond the free Maps Demo Key.
- **Google Maps Platform Terms of Service:** Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0). Place names, ratings, reviews, hours, and photos are fetched live at runtime with Google attribution and are never hardcoded. The appointment booking form handles non-PHI scheduling inquiry metadata only.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

## Related Sample Implementations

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
