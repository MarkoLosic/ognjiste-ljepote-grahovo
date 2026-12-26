import { usePublishedTrails } from "@/hooks/useClub";
import { useLanguage, navigation } from "@/lib/language";
import { Link } from "react-router-dom";
import { Facebook, Instagram, Mail, MapPin, Phone } from "lucide-react";
import logo from "@/assets/logo-small.png";

const quickLinks = [
  { href: "/", label: "Početna" },
  { href: "/grad-i-sela", label: "Grad i sela" },
  { href: "/grad-i-sela#mapa", label: "Mapa kraja" },
  { href: "/#vrijeme", label: "Vremenska prognoza" },
  { href: "/planine", label: "Planine" },
  { href: "/planine#staze", label: "Planinarske staze" },
  { href: "/grad-i-sela#vodic", label: "Turistički vodič" },
  { href: "/o-nama#podrska", label: "Podrška društvu" },
  { href: "/galerija", label: "Galerija" },
  { href: "/aktivnosti", label: "Aktivnosti" },
  { href: "/o-nama", label: "O nama" },
  { href: "/privatnost", label: "Privatnost" },
];

export function Footer() {
  const {t} = useLanguage();
  const hasTrails = usePublishedTrails().length > 0;
  const extra:Record<string,[string,string]> = {
    "Mapa kraja":["Map","Karte"], "Vremenska prognoza":["Weather","Wetter"],
    "Planinarske staze":["Hiking trails","Wanderwege"], "Turistički vodič":["Visitor guide","Reiseführer"],
    "Podrška društvu":["Support us","Unterstützen"], "Privatnost":["Privacy","Datenschutz"]
  };
  const label = (item:typeof quickLinks[number]) => {
    const link = navigation.find(n=>n.href===item.href);
    return t(item.label,link?.en ?? extra[item.label]?.[0],link?.de ?? extra[item.label]?.[1]);
  };
  return (
    <footer className="bg-foreground text-primary-foreground dark:bg-slate-950 dark:text-slate-100">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
          {/* Brand */}
          <div className="space-y-4">
            <Link to="/" className="inline-block">
              <img 
                src={logo} 
                alt={'Planinarsko Ekološko Društvo "Ognjište Bosansko Grahovo"'} 
                loading="lazy"
                decoding="async"
                width={167}
                height={160}
                className="h-20 w-auto brightness-0 invert"
              />
            </Link>
            <p className="text-primary-foreground/70 text-sm leading-relaxed max-w-sm">
              Otkrijte prirodne ljepote, bogatu baštinu i gostoljubivost našeg kraja.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="font-serif text-lg font-semibold mb-4">{t("Brze veze","Quick links","Direktlinks")}</h2>
            <ul className="space-y-2">
              {quickLinks.filter(link => hasTrails || link.href !== "/planine#staze").map((link) => (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    className="text-primary-foreground/70 hover:text-primary-foreground transition-colors text-sm"
                  >
                    {label(link)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact & Social */}
          <div>
            <h2 className="font-serif text-lg font-semibold mb-4">{t("Kontakt","Contact","Kontakt")}</h2>
            <div className="space-y-3 text-sm text-primary-foreground/70">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 flex-shrink-0" />
                <span>Maršala Tita bb, Bosansko Grahovo</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 flex-shrink-0" />
                <a href="tel:+38765321321" className="hover:text-primary-foreground transition-colors">
                  065/321-321
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 flex-shrink-0" />
                <a href="mailto:ognjistebosanskograhovo@gmail.com" className="[overflow-wrap:anywhere] hover:text-primary-foreground transition-colors">
                  ognjistebosanskograhovo@gmail.com
                </a>
              </div>
            </div>
            <div className="flex gap-4 mt-6">
              <a
                href="https://www.facebook.com/Ognjiste.Bosansko.Grahovo/"
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-primary-foreground/10 hover:bg-primary-foreground/20 transition-colors"
                aria-label="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a
                href="https://www.instagram.com/ognjiste.bosansko.grahovo?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw=="
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-primary-foreground/10 hover:bg-primary-foreground/20 transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </a>
            </div>
          </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-primary-foreground/10 mt-10 pt-8 text-center text-sm text-primary-foreground/50">
          <p>© {new Date().getFullYear()} Planinarsko Ekološko Društvo "Ognjište Bosansko Grahovo". Sva prava zadržana.</p>
        </div>
      </div>
    </footer>
  );
}
