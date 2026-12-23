# Agent Instructions — Live Order Tracking (Angular)

This repository is a standalone **Angular Standalone Components + TypeScript (`@angular/google-maps`)** implementation of the **On-Demand Delivery Checkout, Zone Validation & Live Tracker** solution in Chicago.

## Modern Google Maps Platform APIs Enforced

All Google Maps Platform integrations in this codebase use the current, non-deprecated APIs and attribution settings:

- **Loader:** `@googlemaps/js-api-loader` v2 (`setOptions()` + parallel `importLibrary()` for `maps`, `marker`, `places`, `addressValidation`, `routes`, `geometry`, and `core`).
- **Map & Overlays:** `@angular/google-maps` (`GoogleMap`, `MapPolygon`, `MapPolyline`, `MapAdvancedMarker`) configured with `mapId: 'DEMO_MAP_ID'` and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Autocomplete:** `PlaceAutocompleteElement` (`<gmp-place-autocomplete>` with `CUSTOM_ELEMENTS_SCHEMA`) listening to the `gmp-select` event and calling `event.placePrediction.toPlace().fetchFields(...)`.
- **Address Validation:** `AddressValidation.fetchAddressValidation(...)` inspecting weekly-safe verdict fields (`validationGranularity`, `geocodeGranularity`, `addressComplete`, `hasUnconfirmedComponents`, `hasInferredComponents`, `hasReplacedComponents`, `metadata`, and `uspsData`).
- **Geofencing & Encoding:** `google.maps.geometry.poly.containsLocation(...)` and `google.maps.geometry.encoding.encodePath(...)`.
- **Routing:** `Route.computeRoutes(...)` with explicit `fields` mask and `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Static Receipt Map:** Maps Static API (`https://maps.googleapis.com/maps/api/staticmap`) using encoded route polylines and markers.

## Strict Zero-Deprecation Rules for Future Agents

**NEVER** introduce any deprecated or legacy Google Maps Platform APIs into this codebase:

- **NEVER** use `google.maps.Marker` or `<map-marker>` — always use `AdvancedMarkerElement` / `<map-advanced-marker>`.
- **NEVER** use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event — always use `PlaceAutocompleteElement` + `gmp-select` + `Place`.
- **NEVER** use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — always use `Route.computeRoutes`.
- **NEVER** use `@googlemaps/js-api-loader` v1 (`new Loader(...).load()`), `@googlemaps/extended-component-library` (`<gmpx-*>`), `PinElement.element`, or `PinElement.glyph`.
- **NEVER** hardcode `GOOGLE_MAPS_API_KEY` in source files or `environment.ts`, and **NEVER** bind [`serve-dist.mjs`](serve-dist.mjs) to `0.0.0.0` (keep `127.0.0.1`).
- **NEVER** read `beta`-only fields such as `verdict.possibleNextAction` or `place.isOpen()` on the `weekly` channel.

## Key Implementation Files

- [`src/app/app.ts`](src/app/app.ts) — Root standalone component, checkout/validation orchestration, and `requestAnimationFrame` courier interpolation.
- [`src/app/app.html`](src/app/app.html) — Viewport-locked split-screen layout with `<gmp-place-autocomplete>`, `<google-map>`, and receipt card.
- [`src/app/services/maps-loader.service.ts`](src/app/services/maps-loader.service.ts) — Dynamic `@googlemaps/js-api-loader` v2 bootstrapper.
- [`src/app/services/delivery-tracking.service.ts`](src/app/services/delivery-tracking.service.ts) — Address Validation, polygon containment, `Route.computeRoutes`, and Maps Static API URL builder.
- [`src/app/models/delivery.models.ts`](src/app/models/delivery.models.ts) — Chicago kitchen hub, polygon coordinates, fee tier logic, and domain types.
- [`src/app/utils/marker-elements.ts`](src/app/utils/marker-elements.ts) — Safe DOM marker factories (`document.createElement`, no `innerHTML`).
- [`serve-dist.mjs`](serve-dist.mjs) — Local production preview server (`127.0.0.1`) with `/env-config.js` runtime key injection and security headers.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `live-order-tracking` — On-Demand Delivery Checkout, Zone Validation & Live Tracker (Logistics, Dispatch & Tracking)
- **Framework:** `angular` (Angular Standalone Components + TypeScript (@angular/google-maps))
- **Transport Mode:** Client JS SDK + Browser CORS REST
- **API Key Tier:** Billed Google Cloud key required (Address Validation API, Maps Static API)
- **Environment Variable:** `GOOGLE_MAPS_API_KEY` in `.env`
- **Detected JS Libraries:** `addressValidation`, `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Run Note:** Run `npm run build && node serve-dist.mjs --host 127.0.0.1 --port 4176` (`serve-dist.mjs` injects `/env-config.js` from `.env`; plain `ng serve` uses an empty stub).

### Key Implementation Files

- **Map & Markers:** [`src/app/app.html`](./src/app/app.html), [`src/app/app.ts`](./src/app/app.ts)
- **Places, Routes & Geo Services:** [`src/app/app.ts`](./src/app/app.ts), [`src/app/models/delivery.models.ts`](./src/app/models/delivery.models.ts), [`src/app/services/delivery-tracking.service.ts`](./src/app/services/delivery-tracking.service.ts)
- **App Entry & Config:** [`serve-dist.mjs`](./serve-dist.mjs)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit && node --check serve-dist.mjs
# Build
npm run build
# Serve (loopback 127.0.0.1)
node serve-dist.mjs --host 127.0.0.1 --port 4176
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
