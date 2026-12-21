# Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers) (`MapElement`, `AdvancedMarkerElement`, `PlaceAutocompleteElement`, `Geocoder`, `ImageMapType`, `Rectangle`)

A hyperlocal weather, air quality, pollen, and rooftop solar dashboard set in Phoenix, with standalone implementations in 8 web frameworks. Use it as a starting point for environmental monitoring or property sustainability apps.

## Highlights

- Search for any address or city, or click a building on the map, to inspect local conditions.
- Check current weather conditions and multi-day forecasts.
- Review the local Air Quality Index, dominant pollutant, health guidance, an optional air quality map overlay, and tree, grass, and weed pollen levels.
- Inspect rooftop solar panel capacity and annual sunshine hours for the selected building, with a clear status message when coverage is unavailable.

## Architecture Summary

This standalone Next.js 16 (App Router) + React 19 + TypeScript application pairs client-side `@googlemaps/react` web components (`<gmp-map>`, `<gmp-advanced-marker>`, `<gmp-place-autocomplete>`) with secure Next.js Route Handlers (`/api/*`) acting as a Backend-for-Frontend (BFF) proxy for Google Maps Platform REST services:

- **Client Map & Places UI:** [`app/layout.tsx`](app/layout.tsx) renders `<MapsSetup>` with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'` using `export const dynamic = 'force-dynamic'`. [`components/PlaceSearchBox.tsx`](components/PlaceSearchBox.tsx) uses `<gmp-place-autocomplete>` listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`. [`components/EnvironmentalMap.tsx`](components/EnvironmentalMap.tsx) renders `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>`, handles building-click reverse geocoding via `Geocoder`, toggles a WebGL-free `ImageMapType` `US_AQI` tile layer, and highlights the inspected building footprint with `Rectangle`.
- **Server Route Handlers:**
  - `GET /api/weather/current` → Weather API `currentConditions:lookup`
  - `GET /api/weather/forecast` → Weather API `forecast/days:lookup`
  - `POST /api/air-quality/current` → Air Quality API `currentConditions:lookup`
  - `GET /api/air-quality/tiles` → Air Quality API `mapTypes/{mapType}/heatmapTiles/{zoom}/{x}/{y}` (256×256 PNG stream)
  - `GET /api/pollen/forecast` → Pollen API `forecast:lookup`
  - `GET /api/solar/building-insights` → Solar API `buildingInsights:findClosest` (returns clean 404 JSON when outside 50 m building coverage)
  - `POST /api/places/search-text` → Places API (New) `places:searchText` with explicit `X-Goog-FieldMask`

### Core Implementation Snippet

```tsx
// app/layout.tsx (Server Component, dynamic runtime key lookup)
<MapsSetup
  options={{
    key: apiKey,
    v: 'weekly',
    solutionChannel: 'gmp_git_agentsamples_v1.0.0',
  }}
/>

// components/EnvironmentalMap.tsx (Client Component inside <MapsLibraryLoader>)
<gmp-map
  ref={mapRef}
  mapId="DEMO_MAP_ID"
  center={PHOENIX_SEED_CENTER}
  zoom={INITIAL_MAP_ZOOM}
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={MAP_ELEMENT_STYLE}
>
  <gmp-advanced-marker position={markerPosition} title={name}>
    <div className="map-pin-badge">{name}</div>
  </gmp-advanced-marker>
</gmp-map>
```

## Quickstart & API Key Setup

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping without a billing card, generate a **Maps Demo Key**:

1. Open the [Maps Demo Key quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your API key.

> **Note:** The Maps Demo Key has a daily reset limit and is intended for prototyping only. For production usage or full environmental API coverage (Air Quality, Pollen, Solar, Weather, Places, Geocoding, Maps JS), create a key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable the required APIs, and apply [API key restrictions](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

Copy [`.env.example`](.env.example) to `.env.local` and set your key:

```bash
cp .env.example .env.local
```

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

Then open `http://127.0.0.1:3000` in your browser.

## Key Files

- [`app/layout.tsx`](app/layout.tsx) — Dynamic root layout configuring `<MapsSetup>`
- [`app/page.tsx`](app/page.tsx) — Dynamic entry page checking runtime key availability
- [`components/EnvironmentalDashboard.tsx`](components/EnvironmentalDashboard.tsx) — Main client orchestrator and state management
- [`components/EnvironmentalMap.tsx`](components/EnvironmentalMap.tsx) — 2D `<gmp-map>`, `<gmp-advanced-marker>`, `Geocoder`, `ImageMapType`, and Solar `Rectangle`
- [`components/PlaceSearchBox.tsx`](components/PlaceSearchBox.tsx) — `<gmp-place-autocomplete>` search widget (`gmp-select` + `Place.fetchFields`)
- [`components/EnvironmentalSidebar.tsx`](components/EnvironmentalSidebar.tsx) — Weather, 5-day forecast, Air Quality, Pollen, and Solar cards
- [`lib/server/google-maps.ts`](lib/server/google-maps.ts) — Server-side coordinate validation and `X-Goog-Api-Key` proxy helpers

## Compliance & Licensing

- Usage of Google Maps Platform products and services may incur costs against your Google Cloud billing account when moving beyond the free tier or Maps Demo Key.
- Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional and [EEA Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full project output.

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Air Quality API, Pollen API, Solar API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
