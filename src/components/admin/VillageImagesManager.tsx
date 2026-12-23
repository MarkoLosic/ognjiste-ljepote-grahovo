import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Images, Loader2, MapPin, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BundledImage } from "@/components/ui/BundledImage";
import { useToast } from "@/hooks/use-toast";
import { detailedVillages, simpleVillages } from "@/data/featuredVillages";
import { otherVillages } from "@/data/villages";
import { loadGallery, type GalleryImage } from "@/lib/galleryImages";
import { matchesName } from "@/lib/placeSearch";
import { GalleryUpload } from "./GalleryUpload";

const villages = [...new Set([...detailedVillages, ...simpleVillages, ...otherVillages].map(v => v.name))]
  .sort((a, b) => a.localeCompare(b, "bs"));

export function VillageImagesManager() {
  const { toast } = useToast();
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [categories, setCategories] = useState(false);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const [village, setVillage] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [mappingError, setMappingError] = useState(false);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [photos, links] = await Promise.all([
        loadGallery(),
        supabase.from("village_images").select("village_name, gallery_image_id"),
      ]);
      setGallery(photos.images);
      setCategories(photos.categoryEnabled);
      setMappingError(!!links.error);
      setMapping(Object.fromEntries((links.data ?? []).map(item => [item.village_name, item.gallery_image_id])));
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const selected = gallery.find(image => image.id === choice);
  const changed = choice !== (mapping[village] ?? null);
  const filtered = gallery.filter(image => matchesName(image.title ?? image.alt_text ?? "", search));

  async function save() {
    if (!village || saving || !changed) return;
    setSaving(true);
    const { error } = await supabase.from("village_images").upsert(
      { village_name: village, gallery_image_id: choice }, { onConflict: "village_name" },
    );
    setSaving(false);
    if (error) {
      toast({ title: "Izbor nije sačuvan", description: error.message, variant: "destructive" });
      return;
    }
    setMapping(previous => ({ ...previous, [village]: choice }));
    toast({ title: "Sačuvano", description: "Slika za " + village + " je ažurirana." });
  }

  return (
    <Card className="mb-8">
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between sm:space-y-0">
        <CardTitle className="flex items-center gap-2"><Images size={21} />Galerija</CardTitle>
        <div className="flex flex-wrap gap-2">
          <GalleryUpload enabled={status === "ready" && !saving} categoryEnabled={categories}
            onUploaded={images => setGallery(previous => [...images, ...previous])} />
          <Button asChild variant="outline" className="h-11"><Link to="/galerija">Otvori galeriju</Link></Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="border-t pt-5">
          <h2 className="flex items-center gap-2 font-serif text-xl font-semibold"><MapPin size={19} />Slike sela</h2>
          {status === "loading" ? <Loader2 aria-label="Učitavanje" className="mt-4 animate-spin" /> :
            status === "error" || mappingError ? (
              <p role="alert" className="mt-3">
                {status === "error" ? "Učitavanje galerije nije uspjelo." : "Izbor slika za sela trenutno nije dostupan."}{" "}
                <button className="underline" onClick={load}>Pokušaj ponovo</button>
              </p>
            ) : (
              <>
                <p className="my-2 text-sm text-muted-foreground">Odaberite selo, dodajte novu sliku ili izaberite postojeću iz galerije.</p>
                <select aria-label="Odaberi selo" value={village} disabled={saving}
                  className="h-11 w-full max-w-md rounded-md border bg-background px-3"
                  onChange={event => {
                    const next = event.target.value;
                    setVillage(next);
                    setChoice(mapping[next] ?? null);
                  }}>
                  <option value="">Odaberi selo</option>
                  {villages.map(name => <option key={name} value={name}>{name}{mapping[name] ? " ✓" : ""}</option>)}
                </select>
                {village && (
                  <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-center">
                    {selected && <BundledImage src={selected.image_url} alt={"Slika za " + village}
                      className="aspect-video w-full max-w-sm rounded-md object-cover md:w-60" />}
                    <div className="min-w-0 space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <GalleryUpload enabled={!saving} categoryEnabled={categories} initialCategory="Sela" village={village}
                          onUploaded={images => {
                            setGallery(previous => [...images, ...previous]);
                            setChoice(images[0].id);
                          }} />
                        {!!gallery.length && <Button variant="outline" disabled={saving} className="min-h-11 h-auto whitespace-normal"
                          onClick={() => { setSearch(""); setPicker(true); }}>Odaberi iz galerije</Button>}
                      </div>
                      <p className="text-sm" role="status">
                        {changed ? "Izbor još nije sačuvan." : selected ? "Slika je povezana sa selom." : "Prikazuje se zadana slika sela."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button disabled={saving || !changed} onClick={save}>{saving ? "Čuvanje…" : "Sačuvaj izbor"}</Button>
                        {selected && <Button variant="ghost" disabled={saving} onClick={() => setChoice(null)}>Vrati zadanu sliku</Button>}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
        </div>
      </CardContent>
      <Dialog open={picker} onOpenChange={setPicker}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto sm:max-w-4xl">
          <DialogTitle>Odaberi sliku za {village}</DialogTitle>
          <DialogDescription>Nakon odabira potvrdite sliku dugmetom „Sačuvaj izbor“.</DialogDescription>
          <div className="relative">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <Input value={search} onChange={event => setSearch(event.target.value)}
              aria-label="Pretraži slike" placeholder="Pretraži po nazivu slike" className="pl-9" />
          </div>
          {!filtered.length && <p>Nema slika za ovu pretragu.</p>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map(image => (
              <button key={image.id} type="button" aria-pressed={image.id === choice}
                onClick={() => { setChoice(image.id); setPicker(false); }}
                className="overflow-hidden rounded-md border text-left hover:border-primary aria-pressed:ring-2">
                <img src={image.image_url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <span className="block truncate p-2 text-sm">{image.title || image.alt_text || "Bez naziva"}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
