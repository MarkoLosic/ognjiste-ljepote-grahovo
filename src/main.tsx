import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import { preloadRoute } from "./pages/routes";
import "./index.css";

const root = document.getElementById("root")!;
// The offline shell may contain structured data for a different route.
const path = window.location.pathname.replace(/\/+$/, "") || "/";
// The prerendered page stays visible meanwhile.
void preloadRoute(path).then(() => {
  if (root.dataset.prerendered === path) {
    hydrateRoot(root, <App />);
  } else {
    document.getElementById("ld-page")?.remove();
    createRoot(root).render(<App />);
  }
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => console.warn("Offline prikaz nije dostupan."));
  });
}
