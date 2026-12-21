import { APIProvider } from '@vis.gl/react-google-maps';
import { KeyRound } from 'lucide-react';
import { RideshareWorkspace } from './components/RideshareWorkspace';

const MAPS_LIBRARIES: ('places' | 'routes' | 'geometry' | 'marker')[] = [
  'places',
  'routes',
  'geometry',
  'marker',
];

export function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';
  const hasValidKey = Boolean(apiKey && apiKey !== 'your_google_maps_api_key_here');

  if (!hasValidKey) {
    return (
      <main className="missing-key-shell">
        <div className="missing-key-card">
          <div className="missing-key-icon">
            <KeyRound size={24} />
          </div>
          <h1>Google Maps Platform API Key Required</h1>
          <p>
            Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to load the
            Los Angeles Rideshare Booking, Eco Routing &amp; Live Driver Tracking app.
          </p>
          <ol className="missing-key-steps">
            <li>
              Obtain a free zero-billing{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Maps Demo Key
              </a>{' '}
              or a Google Cloud Console key with <strong>Maps JavaScript API</strong>,{' '}
              <strong>Places API (New)</strong>, and <strong>Routes API</strong> enabled.
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code> and set{' '}
              <code>VITE_GOOGLE_MAPS_API_KEY=your_key</code>.
            </li>
            <li>Restart the Vite dev or preview server and reload this page.</li>
          </ol>
        </div>
      </main>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      libraries={MAPS_LIBRARIES}
      language="en"
      region="US"
    >
      <RideshareWorkspace />
    </APIProvider>
  );
}

export default App;
