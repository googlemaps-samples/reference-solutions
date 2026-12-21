import React, { useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { KeyRound, ExternalLink } from 'lucide-react';
import { RouteComparatorApp } from './components/RouteComparatorApp';

const LIBRARIES = ['core', 'maps', 'marker', 'places', 'routes', 'elevation'];

export const App: React.FC = () => {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const [apiError, setApiError] = useState<string | null>(null);

  const isKeyMissing =
    !apiKey || apiKey === 'your_google_maps_api_key_here';

  if (isKeyMissing) {
    return (
      <div className="missing-key-screen">
        <div className="missing-key-card">
          <div className="missing-key-card__icon">
            <KeyRound size={24} />
          </div>
          <h1>Google Maps API Key Required</h1>
          <p>
            Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
            <code>.env.local</code> to load the Denver–Boulder Multi-Modal
            Commute Comparator &amp; Trail Elevation Tracker.
          </p>
          <ol className="missing-key-steps">
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code>.
            </li>
            <li>
              Get a free prototyping key (no credit card required) via{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Google Maps Demo Key <ExternalLink size={13} />
              </a>
              , or create a standard key in Google Cloud Console with Maps JS,
              Places (New), Routes, and Elevation APIs enabled.
            </li>
            <li>
              Set <code>VITE_GOOGLE_MAPS_API_KEY=...</code> in{' '}
              <code>.env.local</code> and restart Vite.
            </li>
          </ol>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      version="weekly"
      language="en"
      region="US"
      libraries={LIBRARIES}
      onError={(err) => {
        setApiError(
          err instanceof Error
            ? err.message
            : 'Failed to load Google Maps JavaScript API.'
        );
      }}
    >
      {apiError ? (
        <div className="missing-key-screen">
          <div className="missing-key-card">
            <h1>Maps JavaScript API Load Error</h1>
            <p>{apiError}</p>
          </div>
        </div>
      ) : (
        <RouteComparatorApp />
      )}
    </APIProvider>
  );
};

export default App;
