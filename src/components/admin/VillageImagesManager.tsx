import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Check, ImagePlus, Loader2, MapPin, Search, X } from "lucide-react";
import { OTHER_VILLAGE_NAMES } from "@/data/otherVillageNames";

interface GalleryOption {
  id: string;
  image_url: string;
  title: string | null;
}

export function VillageImagesManager() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [gallery, setGallery] = useState<GalleryOption[]>([]);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [activeVillage, setActiveVillage] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [g, v] = await Promise.all([
      supabase.from("gallery_images").select("id, image_url, title").order("created_at", { ascending: false }),
      supabase.from("village_images").select("village_name, gallery_image_id"),
    ]);
    if (g.error) toast({ title: "Greška", description: g.error.message, variant: "destructive" });
    else setGallery((g.data ?? []) as GalleryOption[]);
    if (v.error) toast({ title: "Greška", description: v.error.message, variant: "destructive" });
    else {
      const map: Record<string, string | null> = {};
      for (const row of v.data ?? []) map[row.village_name] = row.gallery_image_id;
      setMapping(map);
    }
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredGallery = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return gallery;
    return gallery.filter((item) => (item.title ?? "").toLocaleLowerCase().includes(query));
  }, [gallery, search]);

  const handleSave = async (village: string) => {
    setSaving(village);
    const { error } = await supabase.from("village_images").upsert(
      { village_name: village, gallery_image_id: mapping[village] ?? null },
      { onConflict: "village_name" },
    );
    setSaving(null);
    if (error) toast({ title: "Greška pri spremanju", description: error.message, variant: "destructive" });
    else toast({ title: "Spremljeno", description: `Slika za "${village}" je ažurirana.` });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" />Slike za ostala sela</CardTitle>
        <p className="mt-2 text-sm text-muted-foreground">Izaberi fotografiju iz galerije za svako naselje. Promjene se prikazuju na stranici „Ostala sela“.</p>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : gallery.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">Nema fotografija u galeriji. Dodaj slike u Galeriju pa ih ovdje poveži sa selima.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {OTHER_VILLAGE_NAMES.map((village) => {
              const current = gallery.find((image) => image.id === mapping[village]);
              return (
                <article key={village} className="overflow-hidden rounded-xl border bg-card shadow-sm">
                  <div className="relative aspect-[16/10] bg-muted">
                    {current ? (
                      <img src={current.image_url} alt={village} loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground"><ImagePlus className="h-8 w-8" /><span className="text-sm">Nema odabrane slike</span></div>
                    )}
                    {current && <span className="absolute bottom-2 left-2 max-w-[90%] truncate rounded-full bg-black/65 px-3 py-1 text-xs text-white">{current.title || "Fotografija iz galerije"}</span>}
                  </div>
                  <div className="space-y-3 p-4">
                    <h3 className="font-semibold">{village}</h3>
                    <div className="flex gap-2">
                      <Button variant="outline" className="min-w-0 flex-1" onClick={() => { setActiveVillage(village); setSearch(""); }}>
                        <ImagePlus className="mr-2 h-4 w-4" />{current ? "Promijeni sliku" : "Odaberi sliku"}
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Ukloni sliku za ${village}`} disabled={!current || saving === village} onClick={() => setMapping((value) => ({ ...value, [village]: null }))}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    <Button className="w-full" disabled={saving === village} onClick={() => void handleSave(village)}>
                      {saving === village ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                      Sačuvaj izbor
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </CardContent>

      <Dialog open={!!activeVillage} onOpenChange={(open) => !open && setActiveVillage(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader><DialogTitle>Odaberi sliku{activeVillage ? ` za ${activeVillage}` : ""}</DialogTitle></DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pretraži po nazivu slike..." className="pl-9" />
          </div>
          {filteredGallery.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nema slika koje odgovaraju pretrazi.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filteredGallery.map((image) => {
                const selected = activeVillage ? mapping[activeVillage] === image.id : false;
                return (
                  <button key={image.id} type="button" onClick={() => { if (activeVillage) setMapping((value) => ({ ...value, [activeVillage]: image.id })); setActiveVillage(null); }} className={`group overflow-hidden rounded-lg border text-left transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary ring-2 ring-primary" : "border-border"}`}>
                    <div className="relative aspect-[4/3] bg-muted"><img src={image.image_url} alt={image.title || "Slika iz galerije"} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.03]" />{selected && <span className="absolute right-2 top-2 rounded-full bg-primary p-1 text-primary-foreground"><Check className="h-3 w-3" /></span>}</div>
                    <span className="block truncate p-2 text-sm">{image.title || "Bez naziva"}</span>
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default VillageImagesManager;
