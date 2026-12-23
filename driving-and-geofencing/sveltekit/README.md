# Field Workforce Geofenced Attendance & Site Audit Router — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components)

An interactive Austin field workforce attendance verification and multi-site store audit routing application built with **SvelteKit 3**, **Svelte 5**, **TypeScript**, **`@googlemaps/js-api-loader` v2** (`setOptions` + `importLibrary`), **Terra Draw** (`terra-draw` + `terra-draw-google-maps-adapter`), and modern Google Maps Platform classes:

- `google.maps.Map` (`mapId: "DEMO_MAP_ID"`, `internalUsageAttributionIds: ["gmp_git_agentsamples_v1.0.0"]`)
- `google.maps.marker.AdvancedMarkerElement` & `PinElement`
- `google.maps.places.Place` (`Place.searchByText`) & `PlaceAutocompleteElement` (`gmp-select`)
- `google.maps.routes.Route` (`Route.computeRoutes` with `optimizeWaypointOrder: true`)
- `google.maps.Geocoder` (reverse geocoding)
- `google.maps.geometry.poly.containsLocation` (polygon geofence evaluation)

A field workforce attendance check-in and multi-site store audit planner set in Austin, with standalone implementations in multiple web frameworks. Use it as a starting point for operations apps that verify on-site arrivals and plan efficient daily visits.

## Highlights

- View existing Austin client site geofence zones and draw or edit new custom boundary areas on the map using **Terra Draw**.
- Test simulated worker GPS presets inside or outside a geofence to see live entry and exit status and unlock or lock the **Verified Clock-In** badge.
- View the worker's current street address resolved dynamically from coordinates via `Geocoder`.
- Discover live Austin retail audit sites via `Place.searchByText` / `PlaceAutocompleteElement` and generate an optimized multi-stop driving route via `Route.computeRoutes` (`optimizeWaypointOrder: true`) with numbered `AdvancedMarkerElement` stops.

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Zero-Billing Maps Demo Key (Prototyping):**
1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing card required).
3. Accept the Maps Demo Project Terms when prompted.
4. Generate and copy your demo key (note: daily quota limit applies; not for production use). See [Maps Demo Key documentation](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).

**Option B — Production Google Cloud Key:**
1. Create a key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API**.
3. Restrict the key by HTTP referrer and designated APIs following [API key restriction best practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npm run check
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

All Google Maps Platform initialization is guarded inside Svelte's `onMount` lifecycle in [the main page component](src/routes/+page.svelte) so SSR never accesses browser globals, while `PUBLIC_GOOGLE_MAPS_API_KEY` is declared dynamically in [the environment configuration](src/env.ts) and read at runtime via `$app/env/public`. Pre-seeded Austin geofences and worker GPS presets live in [the Austin operational data module](src/lib/austinData.ts), layout and viewport-locked split-screen styles live in [the root stylesheet](src/app.css), and security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`) are attached by [the SvelteKit server hook](src/hooks.server.ts).

```ts
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

setOptions({
  key: apiKey,
  v: 'weekly',
  language: 'en-US',
  region: 'US'
});

const [{ Map }, { AdvancedMarkerElement, PinElement }, { Place }, { Route }, { Geocoder }] =
  await Promise.all([
    importLibrary('maps'),
    importLibrary('marker'),
    importLibrary('places'),
    importLibrary('routes'),
    importLibrary('geocoding'),
    importLibrary('geometry')
  ]);

const map = new Map(mapContainer, {
  center: { lat: 30.2672, lng: -97.7431 },
  zoom: 12,
  mapId: 'DEMO_MAP_ID',
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Other Standalone Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing Notice

- **Terms of Service:** Use of Google Maps Platform APIs and SDKs is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0). Usage of Google Maps Platform services may incur costs against your Google Cloud billing account in production.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
