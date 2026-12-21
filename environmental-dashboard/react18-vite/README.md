# React 18 + Vite + TypeScript (@vis.gl/react-google-maps) — Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard (`AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Place`, `Geocoder`, `ImageMapType`)

A hyperlocal weather, air quality, pollen, and rooftop solar dashboard set in Phoenix, with standalone implementations in 9 web frameworks. Use it as a starting point for environmental monitoring or property sustainability apps.

## Highlights

- Search for any address or city using `PlaceAutocompleteElement` (`gmp-select`), or click a building on the map, to inspect local conditions.
- Check current weather conditions and 5-day daily forecasts via the Google Maps Platform Weather API.
- Review the local Air Quality Index (AQI), dominant pollutant, pollutant concentrations, demographic health guidance, an optional `US_AQI` `ImageMapType` map overlay, and tree, grass, and weed pollen levels.
- Inspect rooftop solar panel capacity, annual sunshine hours, usable roof area, and carbon offset factor for the selected building via the Solar API, with a clear status message when coverage is unavailable.

## Google Maps Platform Products & Classes Used

- **Maps JavaScript API (`@vis.gl/react-google-maps`)**: `APIProvider`, `Map`, `AdvancedMarker`, `Pin`, `google.maps.ImageMapType`, `google.maps.Rectangle`, `google.maps.Geocoder`
- **Places API (New)**: `PlaceAutocompleteElement` (`gmp-select` + `placePrediction.toPlace().fetchFields()`), `Place.searchByText`, `places:searchText`
- **Weather API**: `currentConditions:lookup`, `forecast/days:lookup`
- **Air Quality API**: `currentConditions:lookup`, `mapTypes/US_AQI/heatmapTiles/{z}/{x}/{y}`
- **Pollen API**: `forecast:lookup`
- **Solar API**: `buildingInsights:findClosest`

## Architecture Summary

The frontend uses React 18 (`^18.3.1`), Vite, TypeScript, and `@vis.gl/react-google-maps` in a viewport-locked split-screen layout:

- **Client Map & Places Layer**: [EnvironmentalMap](src/components/EnvironmentalMap.tsx) renders a 2D vector map (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), resolves the pre-seeded Phoenix City Hall target via `Place.searchByText`, reverse-geocodes clicked building rooftops via `Geocoder`, and overlays `US_AQI` PNG tiles with `google.maps.ImageMapType` (no WebGL required). [PlaceAutocompleteBox](src/components/PlaceAutocompleteBox.tsx) mounts `PlaceAutocompleteElement` imperatively via `useRef` and `useEffect` for React 18 compatibility.
- **Vite Dev/Preview BFF Proxy**: [vite.config.ts](vite.config.ts) registers `/api/*` middleware on both `configureServer` and `configurePreviewServer` (`vite preview`) to proxy Weather, Air Quality (current conditions + heatmap tiles), Pollen, Solar, and Places Text Search requests with `X-Goog-Api-Key` and `X-Goog-FieldMask` headers without exposing REST credentials in tile URLs or browser fetch query strings.

```tsx
// Core Map + Attribution + Imperative PlaceAutocompleteElement pattern
<APIProvider apiKey={apiKey} language="en" region="US">
  <Map
    defaultCenter={{ lat: 33.4484, lng: -112.074 }}
    defaultZoom={16}
    mapId="DEMO_MAP_ID"
    internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
  >
    <AdvancedMarker position={{ lat: activeLocation.lat, lng: activeLocation.lng }}>
      <Pin background="#0f766e" borderColor="#042f2e" glyphColor="#ffffff" />
    </AdvancedMarker>
  </Map>
</APIProvider>
```

## Getting Started

### 1. Obtain a Google Maps Platform API Key

For quick prototyping (no billing card required for supported APIs such as Maps JS, Places, Geocoding, and Weather), generate a free **Maps Demo Key**:

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms.
3. Click to generate and copy your Demo Key.

For full access to **Air Quality API**, **Pollen API**, and **Solar API** in addition to Maps JS, Places, Geocoding, and Weather, create an API key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable all six APIs, and [restrict your API key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

For hot-reloading development mode:

```bash
npm run dev
```

## Compliance & Licensing Notice

- **Terms of Service**: Use of this code and Google Maps Platform services is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms, including [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Billing & Key Security**: Utilizing Google Maps Platform services in production may incur charges against your Google Cloud billing account. Always restrict API keys by HTTP referrer or IP address and allowed API scopes per [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope**: Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated project output.

## All Standalone Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Air Quality API, Pollen API, Solar API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
