import { usePublishedTrails } from "@/hooks/useClub";
import { kinds } from "@/lib/club";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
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

/** The open search. Loaded on demand, because it carries the index of the whole site. */
export default function SearchPanel({ onDone }: { onDone: () => void }) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const options = { staleTime: 60_000, retry: false };
  const activities = useQuery({ ...options, queryKey: ["search", "activities"], queryFn: ({ signal }) => activityIndex(signal) });
  const photos = useQuery({ ...options, queryKey: ["search", "photos"], queryFn: ({ signal }) => photoIndex(signal) });
  const trails = usePublishedTrails().map(item => ({
    title: item.title, text: item.body, kind: kinds.trail, href: "/planine?staza=" + item.id + "#staze",
  }));
  const results = searchSite(query, [...trails, ...(activities.data ?? []), ...(photos.data ?? [])]);
  const loading = activities.isLoading || photos.isLoading;

  return (
    <Command label="Pretraga sajta" shouldFilter={false} className="bg-card">
      <CommandInput autoFocus value={query} onValueChange={setQuery} placeholder="Pretraži sajt…" className="h-14 pr-9 text-base" />
      <CommandList className="max-h-[min(55dvh,420px)] p-2">
        {results.map(item => (
          <CommandItem key={item.kind + item.title + item.href} value={item.kind + item.title + item.href}
            className="flex cursor-pointer justify-between gap-3 p-3 data-[selected=true]:bg-forest/10 data-[selected=true]:text-forest"
            onSelect={() => {
              onDone();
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
  );
}
