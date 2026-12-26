import { lazy, useState, type ComponentType } from "react";

type Module = { default: ComponentType };
const RELOADED = "ognjiste-reloaded-at";

/**
 * After a new version is published, the files an open tab still refers to are gone.
 * Reload once to get the current ones. The time limit prevents a reload loop.
 */
function reloadForNewVersion() {
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem(RELOADED)) < 60_000) return false;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/** A page in its own file. `preload` lets the first page render without a loading state. */
export function lazyPage(load: () => Promise<Module>) {
  let loaded: ComponentType | undefined;
  const get = () => load().then((module) => {
    loaded = module.default;
    return module;
  });
  const Lazy = lazy(() => get().catch((error) => {
    // Keep waiting while the browser reloads, instead of flashing an error.
    if (reloadForNewVersion()) return new Promise<Module>(() => {});
    throw error;
  }));
  function Page() {
    // Decided once per visit, so a page is never remounted halfway.
    const [Component] = useState<ComponentType>(() => loaded ?? Lazy);
    return <Component />;
  }
  return Object.assign(Page, { preload: () => get().then(() => undefined, () => undefined) });
}
