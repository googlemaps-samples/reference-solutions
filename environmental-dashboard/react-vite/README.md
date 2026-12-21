# Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard — React 19 + Vite + TypeScript (`@googlemaps/react`) with `<gmp-map>`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Geocoder` & `ImageMapType`

A hyperlocal weather, air quality, pollen, and rooftop solar dashboard set in Phoenix, with standalone implementations in multiple web frameworks. Use it as a starting point for environmental monitoring or property sustainability apps.

## Highlights

- Search for any address or city, or click a building on the map, to inspect local conditions.
- Check current weather conditions and 5-day daily forecasts.
- Review the local Air Quality Index, dominant pollutant, health guidance, an optional US AQI map overlay (`google.maps.ImageMapType`), and tree, grass, and weed pollen levels.
- Inspect rooftop solar panel capacity and annual sunshine hours for the selected building, with a clear status message when coverage is unavailable.

## Google Maps Platform Products Used

- **Maps JavaScript API** (`<gmp-map>` 2D Vector Map with `mapId="DEMO_MAP_ID"`, `<gmp-advanced-marker>` / `AdvancedMarkerElement`, `ImageMapType`, `Rectangle`, `Geocoder`) — [Documentation](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`<gmp-place-autocomplete>` / `PlaceAutocompleteElement` listening to `gmp-select` + `place.fetchFields()`, and server-side `places:searchText`) — [Documentation](https://developers.google.com/maps/documentation/places/web-service/op-overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Geocoding API** (`Geocoder` via `useMapsLibrary('geocoding')` for building-click reverse geocoding) — [Documentation](https://developers.google.com/maps/documentation/javascript/geocoding?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Weather API** (`currentConditions:lookup`, `forecast/days:lookup`) — [Documentation](https://developers.google.com/maps/documentation/weather/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Air Quality API** (`currentConditions:lookup`, `mapTypes/US_AQI/heatmapTiles/{zoom}/{x}/{y}`) — [Documentation](https://developers.google.com/maps/documentation/air-quality/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Pollen API** (`forecast:lookup`) — [Documentation](https://developers.google.com/maps/documentation/pollen/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Solar API** (`buildingInsights:findClosest`) — [Documentation](https://developers.google.com/maps/documentation/solar/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Prerequisites & Setup

1. **Obtain a Google Maps Platform API Key**
   - **Quick Prototyping (No Billing Required):** Mint a free zero-billing **Maps Demo Key** at [Google Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (supports Maps JavaScript API, Places API, Geocoding API, and Weather API with a daily reset limit; not for production).
   - **Full Environmental Suite & Production:** Create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable Maps JavaScript API, Places API (New), Geocoding API, Weather API, Air Quality API, Pollen API, and Solar API, and restrict your key following [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

2. **Configure Environment Variables**
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` and set:
   ```env
   VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
   ```

3. **Install Dependencies & Run**
   ```bash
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

- **React 19 + `@googlemaps/react` Web Components**: [`src/App.tsx`](src/App.tsx) mounts a self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`. [`src/components/PlaceSearchBox.tsx`](src/components/PlaceSearchBox.tsx) and [`src/components/EnvironmentalMap.tsx`](src/components/EnvironmentalMap.tsx) are wrapped in `<MapsErrorBoundary>` + `<MapsLibraryLoader libraries={MAPS_LIBRARIES}>` using stable module-scope constants from [`src/constants/maps.ts`](src/constants/maps.ts).
- **Zero-Deprecation Map & Overlays**: Uses `<gmp-map mapId="DEMO_MAP_ID">` with `internalUsageAttributionIds`, `<gmp-advanced-marker>`, `useMapsLibrary('geocoding')` for building-click reverse geocoding, `google.maps.ImageMapType` for WebGL-free `US_AQI` heatmap tiles, and `google.maps.Rectangle` for Solar API building bounding-box highlights.
- **Vite Dev & Preview `/api/*` BFF Proxy**: [`vite.config.ts`](vite.config.ts) registers Connect middleware on both `configureServer` and `configurePreviewServer` (bound to `127.0.0.1`) to proxy `/api/weather/*`, `/api/air-quality/*`, `/api/pollen/forecast`, `/api/solar/building-insights`, and `/api/places/search-text` with `X-Goog-Api-Key` and `X-Goog-FieldMask` headers and strict input validation.

### Core Implementation Snippet

```tsx
import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';

const MAPS_OPTIONS = {
  key: import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '',
  v: 'weekly' as const,
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};
const LIBRARIES = ['maps', 'marker', 'places', 'geocoding', 'core'] as const;
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const INITIAL_CENTER = { lat: 33.4484, lng: -112.074 };

export function DashboardRoot() {
  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsLibraryLoader libraries={[...LIBRARIES]} fallback={<div>Loading map...</div>}>
        <gmp-map
          mapId="DEMO_MAP_ID"
          center={INITIAL_CENTER}
          zoom={16}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          style={{ width: '100%', height: '100%', minHeight: '520px' }}
        />
      </MapsLibraryLoader>
    </>
  );
}
```

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service:** Use of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond the Maps Demo Key.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`). This license covers only the Google-sourced snippets, not the full generated project output.

## Standalone Sample Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/) *(current implementation)*
- [`react18-vite`](../react18-vite/)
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
