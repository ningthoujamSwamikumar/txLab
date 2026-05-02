/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Set to the API server's base origin when the frontend is deployed
  // separately from the backend (e.g. VITE_API_URL=https://api.example.com).
  // Leave unset for same-origin / proxied deployments.
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
