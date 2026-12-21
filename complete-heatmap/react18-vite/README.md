# Disaster Hazard Heatmap, Civic Incident & Safe Shelter Router — React 18 + Vite + TypeScript (@vis.gl/react-google-maps)

Built with **React 18**, **Vite**, **TypeScript**, **`@vis.gl/react-google-maps`**, and modern Google Maps Platform classes (`Map`, `AdvancedMarkerElement`, `PinElement`, `InfoWindow`, `Polygon`, `Polyline`, `Place.searchByText`, `PlaceAutocompleteElement`, `Route.computeRoutes`, `Geocoder`, `ElevationService`, `geometry.poly`, `Weather API v1`, and `deck.gl` `HeatmapLayer` via `GoogleMapsOverlay`).

A civic flood and storm hazard monitor, incident reporter, and emergency shelter router set in Miami, with standalone implementations in 8+ web frameworks. Use it as a starting point for public-safety portals that combine live hazard tracking with citizen reporting and evacuation guidance.

## Highlights

- View a high-density heat map of reported storm and flooding incidents (`@deck.gl/aggregation-layers` `HeatmapLayer` via `GoogleMapsOverlay`, with a graceful non-WebGL2 fallback for headless environments) alongside active flood-hazard zone polygons.
- Click anywhere on the map to submit a geotagged incident report automatically enriched in parallel with street address (`Geocoder`), terrain elevation (`ElevationService`), and live wind and precipitation conditions (`weather.googleapis.com/v1/currentConditions:lookup`).
- Search nearby hospitals and community centers to locate safe shelters via Places API (New) (`Place.searchByText` and `PlaceAutocompleteElement` with `gmp-select`).
- Calculate an evacuation route via `Route.computeRoutes` that verifies polygon intersection using `google.maps.geometry.poly.containsLocation` and injects a safe inland perimeter `via: true` waypoint when needed to avoid active flood-hazard zones.

## Quickstart & API Key Setup

### 1. Obtain a Google Maps API Key

- **Fast Prototyping (No Billing Card Required):** Mint a free [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) by signing in with a Google account and accepting the Maps Demo Project Terms. See the [Maps Demo Key Guide](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) for supported APIs and daily limits.
- **Production Setup:** Create an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, **Geocoding API**, **Elevation API**, and **Weather API**, and follow [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) to restrict your key by HTTP referrer and enabled APIs.

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For local development with hot reload:

```bash
npm run dev
```

## Architecture Summary

- **[`src/App.tsx`](src/App.tsx):** Wraps the workspace in `<APIProvider>` and orchestrates parallel map-click enrichment (`Geocoder`, `ElevationService`, Weather API v1), Places API (New) `Place.searchByText` shelter discovery, and flood-zone-bypass `Route.computeRoutes` detour computation.
- **[`src/components/HazardMapCanvas.tsx`](src/components/HazardMapCanvas.tsx):** Renders `<Map>` (aliased as `GoogleMap` to prevent shadowing global `Map`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `<AdvancedMarker>`, `<Pin>`, and `<InfoWindow>`.
- **[`src/components/DeckHeatmapOverlay.tsx`](src/components/DeckHeatmapOverlay.tsx):** Attaches `GoogleMapsOverlay` + `HeatmapLayer` to the map instance and falls back cleanly to radial vector circles when WebGL2 is unavailable.
- **[`src/components/FloodZonePolygons.tsx`](src/components/FloodZonePolygons.tsx) & [`src/utils/geometryAvoidance.ts`](src/utils/geometryAvoidance.ts):** Manage Miami flood-hazard `google.maps.Polygon` overlays in `useRef` and perform segment-interpolated `google.maps.geometry.poly.containsLocation` checks to generate safe perimeter `via: true` waypoints.
- **[`src/components/PlaceSearchWidget.tsx`](src/components/PlaceSearchWidget.tsx):** Imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` and listens for `gmp-select`.

```tsx
const { routes } = await routesLib.Route.computeRoutes({
  origin,
  destination: shelter.location,
  intermediates: [{ location: safePerimeterPoint, via: true }],
  travelMode: 'DRIVING',
  fields: ['path', 'distanceMeters', 'durationMillis'],
});
```

## Google Maps Platform Documentation

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Places API (New) in Maps JS](https://developers.google.com/maps/documentation/javascript/place-search?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Routes API `Route.computeRoutes`](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0)
- [Weather API `currentConditions:lookup`](https://developers.google.com/maps/documentation/weather/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Compliance & Licensing

- **Terms of Service:** Use of Google Maps Platform APIs in this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0). This sample is intended for civic planning and situational awareness—during real emergencies, follow official local emergency management directives.
- **Usage & Billing Notice:** Calling Google Maps Platform APIs in production may incur charges against your Google Cloud billing account. Always restrict your API keys ([Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

## Standalone Sample Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/) *(current implementation)*
- [`nextjs`](../nextjs/)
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
