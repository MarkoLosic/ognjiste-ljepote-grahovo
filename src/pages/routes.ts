import { matchPath } from "react-router-dom";
import { lazyPage } from "@/lib/lazyPage";

export const routes = [
  { path: "/", Page: lazyPage(() => import("./Home")) },
  { path: "/grad-i-sela", Page: lazyPage(() => import("./GradISela")) },
  { path: "/ostala-sela", Page: lazyPage(() => import("./OstalaSela")) },
  { path: "/planine", Page: lazyPage(() => import("./Planine")) },
  { path: "/galerija", Page: lazyPage(() => import("./Galerija")) },
  { path: "/aktivnosti", Page: lazyPage(() => import("./Aktivnosti")) },
  { path: "/aktivnosti/:activityId", Page: lazyPage(() => import("./Aktivnost")) },
  { path: "/o-nama", Page: lazyPage(() => import("./ONama")) },
  { path: "/privatnost", Page: lazyPage(() => import("./Privatnost")) },
  { path: "/login", Page: lazyPage(() => import("./Login")) },
  { path: "/admin", Page: lazyPage(() => import("./AdminDashboard")) },
];

export async function preloadRoute(pathname: string) {
  await routes.find(({ path }) => matchPath(path, pathname))?.Page.preload();
}
