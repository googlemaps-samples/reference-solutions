# On-Demand Delivery Checkout, Zone Validation & Live Tracker — React 18 + Vite + TypeScript (@vis.gl/react-google-maps)

A standalone restaurant and grocery delivery checkout and live order-tracking web application set in Chicago, built with **React 18**, **Vite**, **TypeScript**, and **`@vis.gl/react-google-maps`** using modern Google Maps Platform APIs: **`AdvancedMarkerElement`** (`<AdvancedMarker>`), **`PlaceAutocompleteElement`** (`gmp-select` + `Place.fetchFields`), **`AddressValidation.fetchAddressValidation`**, **`Route.computeRoutes`**, **`google.maps.geometry.poly.containsLocation`**, and the **Maps Static API**.

## Highlights

- **Checkout Address Autocomplete & Deliverability Validation:** Imperatively mounts Places API (New) `PlaceAutocompleteElement` and verifies address completeness, `validationGranularity`, `geocodeGranularity`, property metadata (`residential` / `business` / `poBox`), and USPS CASS/DPV deliverability via `AddressValidation.fetchAddressValidation`.
- **Delivery Zone Polygon & 8.0 km Road-Distance Enforcement:** Checks whether the validated drop-off coordinate falls inside the Fulton Market Chicago delivery zone `Polygon` (`geometry.poly.containsLocation`) and within the 8.0 km road-distance cap computed via `Route.computeRoutes`.
- **Tiered Delivery Fee & Traffic-Aware ETA:** Prices deliveries by road distance (`$2.99` ≤ 3.0 km, `$4.99` ≤ 5.5 km, `$6.99` ≤ 8.0 km) with traffic-aware driving duration plus kitchen prep time.
- **Live Courier Tracking & Order Receipt:** Renders custom `AdvancedMarker` pins for the Fulton Market Kitchen Hub, Customer Drop-off, and a smoothly animated Courier interpolated along the computed route polyline via `requestAnimationFrame`, paired with an itemized Order Receipt Card featuring a live **Maps Static API** route preview image.

## Quickstart & API Key Setup

### 1. Obtain a Google Maps Platform API Key

**Option A — Free Zero-Billing Maps Demo Key (Prototyping):**
1. Open the [Maps Demo Key quickstart](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Sign in with a Google account and accept the Maps Demo Project Terms (no credit card required).
3. Generate and copy your demo key. *(Note: Demo keys have daily reset limits, are not for production, and support Maps JavaScript API, Places API, Routes API, and Geocoding API. For Address Validation API and Maps Static API, use a standard Google Cloud API key.)*

**Option B — Standard Google Cloud API Key (Full Feature Set):**
1. Create or select a project in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0).
2. Enable **Maps JavaScript API**, **Places API (New)**, **Address Validation API**, **Routes API**, and **Maps Static API**.
3. Follow [API key security best practices](https://developers.google.com/maps/api-security-best-practices?utm_campaign=gmp_git_agentsamples_v1.0.0) to restrict your key by HTTP referrer and allowed APIs.

### 2. Configure & Run Locally

```bash
cp .env.example .env.local
# Edit .env.local and set VITE_GOOGLE_MAPS_API_KEY=<your-api-key>

npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npm run dev
```

For production preview bound strictly to `127.0.0.1`:

```bash
npx vite preview --host 127.0.0.1 --port 4173 --strictPort
```

## Architecture & Core Implementation

- [`src/App.tsx`](src/App.tsx): Wraps the workspace in `<APIProvider>` (`language="en"`, `region="US"`), runs StrictMode-safe `AddressValidation.fetchAddressValidation`, `geometry.poly.containsLocation`, and `Route.computeRoutes` workflows, and drives the `requestAnimationFrame` courier simulation.
- [`src/components/CheckoutAddressForm.tsx`](src/components/CheckoutAddressForm.tsx): Imperatively mounts `PlaceAutocompleteElement` inside `useRef` + `useEffect` (listening to `gmp-select` and calling `place.fetchFields`), renders preset test buttons, the Address Validation verdict panel, and the zone eligibility badge.
- [`src/components/DeliveryDispatchPanel.tsx`](src/components/DeliveryDispatchPanel.tsx): Displays tiered delivery fee, road distance, traffic-aware ETA, corridor steps, and courier dispatch/simulation controls.
- [`src/components/LiveTrackingMap.tsx`](src/components/LiveTrackingMap.tsx): Renders `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />`, manages imperative `Polygon` and `Polyline` overlays via `useRef`, and displays custom `<AdvancedMarker>` pins.
- [`src/components/OrderReceiptCard.tsx`](src/components/OrderReceiptCard.tsx): Renders the itemized Chicago kitchen & grocery receipt and live Maps Static API route summary image.

```tsx
const { routes } = await routesLib.Route.computeRoutes({
  origin: KITCHEN_HUB.location,
  destination: parsedVerdict.location,
  travelMode: 'DRIVING',
  routingPreference: 'TRAFFIC_AWARE',
  fields: [
    'distanceMeters',
    'durationMillis',
    'staticDurationMillis',
    'path',
    'legs',
    'localizedValues',
  ],
  internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
});
```

## Google Maps Platform Compliance & Licensing

- Usage of Google Maps Platform APIs and SDKs may incur costs against your Google Cloud billing account. Review [Maps Platform Pricing](https://developers.google.com/maps/billing-and-pricing/pricing?utm_campaign=gmp_git_agentsamples_v1.0.0) before deploying to production.
- Use of this application is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and applicable regional terms (including [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0)).
- Google-sourced code snippets are provided under the Apache 2.0 License; that license applies only to Google-sourced snippets and not to the full generated application.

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

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Address Validation API, Maps Static API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
