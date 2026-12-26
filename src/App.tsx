import { ClubProvider } from "@/components/ClubProvider";
import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import Home from "./pages/Home";
import GradISela from "./pages/GradISela";
import OstalaSela from "./pages/OstalaSela";
import Planine from "./pages/Planine";
import Galerija from "./pages/Galerija";
import Aktivnosti from "./pages/Aktivnosti";
import Aktivnost from "./pages/Aktivnost";
import ONama from "./pages/ONama";
import Privatnost from "./pages/Privatnost";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import { CyrillicText } from "@/components/CyrillicText";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

const queryClient = new QueryClient();
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));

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
        <BrowserRouter>
          <ClubProvider>
          <PageViewTracker />
          <ScrollOnNavigation />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/grad-i-sela" element={<GradISela />} />
            <Route path="/ostala-sela" element={<OstalaSela />} />
            <Route path="/planine" element={<Planine />} />
            <Route path="/galerija" element={<Galerija />} />
            <Route path="/aktivnosti" element={<Aktivnosti />} />
            <Route path="/aktivnosti/:activityId" element={<Aktivnost />} />
            <Route path="/o-nama" element={<ONama />} />
            <Route path="/privatnost" element={<Privatnost />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={
              <Suspense fallback={<p role="status">Učitavanje...</p>}>
                <AdminDashboard />
              </Suspense>
            } />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </ClubProvider>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
