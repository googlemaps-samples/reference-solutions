# React 18 + Vite + TypeScript (@vis.gl/react-google-maps) — AdvancedMarkerElement, PlaceAutocompleteElement & Routes API (`Rideshare Booking, Fare Estimator & Live Driver Tracking`)

A rideshare booking, fare estimator, and live driver-tracking app set in Los Angeles, built with React 18, Vite, TypeScript, and [`@vis.gl/react-google-maps`](https://visgl.github.io/react-google-maps/). Use it as a starting point for mobility apps that quote trip options, compare fastest vs. eco-friendly routes, and track pickups live.

## Highlights

- **Pre-Seeded Los Angeles Trip Planning:** Resolves Union Station and Santa Monica Pier live via Places API (New) Text Search on initial load and embeds imperative `PlaceAutocompleteElement` widgets (`gmp-select`) for interactive pickup and drop-off editing.
- **Fastest vs. Eco-Friendly Route Comparison:** Calls Routes API v2 (`TRAFFIC_AWARE_OPTIMAL` + `FUEL_EFFICIENT` + `FUEL_CONSUMPTION`) across `GASOLINE`, `HYBRID`, and `ELECTRIC` vehicle emission profiles to display dual polylines and live fuel/energy & $\text{CO}_2$ savings.
- **Transparent Tiered Fare Estimator:** Calculates itemized **Economy**, **Comfort**, and **Green** fares dynamically from real trip distance and duration.
- **Closest Driver Dispatch & Smooth Animation:** Evaluates nearby Los Angeles candidate vehicles with Routes API `computeRouteMatrix`, computes the driver approach polyline, and smoothly animates a heading-rotated custom `AdvancedMarker` (`AdvancedMarkerElement`) along pickup and trip polylines using the Maps JS Geometry library.

## Quickstart Setup

### 1. Obtain a Google Maps Platform API Key

- **Fast Prototyping (No Credit Card Required):** Mint a free zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (see the [Demo Key documentation](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) for daily limits and terms).
- **Production Setup:** Create an API key in [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**, and apply [API key restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npm run dev
```

To test the production bundle locally with the Vite BFF proxy enabled:

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **[`vite.config.ts`](vite.config.ts):** Configures a local Backend-for-Frontend (BFF) proxy middleware in both `vite dev` and `vite preview` for `/api/routes/compute` (`routes.googleapis.com/directions/v2:computeRoutes`), `/api/routes/matrix` (`routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`), and `/api/places/search` (`places.googleapis.com/v1/places:searchText`) with strict `X-Goog-FieldMask` headers and `X-Content-Type-Options` / `X-Frame-Options` security headers.
- **[`src/components/PlaceAutocompleteInput.tsx`](src/components/PlaceAutocompleteInput.tsx):** Imperatively mounts `google.maps.places.PlaceAutocompleteElement` in React 18 using `useRef` + `useEffect` and handles `gmp-select` -> `event.placePrediction.toPlace()` -> `place.fetchFields()`.
- **[`src/services/gmpApi.ts`](src/services/gmpApi.ts):** Orchestrates BFF REST requests with Maps JS SDK (`Place.searchByText`, `Route.computeRoutes`) fallbacks and Geometry polyline decoding (`encoding.decodePath`).
- **[`src/hooks/useDriverAnimation.ts`](src/hooks/useDriverAnimation.ts):** Animates the dispatched vehicle along approach and trip polylines using `geometry.spherical.computeDistanceBetween`, `interpolate`, and `computeHeading` with live ETA countdown.
- **[`src/components/RideshareMapCanvas.tsx`](src/components/RideshareMapCanvas.tsx):** Renders `<Map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), imperative `<RoutePolyline>` overlays, and `<AdvancedMarker>` pins.

### Core Implementation Snippet

```tsx
<GoogleMap
  defaultCenter={LA_CENTER}
  defaultZoom={LA_INITIAL_ZOOM}
  mapId="DEMO_MAP_ID"
  internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
  gestureHandling="greedy"
  style={{ width: '100%', height: '100%' }}
>
  {routes && (
    <RoutePolyline
      path={routes.eco.path}
      strokeColor="#059669"
      strokeOpacity={0.95}
      strokeWeight={6}
    />
  )}
  {driverPosition && (
    <AdvancedMarker position={driverPosition} zIndex={35}>
      <div className="driver-vehicle-puck" style={{ transform: `rotate(${Math.round(driverHeading)}deg)` }} />
    </AdvancedMarker>
  )}
</GoogleMap>
```

## Compliance & Licensing Notice

- Usage of Google Maps Platform products and services is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and may incur costs against your Google Cloud billing account in production.
- Review the [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) before deploying.
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

## Other Framework Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
