import { useLanguage } from "@/lib/language";
import { clubEnabled } from "@/lib/club";
import { MediaGallery } from "@/components/ClubSections";
import { useState, useEffect, useRef, useMemo } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";
import { X, ZoomIn, Trash2, ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { categories, photoCategory, type Category } from "@/lib/galleryCategories";
import { useAdmin } from "@/hooks/useAdmin";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { GalleryUpload } from "@/components/admin/GalleryUpload";
import { CategoryField } from "@/components/admin/CategoryField";
import { BundledImage } from "@/components/ui/BundledImage";
import { preferredFullImageUrl } from "@/lib/bundledImages";
import { getUserFriendlyError, loadGallery, type GalleryImage } from "@/lib/galleryImages";
import { useSEO } from "@/lib/seo";
import { pageMetadata } from "@/lib/pageMetadata";
import { staticImages } from "@/data/gallery";
import { useLocation, useNavigate } from "react-router-dom";
import { ShareButton } from "@/components/ShareButton";

interface Photo {
  id: string;
  src: string;
  title: string;
  alt: string;
  category: Category;
  upload?: GalleryImage;
}

const filters = ["Sve", ...categories] as const;

/** Photos known when the site was built. They are refreshed as soon as the page opens. */
function readPrerenderedGallery(): GalleryImage[] | null {
  try {
    const snapshot = JSON.parse(document.getElementById("prerender-data")?.textContent ?? "null");
    return Array.isArray(snapshot?.gallery) ? snapshot.gallery : null;
  } catch {
    return null;
  }
}

export default function Galerija({ initialImages }: { initialImages?: GalleryImage[] }) {
  const { t } = useLanguage();
  const [prerendered] = useState(() => initialImages ?? (typeof document === "undefined" ? null : readPrerenderedGallery()));
  const [dbImages, setDbImages] = useState<GalleryImage[]>(prerendered ?? []);
  useSEO(pageMetadata("/galerija", [], dbImages));

  // SEO edit state
  const [eventOptions, setEventOptions] = useState<{id:string;title:string}[]>([]);
  const [position,setPosition] = useState(0);
  const [eventId,setEventId] = useState("");
  const [editingImage, setEditingImage] = useState<GalleryImage | null>(null);
  const [editSeoTitle, setEditSeoTitle] = useState("");
  const [editSeoDescription, setEditSeoDescription] = useState("");
  const [editAltText, setEditAltText] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [savingSeo, setSavingSeo] = useState(false);
  
  const [filter, setFilter] = useState<typeof filters[number]>("Sve");
  const [categoryEnabled, setCategoryEnabled] = useState(false);
  const [editCategory, setEditCategory] = useState("");
  const [loading, setLoading] = useState(!prerendered);
  const [loadFailed, setLoadFailed] = useState(false);
  const { isAdmin } = useAdmin();
  const { toast } = useToast();

  // Fetch gallery images from database
  useEffect(() => {
    fetchImages();
  }, []);

  async function fetchImages() {
    setLoading(!dbImages.length);
    setLoadFailed(false);
    try {
      const result = await loadGallery();
      setCategoryEnabled(result.categoryEnabled);
      setDbImages(result.images);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(image: GalleryImage) {
    if (!confirm("Jeste li sigurni da želite obrisati ovu sliku?")) return;

    try {
      // Extract file path from URL
      const url = new URL(image.image_url);
      const pathParts = url.pathname.split("/gallery/");
      const filePath = pathParts[1];

      if (filePath) {
        // Delete from storage
        await supabase.storage.from("gallery").remove([filePath]);
      }

      // Delete from database
      const { error } = await supabase
        .from("gallery_images")
        .delete()
        .eq("id", image.id);

      if (error) throw error;

      // Immediately remove from state
      setDbImages(prev => prev.filter(img => img.id !== image.id));

      toast({
        title: "Uspješno",
        description: "Slika je obrisana",
      });
    } catch (error: unknown) {
      console.error("Delete error:", error);
      toast({
        title: "Greška",
        description: getUserFriendlyError(error, 'delete'),
        variant: "destructive",
      });
    }
  }

  function openSeoEditor(image: GalleryImage) {
    setEditingImage(image);
    setPosition(image.position ?? 0);
    setEventId(image.event_id ?? "");
    if (clubEnabled) void supabase.from("events").select("id,title").eq("status","published").lt("starts_at",new Date().toISOString())
      .order("starts_at",{ascending:false}).then(({data})=>setEventOptions(data ?? []));
    setEditCategory(image.category ?? "");
    setEditTitle(image.title || "");
    setEditSeoTitle(image.seo_title || "");
    setEditSeoDescription(image.seo_description || "");
    setEditAltText(image.alt_text || "");
  }

  function closeSeoEditor() {
    setEditingImage(null);
    setEditTitle("");
    setEditSeoTitle("");
    setEditSeoDescription("");
    setEditAltText("");
  }

  async function handleSaveSeo() {
    if (!editingImage) return;
    setSavingSeo(true);
    try {
      const changes = {
        title: editTitle.trim() || null,
        seo_title: editSeoTitle.trim() || null,
        seo_description: editSeoDescription.trim() || null,
        alt_text: editAltText.trim() || null,
        ...(clubEnabled && { position, event_id:eventId || null }),
        ...(categoryEnabled && { category: editCategory || null }),
      };
      const { error } = await supabase
        .from("gallery_images")
        .update(changes)
        .eq("id", editingImage.id);

      if (error) throw error;
      setDbImages(prev => prev.map(img => img.id === editingImage.id ? { ...img, ...changes } : img));
      toast({ title: "Sačuvano", description: "Podaci o fotografiji su ažurirani." });
      closeSeoEditor();
    } catch (error: unknown) {
      console.error("Error updating SEO:", error);
      toast({
        title: "Greška",
        description: error instanceof Error ? error.message : "Nije moguće sačuvati izmjene.",
        variant: "destructive",
      });
    } finally {
      setSavingSeo(false);
    }
  }

  const photos = useMemo<Photo[]>(() => [
    ...[...dbImages].sort((a,b)=>(a.position ?? 0)-(b.position ?? 0)).map(upload => ({
      id: upload.id,
      src: upload.image_url,
      title: upload.seo_title || upload.title || upload.alt_text || "Fotografija",
      alt: upload.alt_text || upload.title || upload.seo_title || "Fotografija",
      category: photoCategory(upload),
      upload,
    })),
    ...staticImages.map(photo => ({ ...photo, title: photo.alt })),
  ], [dbImages]);

  const { hash } = useLocation();
  const navigate = useNavigate();
  const linkedId = hash.startsWith("#foto-") ? hash.slice(6) : "";
  const linkedPhoto = photos.find(photo => photo.id === linkedId);
  useEffect(() => {
    if (linkedPhoto && filter !== "Sve" && linkedPhoto.category !== filter) setFilter("Sve");
  }, [filter, linkedPhoto]);

  function showPhoto(id: string) {
    navigate("/galerija#foto-" + id, { replace: true });
  }

  function closePhoto() {
    navigate("/galerija", { replace: true });
  }

  // Navigation, thumbnails and preloading must follow the same order as the grid.
  const allImages = useMemo(() => filter === "Sve" ? photos : photos.filter(photo => photo.category === filter),
    [filter, photos]);

  const foundImageIndex = allImages.findIndex(image => image.id === linkedId);
  const selectedImageIndex = foundImageIndex >= 0 ? foundImageIndex : null;
  const selectedImage = selectedImageIndex === null ? null : allImages[selectedImageIndex].src;

  function navigateImage(direction: "prev" | "next") {
    if (selectedImageIndex === null || allImages.length === 0) return;
    const nextIndex = direction === 'prev'
      ? (selectedImageIndex - 1 + allImages.length) % allImages.length
      : (selectedImageIndex + 1) % allImages.length;
    showPhoto(allImages[nextIndex].id);
  }

  const galleryTrigger = useRef<HTMLButtonElement>(null);
  const selectedThumbnail = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    selectedThumbnail.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selectedImageIndex]);

  // Preload neighbouring images for snappy lightbox navigation
  useEffect(() => {
    if (selectedImageIndex === null || allImages.length === 0) return;
    const neighbours = [
      allImages[(selectedImageIndex + 1) % allImages.length]?.src,
      allImages[(selectedImageIndex - 1 + allImages.length) % allImages.length]?.src,
    ].filter(Boolean) as string[];
    neighbours.forEach((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = preferredFullImageUrl(src);
    });
  }, [selectedImageIndex, allImages]);


  return (
    <Layout>
      {/* Header */}
      <section className="bg-cream pt-12 md:pt-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-foreground mb-6">
              {t("Galerija Bosanskog Grahova","Bosansko Grahovo gallery","Bilder aus Bosansko Grahovo")}
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed mb-8">
              {t("Uživajte u fotografijama koje prikazuju ljepote našeg kraja.","Explore the region through photographs.","Entdecken Sie die Region in Bildern.")}
            </p>
            
            {isAdmin && (
              <GalleryUpload enabled={!loading && !loadFailed} categoryEnabled={categoryEnabled}
                initialCategory={filter === "Sve" ? "" : filter}
                onUploaded={images => {
                  setDbImages(previous => [...images, ...previous]);
                  setFilter("Sve");
                }} />
            )}
          </motion.div>
          <div role="group" aria-label="Kategorije fotografija" className="grid grid-cols-3 justify-items-center gap-x-1 sm:flex sm:flex-wrap sm:justify-center sm:gap-x-8">
            {filters.map(category => {
              const count = category === "Sve" ? photos.length : photos.filter(photo => photo.category === category).length;
              if (!count && category !== filter) return null;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={filter === category}
                  onClick={() => setFilter(category)}
                  className="flex items-center gap-1.5 border-b-2 border-transparent py-3 text-sm font-medium text-slate-600 hover:text-forest aria-pressed:border-forest aria-pressed:text-forest sm:text-base"
                >
                  {t(category, {Sve:"All",Planine:"Mountains",Priroda:"Nature",Sela:"Villages",Grad:"Town",Ostalo:"Other"}[category],
                    {Sve:"Alle",Planine:"Berge",Priroda:"Natur",Sela:"Dörfer",Grad:"Stadt",Ostalo:"Andere"}[category])}
                  <span className="text-xs tabular-nums" aria-hidden="true">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <MediaGallery />
      <section className="container mx-auto px-4 pt-8 pb-16 md:pb-24" aria-label="Fotografije">
        {linkedId && !loading && !loadFailed && !linkedPhoto && <p role="status" className="mb-6 text-center">Fotografija iz linka nije pronađena.</p>}
        {loading && <p role="status" className="mb-6 text-center">Učitavanje fotografija…</p>}
        {loadFailed && (
          <p role="alert" className="mb-6 text-center">
            Dostupne su samo istaknute fotografije.{" "}
            <button className="underline text-forest" onClick={() => void fetchImages()}>Pokušaj ponovo</button>
          </p>
        )}
        {!allImages.length && (
          <p role="status" className="text-center">
            U ovoj kategoriji više nema fotografija.{" "}
            <button className="underline text-forest" onClick={() => setFilter("Sve")}>Prikaži sve</button>
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {allImages.map(({ id, src, title, alt, upload }, index) => (
            <div key={upload?.id ?? src} className="photo-mark group relative overflow-hidden rounded-lg bg-muted/20">
              <button
                type="button"
                aria-label={title}
                className="block w-full aspect-[4/3] text-left focus-visible:outline-offset-[-4px]"
                onClick={(event) => {
                  galleryTrigger.current = event.currentTarget;
                  showPhoto(id);
                }}
              >
                <BundledImage
                  src={src}
                  alt={alt}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, calc(100vw - 2rem)"
                  eager={index === 0}
                  className="w-full h-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
                />
                <ZoomIn className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white opacity-0 group-hover:opacity-100 transition-opacity h-9 w-9 drop-shadow-md" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent pb-2 pl-4 pr-40 pt-12 text-white text-sm font-medium">
                  <span className="line-clamp-2 break-words">{title}</span>
                </span>
              </button>
              {isAdmin && upload && (
                <div className="absolute top-2 right-2 flex gap-2">
                  <button onClick={() => openSeoEditor(upload)} className="p-3 bg-primary text-primary-foreground rounded-full hover:bg-primary/90" aria-label="Uredi fotografiju">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleDelete(upload)} className="p-3 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90" aria-label="Obriši sliku">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Lightbox */}
      <Dialog.Root open={!!selectedImage} onOpenChange={(open) => !open && closePhoto()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/95" />
          <Dialog.Content
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              galleryTrigger.current?.focus({ preventScroll: true });
            }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={event => { if (event.target === event.currentTarget) closePhoto(); }}
            onKeyDown={(event) => {
              // A nested share dialog renders in a separate portal.
              if (!event.currentTarget.contains(event.target as Node)) return;
              if (event.key === "ArrowLeft") navigateImage("prev");
              if (event.key === "ArrowRight") navigateImage("next");
            }}
          >
            <Dialog.Title className="sr-only">Pregled fotografija</Dialog.Title>
            {selectedImageIndex !== null && (
              <div className="absolute left-4 top-4 z-10 text-white">
                <ShareButton title={allImages[selectedImageIndex].title} path={"/galerija#foto-" + allImages[selectedImageIndex].id} compact />
              </div>
            )}
            {/* Close button */}
            <button
              onClick={() => closePhoto()}
              className="absolute top-4 right-4 p-2 text-primary-foreground hover:bg-primary-foreground/20 rounded-full transition-colors z-10"
              aria-label="Zatvori"
            >
              <X className="h-8 w-8" />
            </button>

            {/* Previous button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigateImage('prev');
              }}
              className="absolute left-4 md:left-8 p-2 md:p-3 text-primary-foreground hover:bg-primary-foreground/20 rounded-full transition-colors z-10"
              hidden={allImages.length < 2}
              aria-label="Prethodna slika"
            >
              <ChevronLeft className="h-8 w-8 md:h-10 md:w-10" />
            </button>

            {/* Next button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                navigateImage('next');
              }}
              className="absolute right-4 md:right-8 p-2 md:p-3 text-primary-foreground hover:bg-primary-foreground/20 rounded-full transition-colors z-10"
              hidden={allImages.length < 2}
              aria-label="Sljedeća slika"
            >
              <ChevronRight className="h-8 w-8 md:h-10 md:w-10" />
            </button>

            {/* Thumbnail strip */}
            <div 
              className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 max-w-[90vw] overflow-x-auto px-4 py-3 bg-foreground/60 backdrop-blur-sm rounded-xl scrollbar-thin scrollbar-thumb-primary-foreground/30 scrollbar-track-transparent"
              onClick={(e) => e.stopPropagation()}
            >
              {allImages.map((img, index) => (
                <button
                  key={index}
                  ref={selectedImageIndex === index ? selectedThumbnail : null}
                  aria-current={selectedImageIndex === index ? "true" : undefined}
                  onClick={() => showPhoto(img.id)}
                  className={`flex-shrink-0 w-16 h-12 md:w-20 md:h-14 rounded-md overflow-hidden transition-all duration-200 ${
                    selectedImageIndex === index 
                      ? 'ring-2 ring-primary-foreground scale-105 opacity-100' 
                      : 'opacity-50 hover:opacity-80'
                  }`}
                >
                  <BundledImage
                    src={img.src}
                    alt={img.title || `Slika ${index + 1}`}
                    sizes="80px"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            {/* Image counter */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 text-primary-foreground/80 text-sm bg-foreground/50 px-4 py-2 rounded-full">
              {selectedImageIndex !== null ? selectedImageIndex + 1 : 0} / {allImages.length}
            </div>

            <motion.div
              className="photo-mark relative max-w-full max-h-[85vh] touch-pan-y cursor-grab active:cursor-grabbing"
              onClick={(e) => e.stopPropagation()}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(e, { offset, velocity }) => {
                if (Math.abs(offset.x) > 100 || Math.abs(offset.x * velocity.x) > 10000) {
                  navigateImage(offset.x < 0 ? "next" : "prev");
                }
              }}
            >
              <BundledImage
                src={selectedImage}
                alt={allImages[selectedImageIndex]?.alt || "Uvećana slika"}
                eager
                fullSize
                decoding="sync"
                className="max-w-full max-h-[85vh] object-contain rounded-lg pointer-events-none select-none"
                draggable={false}
              />
            </motion.div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* SEO Edit Modal */}
      <AnimatePresence>
        {isAdmin && editingImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-foreground/50 flex items-center justify-center p-4"
            onClick={() => !savingSeo && closeSeoEditor()}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-background rounded-xl p-6 md:p-8 max-w-lg w-full shadow-xl max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="font-serif text-2xl font-semibold text-foreground">
                  Uredi fotografiju
                </h3>
                <button
                  onClick={() => !savingSeo && closeSeoEditor()}
                  className="p-1 hover:bg-muted rounded-full transition-colors"
                  disabled={savingSeo}
                >
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>

              <div className="mb-4">
                <img
                  src={editingImage.image_url}
                  alt={editingImage.alt_text || editingImage.title || ""}
                  className="w-full h-40 object-cover rounded-md"
                />
              </div>

              <div className="space-y-4 mb-6">
                {clubEnabled && <>
                  <label className="block">Redoslijed fotografije<Input type="number" value={position} onChange={e=>setPosition(Math.trunc(+e.target.value))}/></label>
                  <label className="block">Završeni događaj
                    <select className="mt-1 block h-11 w-full border bg-background" value={eventId} onChange={e=>setEventId(e.target.value)}>
                      <option value="">Bez događaja</option>
                      {eventId && !eventOptions.some(entry=>entry.id===eventId) && <option value={eventId}>Zadrži vezu</option>}
                      {eventOptions.map(entry=><option key={entry.id} value={entry.id}>{entry.title}</option>)}
                    </select>
                  </label>
                </>}
                {categoryEnabled && <CategoryField value={editCategory} onChange={setEditCategory} disabled={savingSeo} />}
                <div>
                  <Label htmlFor="seo-title-name">Naslov slike</Label>
                  <Input
                    id="seo-title-name"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Kratak naziv slike"
                    maxLength={120}
                    disabled={savingSeo}
                  />
                </div>
                <div>
                  <Label htmlFor="seo-meta-title">Meta naslov (SEO)</Label>
                  <Input
                    id="seo-meta-title"
                    value={editSeoTitle}
                    onChange={(e) => setEditSeoTitle(e.target.value)}
                    placeholder="Preporuka: do 60 karaktera"
                    maxLength={70}
                    disabled={savingSeo}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {editSeoTitle.length}/60
                  </p>
                </div>
                <div>
                  <Label htmlFor="seo-meta-desc">Meta opis (SEO)</Label>
                  <Textarea
                    id="seo-meta-desc"
                    value={editSeoDescription}
                    onChange={(e) => setEditSeoDescription(e.target.value)}
                    placeholder="Preporuka: do 160 karaktera"
                    rows={3}
                    maxLength={200}
                    disabled={savingSeo}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {editSeoDescription.length}/160
                  </p>
                </div>
                <div>
                  <Label htmlFor="seo-alt">Alt tekst (pristupačnost i SEO)</Label>
                  <Input
                    id="seo-alt"
                    value={editAltText}
                    onChange={(e) => setEditAltText(e.target.value)}
                    placeholder="Opis slike za čitače ekrana"
                    maxLength={150}
                    disabled={savingSeo}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={closeSeoEditor}
                  disabled={savingSeo}
                >
                  Odustani
                </Button>
                <Button
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={handleSaveSeo}
                  disabled={savingSeo}
                >
                  {savingSeo ? "Čuvanje..." : "Sačuvaj"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Layout>
  );
}
