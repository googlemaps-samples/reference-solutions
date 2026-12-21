# Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router — Next.js App Router + TypeScript (`@googlemaps/react` + Route Handlers)

A civic flood and storm hazard monitor, incident reporter, and emergency shelter router set in Miami, with standalone implementations in 8 web frameworks. Use it as a starting point for public-safety portals that combine live hazard tracking with citizen reporting and evacuation guidance.

Built on **Next.js App Router (React 19+)**, **`@googlemaps/react`** (`<MapsSetup>`, `<MapsLibraryLoader>`, `<gmp-map>`), **`deck.gl` (`HeatmapLayer` via `GoogleMapsOverlay` with graceful Canvas 2D fallback)**, **`AdvancedMarkerElement`**, **`PinElement`**, **`Polygon`**, **`Polyline`**, **`InfoWindow`**, **`geometry.poly` / `geometry.encoding`**, and **Next.js Route Handler BFF proxies** for **Places API (New)**, **Routes API v2**, **Geocoding API**, **Elevation API**, and **Weather API**.

## Highlights

- View a heat map of reported storm and flooding incidents alongside active flood-hazard zones.
- Click anywhere on the map to submit a geotagged incident report automatically filled with street address, elevation, and live wind and precipitation conditions.
- Search nearby hospitals and community centers to locate safe shelters.
- Calculate an evacuation route that avoids active flood-hazard zones.

## Architecture Summary

- **Frontend (`src/components/HazardPortalShell.tsx`, `src/components/HazardMapCanvas.tsx`):**
  - Root layout ([`src/app/layout.tsx`](src/app/layout.tsx)) uses `export const dynamic = 'force-dynamic'` and runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` to configure self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />`.
  - [`HazardMapCanvas`](src/components/HazardMapCanvas.tsx) wraps `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>` inside `<MapsErrorBoundary>` and `<MapsLibraryLoader>`, attaches `deck.gl` `GoogleMapsOverlay` + `HeatmapLayer` (falling back gracefully to an HTML5 2D Canvas `OverlayView` when WebGL2 is unavailable), renders active flood-hazard `Polygon` zones, shelter `AdvancedMarkerElement` pins (`PinElement`), and high-contrast evacuation `Polyline` paths.
- **Backend-for-Frontend Route Handlers (`src/app/api/*`):**
  - `POST /api/places/search` ([`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts)) — Proxies Places API (New) `places:searchText` with `X-Goog-Api-Key` and `X-Goog-FieldMask`.
  - `POST /api/routes/compute` ([`src/app/api/routes/compute/route.ts`](src/app/api/routes/compute/route.ts)) — Proxies Routes API v2 `directions/v2:computeRoutes` (supporting `via: true` perimeter bypass waypoints) with explicit `X-Goog-FieldMask`.
  - `GET /api/geocode/reverse` ([`src/app/api/geocode/reverse/route.ts`](src/app/api/geocode/reverse/route.ts)) — Proxies Geocoding API reverse geocoding.
  - `GET /api/elevation` ([`src/app/api/elevation/route.ts`](src/app/api/elevation/route.ts)) — Proxies Elevation API terrain elevation lookup.
  - `GET /api/weather/current` ([`src/app/api/weather/current/route.ts`](src/app/api/weather/current/route.ts)) — Proxies Weather API v1 `currentConditions:lookup`.

### Core Implementation Snippet

```tsx
// src/app/layout.tsx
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

## Getting Started

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Maps Demo Key (Prototyping, No Credit Card Needed):**
1. Visit the [Google Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your Demo Key (subject to daily quota limits; not for production).

**Option B — Production Google Cloud Key:**
1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable: **Maps JavaScript API**, **Places API (New)**, **Routes API**, **Geocoding API**, **Elevation API**, and **Weather API**.
3. Restrict your key by HTTP referrer (client) or IP address (server) and limit enabled APIs per [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Restricting API Keys](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

## Key Files

- [`src/app/layout.tsx`](src/app/layout.tsx) — Dynamic root layout with `<MapsSetup>`
- [`src/app/page.tsx`](src/app/page.tsx) — Entry page checking runtime key presence
- [`src/components/HazardPortalShell.tsx`](src/components/HazardPortalShell.tsx) — Main portal state, parallel telemetry lookups, and flood-bypass route orchestration
- [`src/components/HazardMapCanvas.tsx`](src/components/HazardMapCanvas.tsx) — `<gmp-map>`, `deck.gl` `HeatmapLayer` / Canvas fallback, flood polygons, `AdvancedMarkerElement`, and `Polyline`
- [`src/components/CivicControlSidebar.tsx`](src/components/CivicControlSidebar.tsx) — Incident reporter, route summary, and shelter list UI
- [`src/lib/geo-avoidance.ts`](src/lib/geo-avoidance.ts) — Polygon intersection checks and perimeter via-waypoint detour generator
- [`src/lib/miami-hazards.ts`](src/lib/miami-hazards.ts) — Miami flood-hazard zones and baseline incident density dataset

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

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform APIs and SDKs in this sample is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0), including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0) and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea?utm_campaign=gmp_git_agentsamples_v1.0.0) where applicable.
- **Civic Planning Disclaimer:** This application is a sample/prototyping portal for situational awareness and civic planning only. It must not be used for life-safety emergency dispatch; always follow official local emergency management orders.
- **Billing Notice:** Using Google Maps Platform services in production may incur costs against your Google Cloud billing account.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for reviewing and testing the application for security and Terms of Service compliance.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Elevation API (REST)** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
