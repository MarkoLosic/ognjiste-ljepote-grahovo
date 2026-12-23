import { SiteSearch } from "./SiteSearch";
import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, ShieldCheck, LogOut } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { usePanelAccess } from "@/hooks/useAdmin";
import logo from "@/assets/logo-small.png";

import { navigation, useLanguage } from "@/lib/language";
import { Preferences } from "./Preferences";

export function Navbar() {
  const {t} = useLanguage();
  const navLinks = navigation.map(link=>({...link,label:t(link.label,link.en,link.de)}));
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  const location = useLocation();
  const activePath = location.pathname.replace(/\/+$/, "") || "/";
  const { signOut } = useAuth();
  const { canOpen, signedIn, loading } = usePanelAccess();
  const adminLabel = canOpen ? t("Admin panel", "Admin panel", "Verwaltung") : t("Admin prijava", "Admin login", "Admin-Anmeldung");
  const logoutLabel = t("Odjavi se", "Sign out", "Abmelden");
  const adminPath = canOpen ? "/admin" : "/login";

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border/50">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center group">
            <img 
              src={logo} 
              alt={'Planinarsko Ekološko Društvo "Ognjište Bosansko Grahovo"'} 
              width={167}
              height={160}
              className="h-12 md:h-16 w-auto dark:brightness-0 dark:invert transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Desktop Navigation */}
          <div className="ml-auto hidden lg:flex items-center lg:gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "px-2 xl:px-4 py-2 rounded-md text-sm font-medium transition-colors",
                  activePath === link.href
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="ml-auto lg:ml-1 flex items-center">
            <Preferences />
            <SiteSearch closeMenu={closeMenu} />
            {!loading && (canOpen || !signedIn) && (
              <Link
                to={adminPath}
                onClick={closeMenu}
                title={adminLabel}
                aria-label={adminLabel}
                aria-current={activePath === adminPath ? "page" : undefined}
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium text-primary transition-colors hover:bg-primary/10",
                  activePath === adminPath && "bg-primary/10"
                )}
              >
                <ShieldCheck aria-hidden="true" size={21} />
                <span className="hidden sm:inline">{t("Admin")}</span>
              </Link>
            )}
            {signedIn && (
              <button
                type="button"
                onClick={() => { closeMenu(); void signOut(); }}
                title={logoutLabel}
                aria-label={logoutLabel}
                className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <LogOut aria-hidden="true" size={20} />
              </button>
            )}
            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="lg:hidden p-2 rounded-md text-foreground hover:bg-muted transition-colors"
              aria-expanded={isOpen}
              aria-label={isOpen ? "Zatvori meni" : "Otvori meni"}
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="lg:hidden bg-background border-b border-border"
          >
            <div className="container mx-auto px-4 py-4 space-y-1 max-h-[calc(100dvh-4rem)] overflow-y-auto">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  onClick={() => setIsOpen(false)}
                  className={cn(
                    "block px-4 py-3 rounded-md text-base font-medium transition-colors",
                    activePath === link.href
                      ? "text-primary bg-primary/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}