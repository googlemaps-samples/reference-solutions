import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { KeyRound, Compass } from 'lucide-react';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { PlannerWorkspace } from './components/PlannerWorkspace';
import { HAS_VALID_API_KEY, MAPS_LIBRARIES, MAPS_OPTIONS } from './constants/maps';

function MissingKeyScreen() {
  return (
    <div className="missing-key-shell">
      <div className="missing-key-card">
        <div className="missing-key-badge">
          <Compass size={22} />
        </div>
        <h1>Multi-Day Trip Itinerary Planner, Hotels &amp; Time Zone Hub</h1>
        <p className="missing-key-lead">
          Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to load
          live Tokyo attractions, restaurants, hotels, Time Zone clocks, multi-stop Routes API
          polylines, and Street View previews.
        </p>

        <div className="missing-key-steps">
          <h2>
            <KeyRound size={16} />
            Quick Setup (Free Zero-Billing Demo Key Available)
          </h2>
          <ol>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code>
            </li>
            <li>
              Mint a free Maps Demo Key at{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noopener noreferrer"
              >
                mapsplatform.google.com/maps-demo-key
              </a>{' '}
              (no credit card needed)
            </li>
            <li>
              Set <code>VITE_GOOGLE_MAPS_API_KEY=your_key</code> and restart the Vite server
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export function App() {
  if (!HAS_VALID_API_KEY) {
    return <MissingKeyScreen />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={MAPS_LIBRARIES}
          fallback={
            <div className="maps-loading-shell" role="status">
              <div className="loading-spinner" />
              <p>Loading Google Maps Platform libraries &amp; Tokyo itinerary...</p>
            </div>
          }
        >
          <PlannerWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
