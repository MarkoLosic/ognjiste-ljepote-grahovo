import { usePublishedTrails } from "@/hooks/useClub";
import { kinds } from "@/lib/club";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { searchSite, type SearchEntry } from "@/lib/siteSearch";

async function activityIndex(signal: AbortSignal): Promise<SearchEntry[]> {
  const { data, error } = await supabase.from("activities")
    .select("id, title, description").order("created_at", { ascending: false }).abortSignal(signal);
  if (error) throw error;
  return data.map(item => ({
    title: item.title, text: item.description, kind: "Aktivnost", href: "/aktivnosti/" + item.id,
  }));
}

async function photoIndex(signal: AbortSignal): Promise<SearchEntry[]> {
  const { data, error } = await supabase.from("gallery_images")
    .select("id, title, alt_text, seo_title, seo_description, description").order("created_at", { ascending: false }).abortSignal(signal);
  if (error) throw error;
  return data.map(item => ({
    title: item.seo_title || item.title || item.alt_text || "Fotografija",
    text: [item.title, item.alt_text, item.description, item.seo_description].join(" "),
    kind: "Fotografija",
    href: "/galerija#foto-" + item.id,
  }));
}

export function SiteSearch({ closeMenu }: { closeMenu: () => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const options = { enabled: open, staleTime: 60_000, retry: false };
  const activities = useQuery({ ...options, queryKey: ["search", "activities"], queryFn: ({ signal }) => activityIndex(signal) });
  const photos = useQuery({ ...options, queryKey: ["search", "photos"], queryFn: ({ signal }) => photoIndex(signal) });
  const published = usePublishedTrails();
  const trails = open ? published.map(item=>({
    title:item.title, text:item.body, kind:kinds.trail, href:"/planine?staza="+item.id+"#staze",
  })) : [];
  const results = open ? searchSite(query, [...trails,...(activities.data ?? []), ...(photos.data ?? [])]) : [];
  const loading = activities.isLoading || photos.isLoading;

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
      else setQuery("");
    }}>
      <DialogTrigger asChild>
        <button type="button" title="Pretraži sajt" aria-label="Pretraži sajt" aria-keyshortcuts="Control+k Meta+k"
          className="p-3 rounded-md hover:bg-muted/30">
          <Search size={20} />
        </button>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined} className="top-[10dvh] w-[calc(100%-2rem)] max-w-xl translate-y-0 gap-0 overflow-hidden rounded-xl bg-card p-0">
        <DialogTitle className="sr-only">Pretraga sajta</DialogTitle>
        <Command label="Pretraga sajta" shouldFilter={false} className="bg-card">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Pretraži sajt…" className="h-14 pr-9 text-base" />
          <CommandList className="max-h-[min(55dvh,420px)] p-2">
            {results.map(item => (
              <CommandItem key={item.kind + item.title + item.href} value={item.kind + item.title + item.href}
                className="flex cursor-pointer justify-between gap-3 p-3 data-[selected=true]:bg-forest/10 data-[selected=true]:text-forest"
                onSelect={() => {
                  setOpen(false);
                  setQuery("");
                  navigate(item.href);
                }}>
                <span className="min-w-0 break-words font-medium">{item.title}</span>
                <span className="text-xs text-slate-600">{item.kind}</span>
              </CommandItem>
            ))}
            {!loading && !results.length && <p role="status" className="py-7 text-center text-sm">Nema rezultata. Pokušajte s kraćim upitom.</p>}
          </CommandList>
          {loading && <p role="status" className="p-3 text-sm">Pretražujem objave i fotografije…</p>}
          {(activities.isError || photos.isError) && (
            <p role="status" className="border-t p-3 text-sm">Dio rezultata nije dostupan.{" "}
              <button type="button" className="underline" onClick={() => {
                if (activities.isError) void activities.refetch();
                if (photos.isError) void photos.refetch();
              }}>Pokušaj ponovo</button>
            </p>
          )}
        </Command>
      </DialogContent>
    </Dialog>
  );
}
