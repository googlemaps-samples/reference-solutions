# Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components)

Built with **SvelteKit 3**, **Svelte 5**, **TypeScript**, and the modern Google Maps Platform JavaScript SDK (`@googlemaps/js-api-loader` v2 `setOptions` + `importLibrary`) using `Map`, `AdvancedMarkerElement`, `PinElement`, `Place`, `PlaceAutocompleteElement`, `Route.computeRoutes`, `StreetViewPanorama`, and `StreetViewService`.

A multi-day city trip planner and hotel and attraction discovery app set in Tokyo, with standalone implementations in multiple web frameworks. Use it as a starting point for travel apps where visitors discover places, organize daily schedules, and preview stops before going.

## Highlights

- **Live Destination Discovery:** Search a destination city or landmark with `PlaceAutocompleteElement` (`gmp-select`) or switch presets to browse top-rated attractions, restaurants, and nearby hotels via Places API (New) (`Place.searchByText` and `Place.searchNearby`) with live ratings, photos, author attributions, and opening hours.
- **Multi-Day Schedule Organization:** Organize stops into separate **Day 1** (Teal `#0F766E`) and **Day 2** (Amber `#D97706`) itinerary tabs with live reordering and removal.
- **Destination Time Zone Hub:** Check the destination's live local time, IANA/localized time zone name, and UTC offset via the server-side [Time Zone API proxy](src/routes/api/timezone/+server.ts) with graceful `Place.utcOffsetMinutes` fallback.
- **Routes & Street View:** Follow numbered, day-colored `AdvancedMarkerElement` pins with multi-stop route polylines and waypoint optimization (`Route.computeRoutes` + `optimizeWaypointOrder`) and preview selected hotels or landmarks in the embedded `StreetViewPanorama`.

## Prerequisites & Setup

1. **Node.js `>=22.0.0`** and npm installed.
2. **Obtain a Google Maps Platform API Key:**
   - **Fast Prototyping (Maps Demo Key — no billing required):**
     1. Open [Google Maps Platform Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
     2. Sign in with a Google account and accept the Maps Demo Project Terms.
     3. Generate and copy your demo key. *(Note: Maps Demo Keys have daily limits and are not intended for production.)*
   - **Production Key:**
     1. Create a key in the [Google Cloud Console Credentials](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
     2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API**, **Time Zone API**, and **Street View**.
     3. Restrict your key by HTTP referrer and allowed APIs following [API Key Security Best Practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Adding API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
3. **Configure Environment Variables:**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set `PUBLIC_GOOGLE_MAPS_API_KEY` to your key.

4. **Install, Typecheck, Build, and Preview:**

   ```bash
   npm install --no-audit --no-fund
   npm run check
   npm run build
   npx vite preview --host 127.0.0.1 --port 4173 --strictPort
   ```

## Architecture Summary

- **Browser-Guarded Loader ([`src/lib/maps.ts`](src/lib/maps.ts)):** Calls `setOptions()` and `importLibrary()` exclusively inside Svelte's `onMount` lifecycle so SSR never touches `window` or `document`. Reads `PUBLIC_GOOGLE_MAPS_API_KEY` dynamically at runtime via [`src/env.ts`](src/env.ts) and `$app/env/public`.
- **Server-Side Time Zone Endpoint ([`src/routes/api/timezone/+server.ts`](src/routes/api/timezone/+server.ts)):** Proxies Time Zone API requests to `https://maps.googleapis.com/maps/api/timezone/json` without exposing the key in browser REST queries, with security headers configured in [`src/hooks.server.ts`](src/hooks.server.ts).
- **Split-Screen Workspace ([`src/routes/+page.svelte`](src/routes/+page.svelte)):** Locks the desktop workspace to `100vh` with a scrollable left itinerary/discovery sidebar and a right pane housing the 2D `Map` (`mapId: 'DEMO_MAP_ID'`, `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`) and docked 240px `StreetViewPanorama`.

### Core Implementation Snippet

```ts
import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

setOptions({ key: apiKey, v: 'weekly', language: 'en', region: 'US' });

const [{ Map }, { AdvancedMarkerElement, PinElement }, { Route }] = await Promise.all([
	importLibrary('maps'),
	importLibrary('marker'),
	importLibrary('routes')
]);

const map = new Map(mapContainer, {
	center: { lat: 35.6812, lng: 139.7671 },
	zoom: 12,
	mapId: 'DEMO_MAP_ID',
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});

const pin = new PinElement({
	background: '#0F766E',
	borderColor: '#115E59',
	glyphColor: '#FFFFFF',
	glyphText: '1'
});
const marker = new AdvancedMarkerElement({ map, position: { lat: 35.6812, lng: 139.7671 } });
marker.append(pin);

const { routes } = await Route.computeRoutes({
	origin: stops[0].location,
	destination: stops[stops.length - 1].location,
	intermediates: stops.slice(1, -1).map((s) => ({ location: s.location })),
	travelMode: 'DRIVING',
	optimizeWaypointOrder: true,
	fields: ['path', 'distanceMeters', 'durationMillis', 'legs', 'optimizedIntermediateWaypointIndices'],
	internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']
});
```

## Google Maps Platform Products Used

- [Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Map`, `AdvancedMarkerElement`, `PinElement`, `Polyline`, `InfoWindow`, `StreetViewPanorama`, `StreetViewService`)
- [Places API (New)](https://developers.google.com/maps/documentation/javascript/place-class-overview?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Place.searchByText`, `Place.searchNearby`, `PlaceAutocompleteElement`, `Place.fetchFields`, Place Photos)
- [Routes API](https://developers.google.com/maps/documentation/javascript/routes/get-a-route?utm_campaign=gmp_git_agentsamples_v1.0.0) (`Route.computeRoutes` with `optimizeWaypointOrder`)
- [Time Zone API](https://developers.google.com/maps/documentation/timezone/overview?utm_campaign=gmp_git_agentsamples_v1.0.0)

## Related Sample Implementations

- [`static-vanilla-js`](../static-vanilla-js/)
- [`react-vite`](../react-vite/)
- [`react18-vite`](../react18-vite/)
- [`nextjs`](../nextjs/)
- [`sveltekit`](../sveltekit/) *(current implementation)*
- [`vue-vite`](../vue-vite/)
- [`angular`](../angular/)
- [`python-fastapi`](../python-fastapi/)
- [`nodejs-web`](../nodejs-web/)

## Compliance & Licensing

- **Cost Notice:** Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account once you move beyond prototyping with the free Maps Demo Key.
- **Terms of Service:** Use of this application and Google Maps Platform data is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), including applicable regional terms and prohibited territories.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only the Google-sourced snippets, not the full generated project output. You are responsible for review and testing to ensure security and compliance with relevant Terms of Service.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Time Zone API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
