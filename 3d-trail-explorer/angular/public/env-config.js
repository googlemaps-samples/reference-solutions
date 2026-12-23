// Runtime environment fallback for ng serve; serve-dist.mjs serves /env-config.js dynamically from .env.
window.__ENV__ = window.__ENV__ || { GOOGLE_MAPS_API_KEY: '' };
