import { SiteSearch } from "./SiteSearch";
import { useCallback, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X, User, LogOut, Settings } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useAdmin } from "@/hooks/useAdmin";
import logo from "@/assets/logo-small.png";

const navLinks = [
  { href: "/", label: "Početna" },
  { href: "/grad-i-sela", label: "Grad i sela" },
  { href: "/planine", label: "Planine" },
  { href: "/galerija", label: "Galerija" },
  { href: "/aktivnosti", label: "Aktivnosti" },
  { href: "/o-nama", label: "O nama" },
];

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const closeMenu = useCallback(() => setIsOpen(false), []);
  const location = useLocation();
  const activePath = location.pathname.replace(/\/+$/, "") || "/";
  const { user, signOut } = useAuth();
  const { isAdmin } = useAdmin();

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
              className="h-12 md:h-16 w-auto transition-transform group-hover:scale-105"
            />
          </Link>

          {/* Desktop Navigation */}
          <div className="ml-auto hidden md:flex items-center lg:gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "px-2 lg:px-4 py-2 rounded-md text-sm font-medium transition-colors",
                  activePath === link.href
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                {link.label}
              </Link>
            ))}
            
            {/* Admin Dashboard Link */}
            {user && isAdmin && (
              <Link
                to="/admin"
                aria-label="Admin Dashboard"
                className={cn(
                  "ml-2 p-2 rounded-md transition-colors",
                  activePath === "/admin"
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
                title="Admin Dashboard"
              >
                <Settings className="h-5 w-5" />
              </Link>
            )}
            
            {/* Admin Login/Logout Icon */}
            {user ? (
              <button
                onClick={() => signOut()}
                aria-label="Odjavi se"
                className="ml-1 p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Odjavi se"
              >
                <LogOut className="h-5 w-5" />
              </button>
            ) : (
              <Link
                to="/login"
                aria-label="Admin prijava"
                className="ml-2 p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Admin prijava"
              >
                <User className="h-5 w-5" />
              </Link>
            )}
          </div>

          <div className="ml-auto md:ml-1 flex items-center">
            <SiteSearch closeMenu={closeMenu} />
            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="md:hidden p-2 rounded-md text-foreground hover:bg-muted transition-colors"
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
            className="md:hidden bg-background border-b border-border"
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
              
              {/* Mobile Admin Dashboard Link */}
              {user && isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setIsOpen(false)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 rounded-md text-base font-medium transition-colors",
                    activePath === "/admin"
                      ? "text-primary bg-primary/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Settings className="h-5 w-5" />
                  Admin Dashboard
                </Link>
              )}
              
              {/* Mobile Admin Login/Logout */}
              {user ? (
                <button
                  onClick={() => {
                    signOut();
                    setIsOpen(false);
                  }}
                  className="flex items-center gap-2 w-full px-4 py-3 rounded-md text-base font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <LogOut className="h-5 w-5" />
                  Odjavi se
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-2 px-4 py-3 rounded-md text-base font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <User className="h-5 w-5" />
                  Admin prijava
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}