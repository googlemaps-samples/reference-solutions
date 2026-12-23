// Runtime configuration fallback for local `ng serve` development.
// In production preview (`node serve-dist.mjs`), `/env-config.js` is served dynamically
// from `process.env.GOOGLE_MAPS_API_KEY` (loaded from `.env`).
window.__GMP_CONFIG__ = window.__GMP_CONFIG__ || {
  googleMapsApiKey: '',
};
