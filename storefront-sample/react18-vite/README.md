# Single-Venue Storefront, Booking & Get Directions Hub — React 18 + Vite + TypeScript (`@vis.gl/react-google-maps`)

A standalone React 18, Vite, and TypeScript single-venue dental clinic storefront, appointment-booking, and get-directions web application built with [`@vis.gl/react-google-maps`](https://visgl.github.io/react-google-maps/) and modern Google Maps Platform APIs (`AdvancedMarkerElement`, `Place.searchByText`, `PlaceAutocompleteElement`, `Route.computeRoutes`, `StreetViewPanorama`, `StreetViewService`, and `Circle`).

## Highlights

- **Interactive Clinic Map & Coverage Overlay:** Centers on **450 Sutter Dental** in San Francisco with a branded `AdvancedMarker` (`AdvancedMarkerElement`), clickable `InfoWindow`, and a toggleable 3.5 km local home-visit service-area `Circle` overlay.
- **Synchronized Street View Entrance Preview:** Uses `StreetViewService.getPanorama` and `geometry.spherical.computeHeading` to orient a `StreetViewPanorama` directly toward the clinic entrance in Map, Split, or Panorama view modes.
- **Live Google Places Storefront Details:** Fetches live clinic rating, user review count, verified Google reviews with author attributions, photos with photographer attributions, collapsible weekly opening hours, and deterministic `weekly`-channel open-now status via `Place.searchByText`.
- **Multi-Modal Get Directions & Booking Form:** Imperatively mounts `PlaceAutocompleteElement` (`gmp-select` + `placePrediction.toPlace().fetchFields()`) pre-seeded with `Ferry Building, San Francisco, CA` to compute Driving, Public Transit, and Walking routes via `Route.computeRoutes` alongside a non-PHI appointment scheduling form.

## Google Maps Platform Products Used

- **Maps JavaScript API** (`v="weekly"`, `mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds=['gmp_git_agentsamples_v1.0.0']`, `AdvancedMarkerElement`, `InfoWindow`, `Circle`, `Polyline`, `StreetViewPanorama`, `StreetViewService`, `spherical`) — [Maps JS Documentation](https://developers.google.com/maps/documentation/javascript?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Places API (New)** (`Place.searchByText`, `PlaceAutocompleteElement`, `place.fetchFields`) — [Places API (New) Documentation](https://developers.google.com/maps/documentation/javascript/place-class-data-fields?utm_campaign=gmp_git_agentsamples_v1.0.0)
- **Routes API** (`Route.computeRoutes`, `route.createPolylines`) — [Routes Library Documentation](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Quickstart & API Key Setup

### 1. Obtain an API Key

- **Fast Prototyping (No Credit Card Required):** Mint a free **Maps Demo Key** by signing in with a Google account at [Maps Demo Key Quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (supports Maps JavaScript API, Places API, and Routes API; subject to daily quota limits and not for production). See [Demo Key Documentation](https://developers.google.com/maps/documentation/javascript/demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Production Setup:** Create an API key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**, and restrict the key by HTTP referrer and API scope per [Restricting an API Key](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment & Run

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your_api_key>

npm install --no-audit --no-fund
npm run dev
```

### 3. Typecheck, Build & Preview

```bash
npx tsc --noEmit
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture & Key Files

- [src/App.tsx](src/App.tsx) — Configures `@vis.gl/react-google-maps` `<APIProvider>` on the `weekly` channel and orchestrates the split-screen storefront workspace.
- [src/hooks/useClinicVenue.ts](src/hooks/useClinicVenue.ts) — Queries `Place.searchByText` for `"450 Sutter Dental San Francisco"` and computes live open-now status without beta-only `Place.isOpen()`.
- [src/hooks/useDirectionsRoute.ts](src/hooks/useDirectionsRoute.ts) — Computes Driving, Transit, and Walking routes via `Route.computeRoutes` with React 18 `<StrictMode>`-safe request deduplication.
- [src/components/DirectionsPlanner.tsx](src/components/DirectionsPlanner.tsx) — Imperatively mounts `PlaceAutocompleteElement` via `useRef` + `useEffect` (preventing React 18 JSX attribute stringification) and handles `gmp-select`.
- [src/components/StorefrontMapPane.tsx](src/components/StorefrontMapPane.tsx) — Renders `<Map>` with `mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, `<AdvancedMarker>`, 3.5 km `Circle` overlay, and `route.createPolylines()`.
- [src/components/StreetViewPanel.tsx](src/components/StreetViewPanel.tsx) — Synchronizes `StreetViewPanorama` at the clinic entrance using `StreetViewService` and `spherical.computeHeading`.
- [src/components/VenueDetailsPanel.tsx](src/components/VenueDetailsPanel.tsx) — Displays live photos with author attributions, ratings, weekly opening hours, and reviews.
- [src/components/BookingForm.tsx](src/components/BookingForm.tsx) — Collects non-PHI appointment scheduling inquiries and checks origin eligibility against the 3.5 km home-visit radius.

### Core Pattern: Imperative `PlaceAutocompleteElement` & `Route.computeRoutes` in React 18

```tsx
const autocomplete = new placesLibrary.PlaceAutocompleteElement();
autocomplete.locationBias = { center: { lat: clinicLat, lng: clinicLng }, radius: 15000 };
autocomplete.internalUsageAttributionIds = ['gmp_git_agentsamples_v1.0.0'];
autocomplete.value = 'Ferry Building, San Francisco, CA';
host.replaceChildren(autocomplete);

autocomplete.addEventListener('gmp-select', (event) => {
  const { placePrediction } = event as google.maps.places.PlacePredictionSelectEvent;
  const place = placePrediction.toPlace();
  void place.fetchFields({ fields: ['id', 'displayName', 'formattedAddress', 'location'] });
});
```

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service:** Usage of Google Maps Platform APIs and SDKs in this project is governed by the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0) (including regional terms and Prohibited Territories). Do not transmit HIPAA-regulated medical records or PHI to Google Maps Platform endpoints, and always preserve Google Maps and author attributions for photos and reviews.
- **Billing Notice:** Using Google Maps Platform services in production may incur charges against your Google Cloud billing account.
- **License Scope:** Any Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0); you are responsible for reviewing and testing the complete application for security and Terms of Service compliance.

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
