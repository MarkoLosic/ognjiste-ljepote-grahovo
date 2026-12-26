import { useEffect, useState } from "react";
import { Languages, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { languages, setLanguage, useLanguage, type Language } from "@/lib/language";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

export function Preferences() {
  const { language, t } = useLanguage();
  const [dark, setDark] = useState(false);
  const [install, setInstall] = useState<InstallEvent>();
  useEffect(() => {
    try {
      setDark(localStorage.getItem("ognjiste-dark") === "true");
    } catch {
      /* no preferences */
    }
    function ready(event: Event) {
      event.preventDefault();
      setInstall(event as InstallEvent);
    }
    window.addEventListener("beforeinstallprompt", ready);
    return () => window.removeEventListener("beforeinstallprompt", ready);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    document.documentElement.lang = language === "sr" ? "sr-Cyrl" : language;
  }, [language]);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 text-sm font-semibold"
          aria-label={(language === "sr" ? "Ћир" : language.toUpperCase()) + " · " + t("Jezik i izgled", "Language and display", "Sprache und Anzeige")}
        >
          <Languages size={18} />
          {language === "sr" ? "Ћир" : language.toUpperCase()}
        </button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md bg-card">
        <DialogTitle className="font-serif text-2xl">
          {t("Jezik i izgled", "Language and display", "Sprache und Anzeige")}
        </DialogTitle>
        <DialogDescription>
          {t(
            "Tekstovi bez prevoda ostaju u originalu.",
            "Untranslated content remains in its original language.",
            "Nicht übersetzte Texte bleiben in der Originalsprache.",
          )}
        </DialogDescription>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(languages).map(([key, name]) => (
            <Button
              key={key}
              translate="no"
              aria-pressed={language === key}
              variant={language === key ? "default" : "outline"}
              onClick={() => setLanguage(key as Language)}
            >
              {name}
            </Button>
          ))}
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setDark(!dark);
            try {
              localStorage.setItem("ognjiste-dark", String(!dark));
            } catch {
              /* session only */
            }
          }}
        >
          {dark ? <Sun /> : <Moon />}
          {dark
            ? t("Svijetli prikaz", "Light mode", "Heller Modus")
            : t("Tamni prikaz", "Dark mode", "Dunkler Modus")}
        </Button>
        {install && (
          <Button
            onClick={() => {
              void install.prompt();
              setInstall(undefined);
            }}
          >
            {t("Instaliraj Ognjište", "Install Ognjište", "Ognjište installieren")}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
