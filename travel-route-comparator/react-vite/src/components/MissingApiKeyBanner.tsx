import { KeyRound, ExternalLink } from 'lucide-react';

export function MissingApiKeyBanner() {
  return (
    <div className="missing-key-shell">
      <div className="missing-key-card">
        <div className="missing-key-badge">
          <KeyRound size={20} />
          <span>API Key Required</span>
        </div>
        <h1>Configure VITE_GOOGLE_MAPS_API_KEY</h1>
        <p>
          This standalone React 19 + Vite workspace loads live places, routes,
          and terrain elevation from Google Maps Platform. Add your key to{' '}
          <code>.env.local</code> and restart the dev/preview server:
        </p>
        <pre className="missing-key-pre">
          VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
        </pre>
        <p className="missing-key-sub">
          Need a free zero-billing key for prototyping? Mint a{' '}
          <a
            href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
            target="_blank"
            rel="noreferrer"
          >
            Google Maps Demo Key <ExternalLink size={13} />
          </a>{' '}
          (no credit card required), or enable Maps JavaScript API, Places API
          (New), Routes API, and Elevation API in Google Cloud Console.
        </p>
      </div>
    </div>
  );
}
