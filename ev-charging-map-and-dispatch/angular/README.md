# On-Demand Local Services & EV Roadside Dispatch — Angular Standalone Components + TypeScript (@angular/google-maps)

Built with **Angular Standalone Components + TypeScript (`@angular/google-maps`)** and modern Google Maps Platform APIs: `AdvancedMarkerElement`, `PinElement`, `PlaceAutocompleteElement`, `Place` (Places API New), `Route` & `RouteMatrix` (Routes API), and `Geocoder` (Geocoding API).

A roadside assistance, mechanic, and EV fast-charging locator set in Seattle, with standalone implementations in multiple web frameworks. Use it as a starting point for on-demand driver support apps that connect stranded or traveling drivers with nearby help.

## Key Capabilities

- Search for an address or drag the driver pin on the map to set a location and look up its street address.
- Find nearby EV charging stations and auto repair providers within a configurable 5 km to 15 km radius.
- Compare options ranked by live driving arrival time, with ratings, opening hours, and charging or service details.
- Select a station or provider to view the driving route and turn-by-turn steps.

## Google Maps Platform Products & Classes Used

- **Maps JavaScript API:** [`GoogleMap`](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0), `MapAdvancedMarker` (`AdvancedMarkerElement`, `PinElement`), `MapCircle`, `MapPolyline`, `MapInfoWindow`, `mapId: "DEMO_MAP_ID"`, `internalUsageAttributionIds: ["gmp_git_agentsamples_v1.0.0"]`
- **Places API (New):** [`PlaceAutocompleteElement`](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new?utm_campaign=gmp_git_agentsamples_v1.0.0) (`gmp-select`), [`Place.searchNearby`](https://developers.google.com/maps/documentation/javascript/nearby-search?utm_campaign=gmp_git_agentsamples_v1.0.0), `Place.searchByText`, `evChargeOptions`, `regularOpeningHours`
- **Routes API:** [`RouteMatrix.computeRouteMatrix`](https://developers.google.com/maps/documentation/javascript/routes/get-a-route-matrix?utm_campaign=gmp_git_agentsamples_v1.0.0) for live driving ETA ranking and [`Route.computeRoutes`](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0) for dispatch polylines and turn-by-turn steps
- **Geocoding API:** [`Geocoder`](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0) reverse geocoding when relocating the driver breakdown pin

## Quickstart Setup

### 1. Obtain a Google Maps Platform API Key

#### Option A: Free Zero-Billing Maps Demo Key (Prototyping Only)

If you do not have a Google Cloud project or billing account configured:

1. Open [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account (no billing card required).
3. Accept the Maps Demo Project Terms when prompted.
4. Generate and copy your demo key.

> **Note:** The Maps Demo Key has a daily reset quota limit, is governed by the Maps Demo Project Terms of Service, and is intended strictly for prototyping—not production use.

#### Option B: Production Google Cloud API Key

1. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, and **Geocoding API** in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Restrict your API key by HTTP referrer and limit it to the four APIs above following [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env
# Edit .env and set GOOGLE_MAPS_API_KEY=your_actual_key

npm install --no-audit --no-fund
npx tsc --noEmit && node --check serve-dist.mjs
npm run build
node serve-dist.mjs --host 127.0.0.1 --port 4200
```

Then open `http://127.0.0.1:4200` in your browser.

## Architecture Summary

- **[`src/app/services/google-maps-dispatch.service.ts`](src/app/services/google-maps-dispatch.service.ts):** Dynamically loads the Maps JavaScript API via `@googlemaps/js-api-loader` (`setOptions` + `importLibrary`) using the runtime key from `/env-config.js`. Encapsulates `Geocoder` reverse geocoding, `Place.searchNearby` discovery (`electric_vehicle_charging_station` and `car_repair`), `RouteMatrix.computeRouteMatrix` ETA sorting, and `Route.computeRoutes` turn-by-turn dispatch routing.
- **[`src/app/app.component.ts`](src/app/app.component.ts) & [`src/app/app.component.html`](src/app/app.component.html):** Standalone Angular component rendering `@angular/google-maps` (`GoogleMap`, `MapAdvancedMarker`, `MapCircle`, `MapPolyline`, `MapInfoWindow`) alongside `PlaceAutocompleteElement` (`CUSTOM_ELEMENTS_SCHEMA`) in a viewport-locked split-screen dispatch dashboard.
- **[`serve-dist.mjs`](serve-dist.mjs):** Lightweight Node.js production preview server bound strictly to `127.0.0.1` that serves Angular's compiled output and injects `GOOGLE_MAPS_API_KEY` from `.env` into `/env-config.js` at runtime with `X-Content-Type-Options: nosniff` and `X-Frame-Options: SAMEORIGIN` headers.

### Core Implementation Snippet

```typescript
setOptions({
  key: apiKey,
  v: 'weekly',
  language: 'en',
  region: 'US',
});

const [, , places, routes] = await Promise.all([
  importLibrary('maps'),
  importLibrary('marker'),
  importLibrary('places'),
  importLibrary('routes'),
]);

const { places: evStations } = await places.Place.searchNearby({
  fields: ['id', 'displayName', 'location', 'rating', 'evChargeOptions', 'regularOpeningHours'],
  locationRestriction: { center, radius: 10_000 },
  includedPrimaryTypes: ['electric_vehicle_charging_station'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});

const { routes: dispatchRoutes } = await routes.Route.computeRoutes({
  origin,
  destination: new places.Place({ id: evStations[0].id }),
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/)
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/) *(current implementation)*
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing Notice

- **Billing Notice:** Usage of Google Maps Platform products and services in production may incur costs against your Google Cloud billing account.
- **Terms of Service:** Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated project output; review and test your integration for security and Terms of Service compliance.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
