# AGENTS.md — `logistics-and-routing` (Fleet Telematics, Road-Snapped GPS & Dispatch Dashboard)

> **Category:** Logistics, Dispatch & Tracking | **Back to:** [`../AGENTS.md`](../AGENTS.md) · [`../BY_API.md`](../BY_API.md) · [`../BY_FRAMEWORK.md`](../BY_FRAMEWORK.md) · [`README.md`](./README.md)

## When to Use This Solution as a Reference

- **Best match for:** Roads API `snapToRoads` (raw noisy GPS vs. road-snapped polyline) + `TrafficLayer` + status-coded fleet markers (En Route/Delayed/Idle) + depot-to-hub `RouteMatrix`.
- **Prompt / Search Triggers:** `roads api`, `snapToRoads`, `gps breadcrumbs`, `fleet telematics`, `TrafficLayer`, `depot dispatch`, `route matrix`
- **API Key Requirement:** Requires billed Google Cloud key for: Roads API
- **Verified Modern APIs:** `Maps JS 2D`, `Places (New)`, `Routes API`, `Route Matrix`, `Roads API`

## Per-Framework Entry-Point File Map (Code-Extracted)

Jump directly to the verified source files for your target stack:

### [`static-vanilla-js`](./static-vanilla-js/) — Static HTML + Vanilla JavaScript (Zero-Bundler ES Modules)
- **Transport:** Client + Local Server Proxy (`server.mjs`) | **Env:** `GOOGLE_MAPS_API_KEY` (`.env`) | **Verified:** PASS (1030x844) | **Docs:** [`AGENTS.md`](./static-vanilla-js/AGENTS.md) · [`README.md`](./static-vanilla-js/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`
- **Map & Markers:** [`app.js`](./static-vanilla-js/app.js)
- **Places, Routes & Geo Services:** [`app.js`](./static-vanilla-js/app.js)
- **Backend API Proxy:** [`server.mjs`](./static-vanilla-js/server.mjs)
- **App Entry & Config:** [`index.html`](./static-vanilla-js/index.html)

### [`react-vite`](./react-vite/) — React 19 + Vite + TypeScript (@googlemaps/react)
- **Transport:** Client + Local Proxy (Vite Middleware) | **Env:** `VITE_GOOGLE_MAPS_API_KEY` (`.env.local`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./react-vite/AGENTS.md) · [`README.md`](./react-vite/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/roads/snap`
- **Map & Markers:** [`src/components/TelematicsDashboard.tsx`](./react-vite/src/components/TelematicsDashboard.tsx)
- **Places, Routes & Geo Services:** [`src/components/TelematicsDashboard.tsx`](./react-vite/src/components/TelematicsDashboard.tsx), [`src/types/telematics.ts`](./react-vite/src/types/telematics.ts), [`vite.config.ts`](./react-vite/vite.config.ts)
- **App Entry & Config:** [`index.html`](./react-vite/index.html), [`src/App.tsx`](./react-vite/src/App.tsx), [`vite.config.ts`](./react-vite/vite.config.ts)

### [`react18-vite`](./react18-vite/) — React 18 + Vite + TypeScript (@vis.gl/react-google-maps)
- **Transport:** Client JS SDK | **Env:** `VITE_GOOGLE_MAPS_API_KEY` (`.env.local`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./react18-vite/AGENTS.md) · [`README.md`](./react18-vite/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Map & Markers:** [`src/components/FleetMapCanvas.tsx`](./react18-vite/src/components/FleetMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`server/gmpProxy.ts`](./react18-vite/server/gmpProxy.ts), [`src/components/PlaceAutocompleteInput.tsx`](./react18-vite/src/components/PlaceAutocompleteInput.tsx), [`src/services/gmpLogisticsService.ts`](./react18-vite/src/services/gmpLogisticsService.ts)
- **App Entry & Config:** [`index.html`](./react18-vite/index.html), [`src/App.tsx`](./react18-vite/src/App.tsx), [`vite.config.ts`](./react18-vite/vite.config.ts)

### [`nextjs`](./nextjs/) — Next.js App Router + TypeScript (@googlemaps/react + Route Handlers)
- **Transport:** Full-Stack Server BFF | **Env:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (`.env.local`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./nextjs/AGENTS.md) · [`README.md`](./nextjs/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`
- **Map & Markers:** [`components/DispatchMapCanvas.tsx`](./nextjs/components/DispatchMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`components/FleetDispatchDashboard.tsx`](./nextjs/components/FleetDispatchDashboard.tsx), [`components/HubAutocomplete.tsx`](./nextjs/components/HubAutocomplete.tsx)
- **Backend API Proxy:** [`app/api/places/search/route.ts`](./nextjs/app/api/places/search/route.ts), [`app/api/roads/snap/route.ts`](./nextjs/app/api/roads/snap/route.ts), [`app/api/routes/compute/route.ts`](./nextjs/app/api/routes/compute/route.ts), [`app/api/routes/matrix/route.ts`](./nextjs/app/api/routes/matrix/route.ts)
- **App Entry & Config:** [`app/page.tsx`](./nextjs/app/page.tsx), [`next.config.ts`](./nextjs/next.config.ts)

### [`sveltekit`](./sveltekit/) — SvelteKit + TypeScript (@googlemaps/js-api-loader + Native Web Components)
- **Transport:** Full-Stack Server BFF | **Env:** `PUBLIC_GOOGLE_MAPS_API_KEY` (`.env`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./sveltekit/AGENTS.md) · [`README.md`](./sveltekit/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`
- **Map & Markers:** [`src/lib/components/DispatchMap.svelte`](./sveltekit/src/lib/components/DispatchMap.svelte)
- **Places, Routes & Geo Services:** [`src/lib/components/TopCommandBar.svelte`](./sveltekit/src/lib/components/TopCommandBar.svelte), [`src/lib/maps/services.ts`](./sveltekit/src/lib/maps/services.ts)
- **Backend API Proxy:** [`src/routes/api/places/search/+server.ts`](./sveltekit/src/routes/api/places/search/+server.ts), [`src/routes/api/roads/snap/+server.ts`](./sveltekit/src/routes/api/roads/snap/+server.ts), [`src/routes/api/routes/compute/+server.ts`](./sveltekit/src/routes/api/routes/compute/+server.ts), [`src/routes/api/routes/matrix/+server.ts`](./sveltekit/src/routes/api/routes/matrix/+server.ts)
- **App Entry & Config:** [`src/hooks.server.ts`](./sveltekit/src/hooks.server.ts), [`src/routes/+page.svelte`](./sveltekit/src/routes/+page.svelte), [`svelte.config.js`](./sveltekit/svelte.config.js), [`vite.config.ts`](./sveltekit/vite.config.ts)

### [`vue-vite`](./vue-vite/) — Vue 3 + Vite + TypeScript (@googlemaps/js-api-loader + Custom Elements)
- **Transport:** Client + Local Proxy (Vite Middleware) | **Env:** `VITE_GOOGLE_MAPS_API_KEY` (`.env.local`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./vue-vite/AGENTS.md) · [`README.md`](./vue-vite/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/roads/snap`
- **Map & Markers:** [`src/components/FleetMapCanvas.vue`](./vue-vite/src/components/FleetMapCanvas.vue)
- **Places, Routes & Geo Services:** [`src/components/TopCommandBar.vue`](./vue-vite/src/components/TopCommandBar.vue), [`src/services/dispatchService.ts`](./vue-vite/src/services/dispatchService.ts), [`src/services/roadsService.ts`](./vue-vite/src/services/roadsService.ts)
- **Backend API Proxy:** [`vite.config.ts`](./vue-vite/vite.config.ts)
- **App Entry & Config:** [`index.html`](./vue-vite/index.html), [`src/App.vue`](./vue-vite/src/App.vue)

### [`angular`](./angular/) — Angular Standalone Components + TypeScript (@angular/google-maps)
- **Transport:** Client + Local Server Proxy (`serve-dist.mjs`) | **Env:** `GOOGLE_MAPS_API_KEY` (`.env`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./angular/AGENTS.md) · [`README.md`](./angular/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`
- **Map & Markers:** [`src/app/app.html`](./angular/src/app/app.html)
- **Places, Routes & Geo Services:** [`src/app/app.ts`](./angular/src/app/app.ts), [`src/app/services/telematics-api.service.ts`](./angular/src/app/services/telematics-api.service.ts)
- **Backend API Proxy:** [`serve-dist.mjs`](./angular/serve-dist.mjs)

### [`python-fastapi`](./python-fastapi/) — Python FastAPI Backend + Interactive Web Frontend
- **Transport:** Full-Stack Server BFF | **Env:** `GOOGLE_MAPS_API_KEY` (`.env`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./python-fastapi/AGENTS.md) · [`README.md`](./python-fastapi/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`
- **Map & Markers:** [`static/app.js`](./python-fastapi/static/app.js)
- **Places, Routes & Geo Services:** [`static/app.js`](./python-fastapi/static/app.js)
- **Backend API Proxy:** [`main.py`](./python-fastapi/main.py)
- **App Entry & Config:** [`static/index.html`](./python-fastapi/static/index.html)

### [`nodejs-web`](./nodejs-web/) — Node.js + Express + TypeScript Backend + Interactive Web Frontend
- **Transport:** Full-Stack Server BFF | **Env:** `GOOGLE_MAPS_API_KEY` (`.env`) | **Verified:** PASS (1040x844) | **Docs:** [`AGENTS.md`](./nodejs-web/AGENTS.md) · [`README.md`](./nodejs-web/README.md)
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Actual `/api/*` Proxy Routes:** `/api/places/search`, `/api/roads/snap`, `/api/routes/compute`, `/api/routes/matrix`
- **Map & Markers:** [`public/app.js`](./nodejs-web/public/app.js)
- **Places, Routes & Geo Services:** [`public/app.js`](./nodejs-web/public/app.js)
- **Backend API Proxy:** [`src/server.ts`](./nodejs-web/src/server.ts)
- **App Entry & Config:** [`public/index.html`](./nodejs-web/public/index.html)

## Guardrails Reminder

- Keep `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']` (and `mapId: 'DEMO_MAP_ID'` on 2D maps; omit `mapId` on `<gmp-map-3d>`).
- Never introduce deprecated APIs — see the single authoritative migration guide in [`../BY_API.md`](../BY_API.md#legacy-to-modern-migration-guide).
- Check stack-specific build & runtime pitfalls in [`../BY_FRAMEWORK.md`](../BY_FRAMEWORK.md) before adapting.
