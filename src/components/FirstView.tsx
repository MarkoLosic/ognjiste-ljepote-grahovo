import { useState, type ReactNode } from "react";
import { PresenceContext } from "framer-motion";
import { useLocation } from "react-router-dom";

const still = { id: "first-view", initial: false as const, isPresent: true, register: () => () => {} };

/**
 * Shows the first page without entrance animations. They start from transparent, so
 * prerendered text would stay invisible until all scripts had loaded. Pages opened
 * later animate as usual. Also used by scripts/prerender-pages.mjs.
 */
export function FirstView({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [first, setFirst] = useState<string | null>(pathname);
  if (first !== null && first !== pathname) setFirst(null);
  return <PresenceContext.Provider value={first === pathname ? still : null}>{children}</PresenceContext.Provider>;
}
