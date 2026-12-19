import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import Home from "./pages/Home";
import GradISela from "./pages/GradISela";
import OstalaSela from "./pages/OstalaSela";
import Planine from "./pages/Planine";
import Galerija from "./pages/Galerija";
import Aktivnosti from "./pages/Aktivnosti";
import Aktivnost from "./pages/Aktivnost";
import ONama from "./pages/ONama";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import NotFound from "./pages/NotFound";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <PageViewTracker />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/grad-i-sela" element={<GradISela />} />
            <Route path="/ostala-sela" element={<OstalaSela />} />
            <Route path="/planine" element={<Planine />} />
            <Route path="/galerija" element={<Galerija />} />
            <Route path="/aktivnosti" element={<Aktivnosti />} />
            <Route path="/aktivnosti/:activityId" element={<Aktivnost />} />
            <Route path="/o-nama" element={<ONama />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<AdminDashboard />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
