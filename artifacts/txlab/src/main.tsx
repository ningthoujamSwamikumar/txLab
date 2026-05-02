import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setBaseUrl } from "@workspace/api-client-react";

// When VITE_API_URL is set, all /api/* requests go to that origin instead of
// the same origin as the frontend. Leave it unset when the frontend and backend
// are served from the same origin (or proxied together), which is the default
// for both local development and Replit deployment.
//
// Example:  VITE_API_URL=https://api.txlab.example.com
const apiUrl = import.meta.env.VITE_API_URL;
console.log("apiUrl:", apiUrl);
if (apiUrl) {
    setBaseUrl(apiUrl);
}

createRoot(document.getElementById("root")!).render(<App />);
