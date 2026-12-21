# Multi-Modal Commute Comparator & Trail Elevation Tracker — Google Maps Platform Reference (Maps JS 2D, Places (New), Routes API, Eco-Routing, Elevation)

> **Category:** Travel, Navigation & Itineraries | **Solution ID:** `travel-route-comparator` | **Agent Router:** [`AGENTS.md`](./AGENTS.md) | **Catalog:** [`../AGENTS.md`](../AGENTS.md) · [`../BY_API.md`](../BY_API.md) · [`../INDEX.md`](../INDEX.md)

A multi-modal commute comparator and outdoor route elevation tracker centered on Denver and Boulder, with standalone implementations in 9 web frameworks. Use it as a starting point for trip-planning or fitness apps that compare travel modes and terrain difficulty.

With this sample, users can:

- Enter origin and destination points and switch between driving, cycling, walking, and transit.
- Toggle route preferences such as avoiding tolls, avoiding highways, and eco-friendly routing.
- Compare alternative routes on the map alongside travel time and distance cards.
- Inspect an interactive elevation-gain and slope chart for cycling and walking routes, synchronized with a marker on the map as you hover.

> **Google Cloud Billing Key Required:** Uses APIs not covered by the free Maps Demo Key (**Elevation API (REST)**). Enable these APIs on a billed Google Cloud project and restrict your key via [API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

## Google Maps Platform APIs, JS Libraries & Geo Packages

- **Canonical APIs & Libraries:** `Maps JS 2D`, `Places (New)`, `Routes API`, `Eco-Routing`, `Elevation`
- **Maps JS Libraries Used (Union Across Stacks):** `core`, `elevation`, `geometry`, `maps`, `marker`, `places`, `routes`
- **3rd-Party Geo Libraries:** None
- **Photorealistic 3D Map (`<gmp-map-3d>`):** No (2D Vector Map with `mapId`)

## Server-Side BFF Proxy Endpoints

| Method | Route | Upstream GMP Service | Header / FieldMask Rule | Purpose |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/api/places/search` | `places.googleapis.com/v1/places:searchText` | `X-Goog-Api-Key` + `X-Goog-FieldMask: places.id,places.displayName,places.formattedAddress,places.location` | Server-side BFF proxy to Places API (New) searchText for resolving seeded and user-entered Denver/Boulder origin and destination places with explicit X-Goog-Api-Key and X-Goog-FieldMask headers. |
| `POST` | `/api/places/autocomplete` | `places.googleapis.com/v1/places:autocomplete` | `X-Goog-Api-Key` + `X-Goog-FieldMask: suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placeP...` | Server-side BFF proxy to Places API (New) autocomplete biased to the Denver-Boulder Front Range corridor, supporting sessionToken and locationBias. |
| `POST` | `/api/routes/compute` | `routes.googleapis.com/directions/v2:computeRoutes` | `X-Goog-Api-Key` + `X-Goog-FieldMask: routes.routeLabels,routes.distanceMeters,routes.duration,routes.staticDuration,routes.p...` | Server-side BFF proxy to Routes API v2 computeRoutes supporting travelMode (DRIVE, BICYCLE, WALK, TRANSIT), routeModifiers (avoidTolls, avoidHighways), computeAlternativeRoutes, and FUEL_EFFICIENT eco-friendly reference routing. |
| `POST` | `/api/elevation/profile` | `maps.googleapis.com/maps/api/elevation/json` | None (legacy `GET ?path=...&key=`) | Server-side BFF proxy to Elevation API to sample equidistant elevation points along the active cycling or walking route polyline for elevation gain, slope grade %, and synchronized hover marker coordinates. |

## Choose Your Framework (Standalone Implementations)

| Framework | Transport Mode (Code-Detected) | Env Var | BFF Routes | Docs & Code | Screenshot |
| :--- | :--- | :--- | :---: | :--- | :---: |
| [`static-vanilla-js`](./static-vanilla-js/) | Client JS SDK | `GOOGLE_MAPS_API_KEY` | 0 | [README](./static-vanilla-js/README.md) · [AGENTS](./static-vanilla-js/AGENTS.md) | [PNG](./screenshots/static-vanilla-js.png) |
| [`react-vite`](./react-vite/) | Client JS SDK | `VITE_GOOGLE_MAPS_API_KEY` | 0 | [README](./react-vite/README.md) · [AGENTS](./react-vite/AGENTS.md) | [PNG](./screenshots/react-vite.png) |
| [`react18-vite`](./react18-vite/) | Client JS SDK | `VITE_GOOGLE_MAPS_API_KEY` | 0 | [README](./react18-vite/README.md) · [AGENTS](./react18-vite/AGENTS.md) | [PNG](./screenshots/react18-vite.png) |
| [`nextjs`](./nextjs/) | Full-Stack Server BFF | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 4 | [README](./nextjs/README.md) · [AGENTS](./nextjs/AGENTS.md) | [PNG](./screenshots/nextjs.png) |
| [`sveltekit`](./sveltekit/) | Client JS SDK | `PUBLIC_GOOGLE_MAPS_API_KEY` | 0 | [README](./sveltekit/README.md) · [AGENTS](./sveltekit/AGENTS.md) | [PNG](./screenshots/sveltekit.png) |
| [`vue-vite`](./vue-vite/) | Client JS SDK | `VITE_GOOGLE_MAPS_API_KEY` | 0 | [README](./vue-vite/README.md) · [AGENTS](./vue-vite/AGENTS.md) | [PNG](./screenshots/vue-vite.png) |
| [`angular`](./angular/) | Client JS SDK | `GOOGLE_MAPS_API_KEY` | 0 | [README](./angular/README.md) · [AGENTS](./angular/AGENTS.md) | [PNG](./screenshots/angular.png) |
| [`python-fastapi`](./python-fastapi/) | Full-Stack Server BFF | `GOOGLE_MAPS_API_KEY` | 4 | [README](./python-fastapi/README.md) · [AGENTS](./python-fastapi/AGENTS.md) | [PNG](./screenshots/python-fastapi.png) |
| [`nodejs-web`](./nodejs-web/) | Full-Stack Server BFF | `GOOGLE_MAPS_API_KEY` | 4 | [README](./nodejs-web/README.md) · [AGENTS](./nodejs-web/AGENTS.md) | [PNG](./screenshots/nodejs-web.png) |

Full Playwright WebGL & ToS verification matrix: [`verification_report.md`](./verification_report.md).

<details>
<summary>Verified capabilities (automated test checklist)</summary>

- Origin/destination inputs, travel mode selector, and route modifier toggles (tolls/highways/eco) are functional
- Route polylines, travel times, and distances render on load via Routes API
- Elevation API profile chart displays elevation gain and syncs with the map
- No console errors

</details>

---

## Google Maps Platform Compliance & Licensing Notice

1. **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* (Use a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) for zero-cost prototyping on supported APIs only.)
2. **API Key Restrictions:** Restrict browser keys by HTTP referrer and server BFF keys by IP/API via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
3. **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (covers Google-sourced snippets only, not the full generated project).
4. **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or train AI/ML models on GMP content.
