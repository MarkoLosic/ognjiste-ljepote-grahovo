import { lazy, Suspense, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// A failed download, such as a lost connection, only affects the search window.
const SearchUnavailable = () => <p role="alert" className="p-5 pr-12 text-sm">Pretraga se nije učitala. Osvježite stranicu.</p>;
const loadPanel = () => import("./SearchPanel").catch(() => ({ default: SearchUnavailable }));
const SearchPanel = lazy(loadPanel);

export function SiteSearch({ closeMenu }: { closeMenu: () => void }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        if (document.querySelector('[role="dialog"]')) return;
        event.preventDefault();
        closeMenu();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [closeMenu]);

  return (
    <Dialog open={open} onOpenChange={next => {
      setOpen(next);
      if (next) closeMenu();
    }}>
      <DialogTrigger asChild>
        <button type="button" title="Pretraži sajt" aria-label="Pretraži sajt" onPointerEnter={() => void loadPanel()} aria-keyshortcuts="Control+k Meta+k"
          className="p-3 rounded-md hover:bg-muted/30">
          <Search size={20} />
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="top-[10dvh] w-[calc(100%-2rem)] max-w-xl translate-y-0 gap-0 overflow-hidden rounded-xl bg-card p-0">
        <DialogTitle className="sr-only">Pretraga sajta</DialogTitle>
          <Suspense fallback={<p role="status" className="p-5 text-sm">Učitavanje pretrage…</p>}>
            <SearchPanel onDone={() => setOpen(false)} />
          </Suspense>
      </DialogContent>
    </Dialog>
  );
}
