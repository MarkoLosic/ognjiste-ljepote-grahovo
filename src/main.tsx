import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const root = document.getElementById("root")!;
// SPA fallbacks serve the homepage HTML for login, admin and unknown URLs.
const path = window.location.pathname.replace(/\/+$/, "") || "/";
if (root.dataset.prerendered === path) {
  hydrateRoot(root, <App />);
} else {
  document.getElementById("ld-localbusiness-home")?.remove();
  createRoot(root).render(<App />);
}
