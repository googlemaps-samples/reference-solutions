# Single-Venue Storefront, Booking & Get Directions Hub — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components)

Built with **SvelteKit 3 + Svelte 5 + TypeScript**, **`@googlemaps/js-api-loader` v2** (`setOptions` + `importLibrary`), and modern Google Maps Platform APIs: **`google.maps.Map`**, **`AdvancedMarkerElement`**, **`PinElement`**, **`Place.searchByText`**, **`PlaceAutocompleteElement`**, **`Route.computeRoutes`**, **`StreetViewPanorama`**, and **`StreetViewService`**.

A storefront, appointment-booking, and directions app for a dental clinic in San Francisco, with standalone implementations in 8 web frameworks. Use it as a starting point for single-location business pages that help visitors inspect a venue, plan their trip, and book a visit.

## Highlights

- View the clinic on an interactive map alongside its toggleable 3.5 km local home-visit service area (`Circle` overlay) and custom branded `AdvancedMarkerElement` pin.
- Preview the building entrance with a synchronized Street View toggle (`StreetViewService.getPanorama` + `StreetViewPanorama` + `geometry.spherical.computeHeading`).
- Browse live business details including ratings, reviews, opening hours, open-now status, and photos with author attributions via `Place.searchByText`.
- Enter a starting address (`PlaceAutocompleteElement` pre-seeded with **Ferry Building, San Francisco, CA**) to compare **Driving**, **Transit**, and **Walking** routes with live travel time and distance (`Route.computeRoutes`), then submit a non-PHI appointment scheduling request.

## Prerequisites & Setup

1. **Node.js `>=22.0.0`** and npm.
2. **Google Maps Platform API Key** (client-side Maps JavaScript API, Places API (New), Routes API, and Street View):
   - **Zero-Billing Prototyping (Recommended for local testing):**
     1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
     2. Sign in with a Google account (no billing account or Google Cloud project required).
     3. Accept the Maps Demo Project Terms and generate your demo key.
     4. Note: The Maps Demo Key has a daily reset limit and is not intended for production traffic.
   - **Production Key:**
     1. Create an API key in the [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
     2. Enable **Maps JavaScript API**, **Places API (New)**, and **Routes API**.
     3. Restrict your key by HTTP referrer and designated APIs following [API key restriction best practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Google Maps API Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Running Locally

```bash
# 1. Install dependencies
npm install --no-audit --no-fund

# 2. Configure your environment variable
cp .env.example .env
# Edit .env and set PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>

# 3. Typecheck and build
npm run check
npm run build

# 4. Start the development or preview server (bound to 127.0.0.1)
npm run dev
# Or preview the production build:
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture Summary

- **SSR-Safe Browser Loading (`onMount`)**: All Google Maps JavaScript SDK initialization runs strictly inside Svelte's [`onMount`](src/routes/+page.svelte) lifecycle so server-side rendering never touches `window` or `document`.
- **Runtime Public Env (`src/env.ts` + `$app/env/public`)**: `PUBLIC_GOOGLE_MAPS_API_KEY` is declared as a dynamic public variable (`static: false`) in [`src/env.ts`](src/env.ts) and read via `$app/env/public`, allowing `npm run build` to succeed without baking secrets into the static bundle.
- **Usage Attribution**: Every map, autocomplete element, and route request sets `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` and uses `mapId: 'DEMO_MAP_ID'`.
- **Core Implementation Pattern**:

```ts
setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [mapsLib, markerLib, placesLib, routesLib, streetViewLib, geometryLib] = await Promise.all([
	importLibrary('maps'),
	importLibrary('marker'),
	importLibrary('places'),
	importLibrary('routes'),
	importLibrary('streetView'),
	importLibrary('geometry')
]);

const map = new mapsLib.Map(mapElement, {
	center: { lat: 37.7896, lng: -122.4076 },
	zoom: 13,
	mapId: 'DEMO_MAP_ID',
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});

const { places } = await placesLib.Place.searchByText({
	textQuery: '450 Sutter Dental San Francisco',
	fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'regularOpeningHours', 'reviews', 'photos'],
	locationBias: { lat: 37.7896, lng: -122.4076 },
	maxResultCount: 1
});

const { routes } = await routesLib.Route.computeRoutes({
	origin: { lat: 37.7955, lng: -122.3937 },
	destination: places[0],
	travelMode: 'DRIVING',
	fields: ['path', 'legs', 'durationMillis', 'distanceMeters', 'localizedValues'],
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Key Files

- [`src/env.ts`](src/env.ts) — SvelteKit 3 dynamic public environment variable schema (`PUBLIC_GOOGLE_MAPS_API_KEY`)
- [`src/hooks.server.ts`](src/hooks.server.ts) — Server security headers (`X-Content-Type-Options`, `X-Frame-Options`)
- [`src/lib/types.ts`](src/lib/types.ts) — Clinic, origin, route, and booking TypeScript interfaces and coordinates
- [`src/lib/maps.ts`](src/lib/maps.ts) — Channel-safe open-now computation, route fallbacks, and safe DOM marker builder
- [`src/routes/+layout.svelte`](src/routes/+layout.svelte) — Viewport-locked desktop split-screen layout styles
- [`src/routes/+page.svelte`](src/routes/+page.svelte) — Main storefront orchestration (Map, Street View, Places, Autocomplete, Routes)
- [`src/lib/components/ClinicHeader.svelte`](src/lib/components/ClinicHeader.svelte) — Top brand bar, coverage overlay toggle, and Street View toggle
- [`src/lib/components/VenueDetailsCard.svelte`](src/lib/components/VenueDetailsCard.svelte) — Live Places storefront details, photos with attributions, hours, and reviews
- [`src/lib/components/DirectionsPlanner.svelte`](src/lib/components/DirectionsPlanner.svelte) — `PlaceAutocompleteElement` origin search, travel mode selector, and ETA summary
- [`src/lib/components/BookingForm.svelte`](src/lib/components/BookingForm.svelte) — Non-PHI appointment scheduling inquiry form and confirmation state

## Compliance & Licensing

- **Google Maps Platform Terms of Service**: Use of Google Maps Platform services is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0). Usage in production may incur charges against your Google Cloud billing account. All place details, hours, photos, and reviews are fetched live at runtime with required attributions; the appointment form collects scheduling inquiry metadata only (no HIPAA medical records).
- **License Scope**: Any Google-sourced code snippets are provided "as-is" under the Apache 2.0 License (`https://www.apache.org/licenses/LICENSE-2.0`). This license covers only Google-sourced snippets, not the full project output.

## Other Framework Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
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
