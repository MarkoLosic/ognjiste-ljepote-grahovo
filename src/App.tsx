import { ClubProvider } from "@/components/ClubProvider";
import { Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { routes } from "./pages/routes";
import { FirstView } from "@/components/FirstView";
import { PageBoundary } from "@/components/PageBoundary";
import NotFound from "./pages/NotFound";
import { CyrillicText } from "@/components/CyrillicText";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

const queryClient = new QueryClient();

function ScrollOnNavigation() {
  const { pathname, hash, key } = useLocation();
  const navigation = useNavigationType();

  useEffect(() => {
    if (navigation === "POP" && key !== "default") return;
    const target = hash && document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView();
    } else if (navigation === "PUSH") {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, navigation, key]);

  return null;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <CyrillicText />
        <Toaster />
        <Sonner />
        {/* Transitions keep the current page visible while the next one loads. */}
        <BrowserRouter future={{ v7_startTransition: true }}>
          <ClubProvider>
          <PageViewTracker />
          <ScrollOnNavigation />
          <PageBoundary>
            <FirstView>
            {/* scripts/prerender-pages.mjs renders the same Suspense boundary, which hydration needs. */}
            <Suspense fallback={<p role="status" className="p-6">Učitavanje…</p>}>
              <Routes>
                {routes.map(({ path, Page }) => <Route key={path} path={path} element={<Page />} />)}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </FirstView>
          </PageBoundary>
          </ClubProvider>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
