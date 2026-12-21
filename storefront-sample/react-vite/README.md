# Single-Venue Storefront, Booking & Get Directions Hub — React 19 + Vite + TypeScript (`@googlemaps/react`)

A storefront, appointment-booking, and directions app for a dental clinic in San Francisco, built with **React 19 + Vite + TypeScript (`@googlemaps/react`)** using **`<gmp-map>`**, **`AdvancedMarkerElement`** (`<gmp-advanced-marker>`), **`PlaceAutocompleteElement`** (`<gmp-place-autocomplete>`), **`Place.searchByText`**, **`Route.computeRoutes`**, **`Circle`**, and **`StreetViewPanorama`**. Use it as a starting point for single-location business pages that help visitors inspect a venue, plan their trip, and book a visit.

## Highlights

- View the clinic on an interactive 2D Google Map (`<gmp-map mapId="DEMO_MAP_ID">`) alongside its toggleable 3.5 km local home-visit service area (`google.maps.Circle`).
- Preview the building entrance with a synchronized Street View toggle (`StreetViewService` + `StreetViewPanorama` oriented via `spherical.computeHeading`).
- Browse live business details including ratings, reviews, opening hours, timezone-aware open-now status, and attributed photos via **Places API (New)** (`Place.searchByText`).
- Enter a starting address in the pre-seeded **Place Autocomplete** (`<gmp-place-autocomplete>`) to compare driving, transit, and walking routes with travel time and distance (`Route.computeRoutes`), then submit a non-PHI appointment booking request.

## Quickstart

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Maps Demo Key (Prototyping, No Billing Account Required):**
1. Open the [Maps Demo Key portal](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with any Google account and accept the Maps Demo Project Terms.
3. Generate and copy your demo key (supports Maps JavaScript API, Places API (New), and Routes API with daily prototyping quotas; not for production use).

**Option B — Google Cloud Console Key (Production):**
1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
3. Follow the [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) to restrict your key by HTTP referrer and designated APIs.

### 2. Configure Environment & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-api-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run dev
```

To test the production build locally:

```bash
npm run build
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **Loader & Custom Element Registration**: [src/App.tsx](src/App.tsx) mounts a self-closing `<MapsSetup>` near the root with `v: 'weekly'` and `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, paired with [`MapsErrorBoundary`](src/components/MapsErrorBoundary.tsx) and `<MapsLibraryLoader>` loading `['core', 'maps', 'marker', 'places', 'routes', 'streetView', 'geometry']`.
- **Storefront Data & Routing**: [src/components/StorefrontWorkspace.tsx](src/components/StorefrontWorkspace.tsx) queries live venue details once with `Place.searchByText`, computes San Francisco local open/closed status from `regularOpeningHours.periods` in [src/utils/openingHours.ts](src/utils/openingHours.ts) (avoiding beta-only `Place.isOpen()`), and calculates multi-modal routes with `Route.computeRoutes`.
- **Interactive Map & Street View**: [src/components/StorefrontMapStage.tsx](src/components/StorefrontMapStage.tsx) renders `<gmp-map>` with `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`, custom `<gmp-advanced-marker>` pins for the clinic and origin, an imperative `Circle` overlay, `route.createPolylines()`, and a synchronized `StreetViewPanorama`.
- **Origin Autocomplete & Booking**: [src/components/DirectionsPlannerCard.tsx](src/components/DirectionsPlannerCard.tsx) pre-seeds `<gmp-place-autocomplete>` with `'Ferry Building, San Francisco, CA'` and listens to `ongmp-select`, while [src/components/BookingFormCard.tsx](src/components/BookingFormCard.tsx) handles non-PHI appointment scheduling metadata.

### Core Implementation Snippet

```tsx
<MapsSetup options={MAPS_OPTIONS} />
<MapsErrorBoundary>
  <MapsLibraryLoader libraries={REQUIRED_LIBRARIES} fallback={<MapLoadingShell />}>
    <StorefrontWorkspace />
  </MapsLibraryLoader>
</MapsErrorBoundary>
```

```tsx
<gmp-map
  ref={mapElementRef}
  center={CLINIC_DEFAULT_CENTER}
  zoom={13}
  mapId="DEMO_MAP_ID"
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={{ width: '100%', height: '100%', display: 'block' }}
>
  <gmp-advanced-marker
    position={stableClinicPosition}
    title={clinicName}
    gmpClickable
    ongmp-click={handleClinicMarkerClick}
  >
    <div className="clinic-marker-pin">{clinicName}</div>
  </gmp-advanced-marker>
</gmp-map>
```

## Compliance & Licensing Notice

- **Google Maps Platform Terms of Service**: Use of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [Maps Service Specific Terms](https://cloud.google.com/maps-platform/terms/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0). Usage of Google Maps Platform services may incur costs against your Google Cloud billing account when moving beyond free prototyping quotas.
- **No HIPAA / Sensitive Medical Records**: The appointment request form collects non-PHI scheduling metadata only and never sends medical records or patient health information to Google Maps Platform APIs.
- **Apache 2.0 License Scope**: Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`). This license covers only the Google-sourced snippets, not the full generated project output. Developers are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

## Related Framework Implementations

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Prototyping supported with a zero-billing [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) (daily reset quota; not for production).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
