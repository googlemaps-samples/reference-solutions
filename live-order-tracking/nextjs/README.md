# On-Demand Delivery Checkout, Zone Validation & Live Tracker — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)

Modern Google Maps Platform implementation built with **`MapsSetup`**, **`MapsLibraryLoader`**, **`<gmp-map>` (`MapElement`)**, **`<gmp-advanced-marker>` (`AdvancedMarkerElement`)**, **`<gmp-place-autocomplete>` (`PlaceAutocompleteElement`)**, **`Place.fetchFields`**, **`google.maps.geometry.poly.containsLocation`**, **Address Validation API v1**, **Routes API v2**, and **Maps Static API**.

A restaurant and grocery delivery checkout and live order-tracking app set in Chicago, with standalone implementations across web frameworks. Use it as a starting point for delivery flows that validate addresses, price trips by distance, and show order progress in real time.

## Highlights

- **Checkout Address Autocomplete & Validation:** Pre-seeded with `401 N Michigan Ave, Chicago, IL 60611`, using `<gmp-place-autocomplete>` (`gmp-select` + `event.placePrediction.toPlace().fetchFields()`) paired with a server-side `/api/address/validate` proxy to `addressvalidation.googleapis.com/v1:validateAddress` (inspecting `validationGranularity`, `geocodeGranularity`, `addressComplete`, property metadata, and USPS CASS/DPV deliverability).
- **Polygon & 8 km Road-Distance Zone Gate:** Verifies whether the validated drop-off coordinate falls inside the Fulton Market Chicago delivery zone polygon (`google.maps.geometry.poly.containsLocation`) and within the 8 km road-distance cap computed via `/api/routes/compute` (`routes.googleapis.com/directions/v2:computeRoutes`).
- **Tiered Delivery Pricing & Traffic-Aware ETA:** Computes dynamic delivery tiers (`$2.99` ≤ 3.0 km, `$4.99` ≤ 5.5 km, `$6.99` ≤ 8.0 km) and traffic-aware ETA.
- **Live Courier Tracking Map:** Renders custom `<gmp-advanced-marker>` pins for the Fulton Market Kitchen Hub (`41.8868, -87.6486`), Customer Drop-Off, and a Courier marker interpolated smoothly along the decoded route polyline via `requestAnimationFrame`.
- **Itemized Order Receipt & Maps Static API Preview:** Generates an itemized receipt card embedding a live PNG route summary map proxied securely through `/api/maps/static-receipt`.

## Architecture Summary

1. **Runtime Loader Setup ([`app/layout.tsx`](app/layout.tsx)):** Uses `export const dynamic = 'force-dynamic'` and runtime `process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']` bracket lookup to render self-closing `<MapsSetup options={{ key, v: 'weekly', solutionChannel: 'gmp_git_agentsamples_v1.0.0' }} />` without baking secrets into static build output.
2. **Interactive Client Workspace ([`components/DeliveryTrackerApp.tsx`](components/DeliveryTrackerApp.tsx)):** Wraps `<gmp-map>`, `<gmp-advanced-marker>`, and `<gmp-place-autocomplete>` inside `<MapsErrorBoundary>` and `<MapsLibraryLoader>` with module-scope constants and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`.
3. **Server-Side BFF Route Handlers:** Keeps API credentials out of browser-to-REST calls and avoids CORS restrictions:
   - [`app/api/address/validate/route.ts`](app/api/address/validate/route.ts) → `POST https://addressvalidation.googleapis.com/v1:validateAddress`
   - [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) → `POST https://routes.googleapis.com/directions/v2:computeRoutes`
   - [`app/api/maps/static-receipt/route.ts`](app/api/maps/static-receipt/route.ts) → `GET https://maps.googleapis.com/maps/api/staticmap`

### Core Implementation Snippet

```tsx
<gmp-map
  ref={mapRef}
  id="live-tracking-map"
  center={INITIAL_MAP_CENTER}
  zoom={INITIAL_MAP_ZOOM}
  mapId="DEMO_MAP_ID"
  internalUsageAttributionIds={ATTRIBUTION_IDS}
  style={{ width: '100%', height: '100%' }}
>
  <gmp-advanced-marker position={KITCHEN_HUB.coords} title={KITCHEN_HUB.name}>
    <div className="marker-pin marker-kitchen">Kitchen Hub</div>
  </gmp-advanced-marker>
  {isDeliverable && decodedPoints.length >= 2 && (
    <gmp-advanced-marker
      ref={courierMarkerRef}
      position={initialCourierPosition}
      title="Live Delivery Courier"
    >
      <div className="marker-pin marker-courier">Courier</div>
    </gmp-advanced-marker>
  )}
</gmp-map>
```

## Key Files

- [`app/layout.tsx`](app/layout.tsx) — Server Component root layout with self-closing `<MapsSetup />`
- [`app/page.tsx`](app/page.tsx) — Dynamic entry page checking API key presence at runtime
- [`app/globals.css`](app/globals.css) — Viewport-locked split-screen layout and marker styling
- [`components/DeliveryTrackerApp.tsx`](components/DeliveryTrackerApp.tsx) — Interactive checkout, polygon validation, courier animation, and receipt UI
- [`components/MapsErrorBoundary.tsx`](components/MapsErrorBoundary.tsx) — Error boundary with retry for Maps SDK loading
- [`lib/delivery-config.ts`](lib/delivery-config.ts) — Chicago polygon coordinates, tiered fee rules, and shared TypeScript types
- [`app/api/address/validate/route.ts`](app/api/address/validate/route.ts) — Address Validation API v1 BFF Route Handler
- [`app/api/routes/compute/route.ts`](app/api/routes/compute/route.ts) — Routes API v2 BFF Route Handler
- [`app/api/maps/static-receipt/route.ts`](app/api/maps/static-receipt/route.ts) — Maps Static API BFF Route Handler
- [`next.config.mjs`](next.config.mjs) — Security headers (`X-Content-Type-Options`, `X-Frame-Options`)

## Setup & Local Verification

### 1. Obtain a Google Maps Platform API Key

For quick zero-billing prototyping, generate a free [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0):

1. Open the [Maps Demo Key page](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) and sign in with a Google account (no credit card required).
2. Accept the Maps Demo Project Terms and copy your generated key.
3. For full production usage (including Address Validation API and Maps Static API), create a key in the [Google Cloud Console Credentials page](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentsamples_v1.0.0), enable **Maps JavaScript API**, **Places API (New)**, **Address Validation API**, **Routes API**, and **Maps Static API**, and follow [API Key Security Best Practices](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
# Edit .env.local and set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=<your_key>
```

### 3. Install, Typecheck, Build, and Run

```bash
npm install --no-audit --no-fund
npx tsc --noEmit
npm run build
npx next start --hostname 127.0.0.1 --port 3000
```

Then open `http://127.0.0.1:3000` in your browser.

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

## Compliance & Licensing

- **Terms of Service:** Usage of Google Maps Platform APIs and generated code is subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0) and [Google Maps Platform Acceptable Use Policy](https://cloud.google.com/maps-platform/terms/aup?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **Billing Notice:** Using Google Maps Platform services in production may incur costs against your Google Cloud billing account. Always restrict your API keys by HTTP referrer or server IP and limit enabled APIs.
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0). This license covers only Google-sourced snippets, not the full generated application output.

<!-- BEGIN GMP-COMPLIANCE-NOTICE -->
---

## Google Maps Platform Compliance & Licensing Notice

- **Cost Notice:** *"Usage of Google Maps Platform products and services may incur costs against your Google Cloud project billing account."* Requires a billed Google Cloud key for **Address Validation API, Maps Static API** (a [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0) covers Maps JS/Places/Routes/Geocoding/Weather prototyping only).
- **API Key Restrictions:** Restrict production keys by HTTP referrer (client) or IP address (server) and allowed APIs via [Add API Key Restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys?utm_campaign=gmp_git_agentsamples_v1.0.0).
- **License Scope:** Google-sourced code snippets are provided "as-is" under the [Apache 2.0 License](https://www.apache.org/licenses/LICENSE-2.0) (applies to Google-sourced snippets only, not the full generated project).
- **Terms of Service:** Subject to the [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentsamples_v1.0.0), [EEA Service Specific Terms](https://cloud.google.com/terms/maps-platform/eea/maps-service-terms?utm_campaign=gmp_git_agentsamples_v1.0.0), and [Prohibited Territories](https://cloud.google.com/maps-platform/terms/maps-prohibited-territories?utm_campaign=gmp_git_agentsamples_v1.0.0). Do not cache non-`place_id` Places data or use GMP content for AI/ML training.
- **Browse Catalog:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../../AGENTS.md`](../../AGENTS.md) · [`../../INDEX.md`](../../INDEX.md)
<!-- END GMP-COMPLIANCE-NOTICE -->
