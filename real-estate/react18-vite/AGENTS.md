# AGENTS.md — Real Estate Explorer (`react18-vite`)

## Stack & SDKs
- **Framework:** React 18 (`react@^18.3.1`, `react-dom@^18.3.1`), Vite, TypeScript
- **Google Maps React SDK:** `@vis.gl/react-google-maps` (`<APIProvider>`, `<Map>`, `useMap`, `useMapsLibrary`)
- **Clustering & Drawing:** `@googlemaps/markerclusterer`, `terra-draw`, `terra-draw-google-maps-adapter`

## Modern Google Maps Platform APIs Used
- **Vector Map & Attribution:** `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />`
- **Markers & Clustering:** `google.maps.marker.AdvancedMarkerElement` (`marker.append(...)`, `gmpClickable: true`, `'gmp-click'` event) + `PinElement` (`glyphText`) + `MarkerClusterer` custom `AdvancedMarkerElement` renderer
- **Places API (New):**
  - `PlaceAutocompleteElement` mounted imperatively via `useRef` + `useEffect` listening to `gmp-select` -> `event.placePrediction.toPlace()` -> `place.fetchFields(...)`
  - `Place.searchNearby` (5 km nearby schools, groceries, transit)
  - `Place.searchByText` (workplace destination resolution)
- **Routes API:**
  - `RouteMatrix.computeRouteMatrix` (Driving `TRAFFIC_AWARE` and Transit ETAs)
  - `Route.computeRoutes` (polyline `path` + Demo Key fallback)
- **Street View & Geometry & Geocoding:**
  - `StreetViewPanorama` & `StreetViewService` (`importLibrary('streetView')`)
  - `google.maps.geometry.poly.containsLocation` & `google.maps.geometry.spherical.computeDistanceBetween` (`importLibrary('geometry')`)
  - `google.maps.Polygon` cadastral parcel boundary overlay (`importLibrary('maps')`)
  - `Geocoder` fallback (`importLibrary('geocoding')`)

## Key Implementation Files
- `src/App.tsx`: Root `<APIProvider>` configuration, split-screen state orchestration, spatial polygon filtering
- `src/data/properties.ts`: San Francisco real estate listing catalog and cadastral parcel polygons
- `src/components/SearchFilterBar.tsx`: Top filter bar + imperative `PlaceAutocompleteElement`
- `src/components/PropertyCardList.tsx`: Synchronized scrollable property cards with bidirectional hover
- `src/components/RealEstateMap.tsx`: Vector `<Map>`, clustered price-pill `AdvancedMarkerElement`s, parcel `Polygon`, Terra Draw polygon filter, commute & amenity overlays
- `src/components/ListingDetailPanel.tsx`: Selected property details & parcel metadata
- `src/components/StreetViewPreview.tsx`: Embedded `StreetViewPanorama` neighborhood preview
- `src/components/NearbyAmenitiesPanel.tsx`: Live 5 km `Place.searchNearby` discovery with category tabs
- `src/components/CommuteCalculatorPanel.tsx`: Workplace commute calculator using `RouteMatrix.computeRouteMatrix` and `Route.computeRoutes`

## Strict Guardrails for Future Coding Agents
- **NEVER introduce deprecated or disabled Google Maps Platform APIs:**
  - Do NOT use `google.maps.Marker` (use `AdvancedMarkerElement`).
  - Do NOT use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement`, `AutocompleteSuggestion`, `Place.searchByText`, `Place.searchNearby`).
  - Do NOT listen to `gmp-placeselect` (use `gmp-select`).
  - Do NOT use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / `RouteMatrix.computeRouteMatrix`).
  - Do NOT use `google.maps.drawing` or `google.maps.visualization.HeatmapLayer` (use `terra-draw`).
  - Do NOT use `PinElement.element` or `PinElement.glyph` (pass `PinElement` directly and use `glyphText` / `glyphSrc`).
  - Do NOT install banned wrappers: `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` (`<gmpx-*>`), or `@googlemaps/react` (requires React >=19).
- **Avoid Global `Map` Shadowing:** Never use `new Map()` or `Map<K, V>` in files importing `Map` from `@vis.gl/react-google-maps`; alias the import (`import { Map as GoogleMapView }`) and use `Record<string, T>`.
- **Security:** Never hardcode API keys; always read from `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`. Never use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `real-estate` — Split-Screen Real Estate Search, Parcel Polygon & Commute Explorer (Real Estate & Property Mapping)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** `@googlemaps/markerclusterer`, `terra-draw`

### Key Implementation Files

- **Map & Markers:** [`src/components/RealEstateMap.tsx`](./src/components/RealEstateMap.tsx), [`src/components/StreetViewPreview.tsx`](./src/components/StreetViewPreview.tsx)
- **Places, Routes & Geo Services:** [`src/components/CommuteCalculatorPanel.tsx`](./src/components/CommuteCalculatorPanel.tsx), [`src/components/NearbyAmenitiesPanel.tsx`](./src/components/NearbyAmenitiesPanel.tsx), [`src/components/SearchFilterBar.tsx`](./src/components/SearchFilterBar.tsx)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4179 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
