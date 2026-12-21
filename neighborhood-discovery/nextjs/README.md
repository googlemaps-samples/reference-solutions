# Hyperlocal Neighborhood Directory & Spot Mapper — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

A neighborhood directory, place comparison, and community spot-mapping app set in Central London, built with **Next.js App Router**, **React 19**, **TypeScript**, **`@googlemaps/react`**, **`<gmp-map>`**, **`<gmp-advanced-marker>`**, **`PinElement`**, **`<gmp-place-autocomplete>` (`PlaceAutocompleteElement`)**, **Places API (New)**, and **Geocoding API** via server-side Route Handlers.

## Features

- **Pre-seeded Central London Discovery:** Launches centered on Covent Garden / West End (`51.5118, -0.1280`, zoom `13`) with a 5 km (`5000 m`) radius circle overlay and live Places API (New) results across **Restaurants**, **Cafes**, **Museums**, and **Parks**.
- **Address Search & Neighborhood Presets:** Search any London address or neighborhood with `<gmp-place-autocomplete>` (`ongmp-select` + `place.fetchFields()`), run forward geocoding via `/api/geocode`, or jump between Central London presets (Covent Garden, Soho, South Bank, Bloomsbury).
- **Color-Coded Custom Markers & Details Drawer:** Renders category-specific `AdvancedMarkerElement` + `PinElement` pins and opens a live details drawer displaying ratings, review counts, price levels, weekly `regularOpeningHours.weekdayDescriptions`, place photos, and recent customer reviews.
- **Side-by-Side Comparison Panel:** Compare up to 3 selected places side by side across rating, review volume, price level, today's opening hours, and street address.
- **Map-Click Reverse Geocoding & Community Spots:** Click anywhere on the map to reverse-geocode the street address, coordinates, and Plus Code via `/api/geocode`, and pin session-scoped community spots onto the map and directory.

## Setup & Local Development

### 1. Obtain a Google Maps Platform API Key

For zero-cost prototyping without setting up a Google Cloud billing account, you can generate a **Maps Demo Key**:

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with your Google account and accept the Maps Demo Project Terms.
3. Click the button to generate and reveal your key.
4. For production deployments, create a restricted key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Geocoding API**, and apply HTTP referrer / IP and API restrictions following the [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and set your key:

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

## Architecture Summary

- **Root Initialization ([`src/app/layout.tsx`](src/app/layout.tsx)):** Marked `export const dynamic = 'force-dynamic'` so `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` is resolved at request time rather than baked at build time. Renders self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />`.
- **Client Map & Places UI ([`src/components/NeighborhoodDiscoveryApp.tsx`](src/components/NeighborhoodDiscoveryApp.tsx), [`src/components/NeighborhoodMap.tsx`](src/components/NeighborhoodMap.tsx), [`src/components/NeighborhoodHeader.tsx`](src/components/NeighborhoodHeader.tsx)):** Wrapped in [`MapsErrorBoundary`](src/components/MapsErrorBoundary.tsx) and `<MapsLibraryLoader libraries={MAPS_LIBRARIES}>`. Uses uncontrolled `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={ATTRIBUTION_IDS}>`, `<gmp-advanced-marker>` with `PinElement`, and `<gmp-place-autocomplete>` with `ongmp-select`.
- **Backend-for-Frontend (BFF) Route Handlers:** Proxies CORS-restricted Google Maps REST Web Services from the Next.js server with `X-Goog-Api-Key`, `X-Goog-FieldMask`, `X-Content-Type-Options: nosniff`, and `X-Frame-Options: SAMEORIGIN`:
  - [`src/app/api/places/nearby/route.ts`](src/app/api/places/nearby/route.ts) → `places.googleapis.com/v1/places:searchNearby`
  - [`src/app/api/places/search/route.ts`](src/app/api/places/search/route.ts) → `places.googleapis.com/v1/places:searchText`
  - [`src/app/api/places/details/route.ts`](src/app/api/places/details/route.ts) → `places.googleapis.com/v1/places/{placeId}`
  - [`src/app/api/places/photo/route.ts`](src/app/api/places/photo/route.ts) → `places.googleapis.com/v1/{name}/media`
  - [`src/app/api/geocode/route.ts`](src/app/api/geocode/route.ts) → `maps.googleapis.com/maps/api/geocode/json`

### Core Map & Marker Snippet

```tsx
<gmp-map
  ref={mapRef}
  id="map-canvas"
  center={INITIAL_CENTER}
  zoom={INITIAL_ZOOM}
  mapId="DEMO_MAP_ID"
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={MAP_STYLE}
>
  {places.map((place) => (
    <PlaceMarker
      key={place.id}
      place={place}
      isSelected={place.id === selectedPlaceId}
      isCompared={comparedSet.has(place.id)}
      onSelect={onSelectPlace}
    />
  ))}
</gmp-map>
```

## Compliance & Licensing

- **Terms of Service:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once moving beyond the [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) into production. Use of this code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional or [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output.

## Related Neighborhood Discovery Samples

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
