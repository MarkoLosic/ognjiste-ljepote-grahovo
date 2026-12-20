import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Plus, ZoomIn, Trash2, Upload, ImagePlus, ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useAdmin } from "@/hooks/useAdmin";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { SmartImage } from "@/components/ui/SmartImage";
import { BundledImage } from "@/components/ui/BundledImage";
import { preferredFullImageUrl } from "@/lib/bundledImages";
import { prepareImageUpload } from "@/lib/prepareImageUpload";
import { useSEO } from "@/lib/seo";
import heroImage from "@/assets/hero-mountains.jpg";
import dinaraImage from "@/assets/dinara-mountain.jpg";
import satorImage from "@/assets/sator-mountain.jpg";
import village1 from "@/assets/village-1.jpg";
import village2 from "@/assets/village-2.jpg";
import townCenter from "@/assets/town-center.jpg";

interface GalleryImage {
  id: string;
  title: string | null;
  description: string | null;
  image_url: string;
  created_at: string;
  seo_title: string | null;
  seo_description: string | null;
  alt_text: string | null;
}

// Static images as fallback
const staticImages = [
  { src: heroImage, alt: "Pogled na planine Bosanskog Grahova", category: "Priroda" },
  { src: dinaraImage, alt: "Planina Dinara", category: "Planine" },
  { src: satorImage, alt: "Planina Šator", category: "Planine" },
  { src: village1, alt: "Tradicionalno selo grahovskog kraja", category: "Sela" },
  { src: village2, alt: "Ruralni pejzaž Grahova", category: "Sela" },
  { src: townCenter, alt: "Centar Bosanskog Grahova", category: "Grad" },
];

const MAX_TOTAL_SIZE = 100 * 1024 * 1024; // 100MB
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per file
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp'];

// Helper function to get user-friendly error messages
function getUserFriendlyError(error: unknown, context: 'upload' | 'delete'): string {
  const message = error && typeof error === "object" && "message" in error && typeof error.message === "string" ? error.message : "";
  const msg = message.toLowerCase();
  
  if (msg.includes('policy') || msg.includes('permission') || msg.includes('denied')) {
    return 'Nemate dozvolu za ovu operaciju';
  }
  if (msg.includes('size') || msg.includes('too large')) {
    return 'Datoteka je prevelika';
  }
  if (msg.includes('storage') || msg.includes('bucket')) {
    return context === 'upload' 
      ? 'Greška pri spremanju slike' 
      : 'Greška pri brisanju slike';
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'Greška u mreži. Provjerite internet vezu';
  }
  if (msg.includes('duplicate')) {
    return 'Slika s ovim imenom već postoji';
  }
  
  return context === 'upload'
    ? 'Došlo je do greške pri učitavanju. Pokušajte ponovo.'
    : 'Došlo je do greške pri brisanju. Pokušajte ponovo.';
}

export default function Galerija() {
  useSEO({
    title: "Galerija — fotografije Bosanskog Grahova",
    description:
      "Galerija fotografija prirode, planina, sela i znamenitosti opštine Bosansko Grahovo iz objektiva članova i posjetilaca.",
    path: "/galerija",
  });
  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [dbImages, setDbImages] = useState<GalleryImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // SEO edit state
  const [editingImage, setEditingImage] = useState<GalleryImage | null>(null);
  const [editSeoTitle, setEditSeoTitle] = useState("");
  const [editSeoDescription, setEditSeoDescription] = useState("");
  const [editAltText, setEditAltText] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [savingSeo, setSavingSeo] = useState(false);
  
  const { user } = useAuth();
  const { isAdmin } = useAdmin();
  const { toast } = useToast();

  // Fetch gallery images from database
  useEffect(() => {
    fetchImages();
  }, []);

  async function fetchImages() {
    const { data, error } = await supabase
      .from("gallery_images")
      .select("id, title, description, image_url, created_at, seo_title, seo_description, alt_text")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching images:", error);
    } else {
      setDbImages(data || []);
    }
  }

  async function handleUpload() {
    if (selectedFiles.length === 0) {
      toast({
        title: "Greška",
        description: "Molimo odaberite barem jednu sliku",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    const uploadedImages: GalleryImage[] = [];
    let successCount = 0;
    let errorCount = 0;

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        
        try {
          // Validate file extension
          const originalExt = file.name.split(".").pop()?.toLowerCase() || 'jpg';
          if (!ALLOWED_EXTENSIONS.includes(originalExt)) {
            throw new Error(`Nedozvoljen tip datoteke: ${originalExt}`);
          }

          // Shrink large photos before upload; the result becomes the stored original.
          const uploadFile = await prepareImageUpload(file);
          const fileExt = uploadFile.name.split(".").pop()?.toLowerCase() || originalExt;
          
          // Generate unique filename with random string to avoid collisions
          const randomId = Math.random().toString(36).substring(2, 10);
          const fileName = `${Date.now()}-${randomId}-${i}.${fileExt}`;
          const filePath = `images/${fileName}`;

          console.log(`Uploading file ${i + 1}/${selectedFiles.length}: ${file.name} -> ${filePath}`);

          const { error: uploadError, data: uploadData } = await supabase.storage
            .from("gallery")
            .upload(filePath, uploadFile, {
              cacheControl: '3600',
              upsert: false
            });

          if (uploadError) {
            console.error(`Storage upload error for ${file.name}:`, uploadError);
            throw uploadError;
          }

          console.log(`Storage upload successful for ${file.name}:`, uploadData);

          // Get public URL
          const { data: urlData } = supabase.storage
            .from("gallery")
            .getPublicUrl(filePath);

          const publicUrl = urlData.publicUrl;
          console.log(`Public URL for ${file.name}:`, publicUrl);

          // Insert into database
          const insertPayload = {
            title: file.name.split(".")[0] || null,
            image_url: publicUrl,
          };
          
          console.log(`Inserting to gallery_images:`, insertPayload);

          const { data: insertedData, error: dbError } = await supabase
            .from("gallery_images")
            .insert(insertPayload)
            .select()
            .single();

          if (dbError) {
            console.error(`Database insert error for ${file.name}:`, dbError);
            throw dbError;
          }

          console.log(`Database insert successful:`, insertedData);

          if (insertedData) {
            uploadedImages.push(insertedData);
          }
          
          successCount++;
        } catch (fileError: unknown) {
          console.error(`Error uploading ${file.name}:`, fileError);
          errorCount++;
          
          // Show toast for each failed file with user-friendly message
          toast({
            title: "Greška pri učitavanju",
            description: `Neuspješno: ${file.name} - ${getUserFriendlyError(fileError, 'upload')}`,
            variant: "destructive",
          });
        }

        // Update progress
        setUploadProgress(Math.round(((i + 1) / selectedFiles.length) * 100));
      }

      // Immediately add uploaded images to state for instant display
      if (uploadedImages.length > 0) {
        setDbImages(prev => [...uploadedImages, ...prev]);
      }

      if (successCount > 0) {
        toast({
          title: "Uspješno",
          description: `Učitano ${successCount} ${successCount === 1 ? 'slika' : 'slika'}${errorCount > 0 ? `, ${errorCount} neuspješno` : ''}`,
        });
      } else {
        toast({
          title: "Greška",
          description: "Nijedna slika nije učitana",
          variant: "destructive",
        });
      }

      setShowUploadModal(false);
      setSelectedFiles([]);
    } catch (error: unknown) {
      console.error("Upload error:", error);
      toast({
        title: "Greška",
        description: getUserFriendlyError(error, 'upload'),
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      setUploadProgress(0);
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
      const { error } = await supabase
        .from("gallery_images")
        .update({
          title: editTitle.trim() || null,
          seo_title: editSeoTitle.trim() || null,
          seo_description: editSeoDescription.trim() || null,
          alt_text: editAltText.trim() || null,
        })
        .eq("id", editingImage.id);

      if (error) throw error;

      setDbImages((prev) =>
        prev.map((img) =>
          img.id === editingImage.id
            ? {
                ...img,
                title: editTitle.trim() || null,
                seo_title: editSeoTitle.trim() || null,
                seo_description: editSeoDescription.trim() || null,
                alt_text: editAltText.trim() || null,
              }
            : img,
        ),
      );

      toast({ title: "Sačuvano", description: "SEO podaci su ažurirani." });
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length === 0) return;

    // Validate MIME types
    const invalidTypes = files.filter(f => !ALLOWED_MIME_TYPES.includes(f.type));
    if (invalidTypes.length > 0) {
      toast({
        title: "Nedozvoljeni format",
        description: "Dozvoljeni su samo JPEG, PNG, GIF i WebP formati",
        variant: "destructive",
      });
      return;
    }

    // Validate individual file sizes
    const oversizedFiles = files.filter(f => f.size > MAX_FILE_SIZE);
    if (oversizedFiles.length > 0) {
      toast({
        title: "Datoteka prevelika",
        description: `${oversizedFiles.length} ${oversizedFiles.length === 1 ? 'slika prelazi' : 'slika prelaze'} limit od 10MB`,
        variant: "destructive",
      });
      return;
    }

    // Validate file extensions
    const invalidExtensions = files.filter(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      return !ALLOWED_EXTENSIONS.includes(ext);
    });
    if (invalidExtensions.length > 0) {
      toast({
        title: "Nedozvoljeni format",
        description: "Dozvoljeni su samo JPEG, PNG, GIF i WebP formati",
        variant: "destructive",
      });
      return;
    }

    // Calculate total size
    const totalSize = files.reduce((sum, file) => sum + file.size, 0);
    
    if (totalSize > MAX_TOTAL_SIZE) {
      toast({
        title: "Previše velika veličina",
        description: `Ukupna veličina slika prelazi 100MB. Trenutno: ${(totalSize / (1024 * 1024)).toFixed(1)}MB`,
        variant: "destructive",
      });
      return;
    }

    setSelectedFiles(files);
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Combine all images for navigation
  const allImages = useMemo(() => [
    ...dbImages.map(img => ({ src: img.image_url, title: img.title })),
    ...staticImages.map(img => ({ src: img.src, title: img.category }))
  ], [dbImages]);

  const foundImageIndex = selectedImageSrc === null
    ? -1
    : allImages.findIndex((image) => image.src === selectedImageSrc);
  const selectedImageIndex = foundImageIndex >= 0 ? foundImageIndex : null;
  const selectedImage = selectedImageSrc;

  const navigateImage = useCallback((direction: 'prev' | 'next') => {
    if (selectedImageIndex === null || allImages.length === 0) return;
    const nextIndex = direction === 'prev'
      ? (selectedImageIndex - 1 + allImages.length) % allImages.length
      : (selectedImageIndex + 1) % allImages.length;
    setSelectedImageSrc(allImages[nextIndex].src);
  }, [selectedImageIndex, allImages]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (selectedImageIndex === null) return;
    if (e.key === 'ArrowLeft') navigateImage('prev');
    if (e.key === 'ArrowRight') navigateImage('next');
    if (e.key === 'Escape') setSelectedImageSrc(null);
  }, [selectedImageIndex, navigateImage]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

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

  const getTotalSize = () => {
    const totalBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);
    return (totalBytes / (1024 * 1024)).toFixed(1);
  };

  return (
    <Layout>
      {/* Header */}
      <section className="section-padding bg-cream">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-3xl mx-auto"
          >
            <h1 className="font-serif text-4xl md:text-5xl font-bold text-foreground mb-6">
              Galerija Bosanskog Grahova
            </h1>
            <p className="text-muted-foreground text-lg leading-relaxed mb-8">
              Uživajte u fotografijama koje prikazuju ljepote našeg kraja.
            </p>
            
            {isAdmin && (
              <Button
                onClick={() => setShowUploadModal(true)}
                className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
              >
                <Plus className="h-5 w-5" />
                Dodaj slike
              </Button>
            )}
          </motion.div>
        </div>
      </section>

      {/* Database Images */}
      {dbImages.length > 0 && (
        <section className="section-padding">
          <div className="container mx-auto px-4">
            <h2 className="font-serif text-2xl font-semibold text-foreground mb-6">
              Slike iz galerije
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {dbImages.map((image, index) => (
                <motion.div
                  key={image.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  className="relative group cursor-pointer overflow-hidden rounded-lg"
                  onClick={() => setSelectedImageSrc(image.image_url)}
                >
                  <SmartImage
                    src={image.image_url}
                    alt={image.alt_text || image.title || "Galerija slika"}
                    className="w-full h-64 object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/40 transition-colors duration-300 flex items-center justify-center pointer-events-none">
                    <ZoomIn className="text-primary-foreground opacity-0 group-hover:opacity-100 transition-opacity duration-300 h-10 w-10" />
                  </div>
                  {(image.seo_title || image.title) && (
                    <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-foreground/80 to-transparent pointer-events-none">
                      <span className="text-primary-foreground text-sm font-medium">
                        {image.seo_title || image.title}
                      </span>
                    </div>
                  )}
                  {isAdmin && (
                    <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openSeoEditor(image);
                        }}
                        className="p-2 bg-primary text-primary-foreground rounded-full hover:bg-primary/90"
                        aria-label="Uredi SEO"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(image);
                        }}
                        className="p-2 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90"
                        aria-label="Obriši sliku"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Static Gallery Grid */}
      <section className="section-padding bg-muted/30">
        <div className="container mx-auto px-4">
          <h2 className="font-serif text-2xl font-semibold text-foreground mb-6">
            Istaknute fotografije
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {staticImages.map((image, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.05 }}
                className="relative group cursor-pointer overflow-hidden rounded-lg"
                onClick={() => setSelectedImageSrc(image.src)}
              >
                <BundledImage
                  src={image.src}
                  alt={image.alt}
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  loading="lazy"
                  className="w-full h-64 object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/40 transition-colors duration-300 flex items-center justify-center pointer-events-none">
                  <ZoomIn className="text-primary-foreground opacity-0 group-hover:opacity-100 transition-opacity duration-300 h-10 w-10" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-foreground/80 to-transparent pointer-events-none">
                  <span className="text-primary-foreground text-sm font-medium">
                    {image.category}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-foreground/90 flex items-center justify-center p-4"
            onClick={() => setSelectedImageSrc(null)}
          >
            {/* Close button */}
            <button
              onClick={() => setSelectedImageSrc(null)}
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
                  onClick={() => setSelectedImageSrc(img.src)}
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
              className="max-w-full max-h-[85vh] cursor-grab active:cursor-grabbing"
              onClick={(e) => e.stopPropagation()}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(e, { offset, velocity }) => {
                const swipe = offset.x * velocity.x;
                const swipeThreshold = 10000;

                if (swipe < -swipeThreshold || offset.x < -100) {
                  navigateImage('next');
                } else if (swipe > swipeThreshold || offset.x > 100) {
                  navigateImage('prev');
                }
              }}
            >
              <BundledImage
                src={selectedImage}
                alt="Uvećana slika"
                eager
                decoding="sync"
                className="max-w-full max-h-[85vh] object-contain rounded-lg pointer-events-none select-none"
                draggable={false}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Upload Modal */}
      <AnimatePresence>
        {showUploadModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-foreground/50 flex items-center justify-center p-4"
            onClick={() => !uploading && setShowUploadModal(false)}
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
                  Dodaj slike
                </h3>
                <button
                  onClick={() => !uploading && setShowUploadModal(false)}
                  className="p-1 hover:bg-muted rounded-full transition-colors"
                  disabled={uploading}
                >
                  <X className="h-5 w-5 text-muted-foreground" />
                </button>
              </div>

              <div className="space-y-4 mb-6">
                <div
                  className="border-2 border-dashed border-border rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => !uploading && fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground mb-2">
                    Kliknite za odabir slika
                  </p>
                  <p className="text-sm text-muted-foreground/70">
                    JPG, PNG - ukupno do 100MB
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                    disabled={uploading}
                  />
                </div>

                {/* Selected files list */}
                {selectedFiles.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-foreground font-medium">
                        Odabrano: {selectedFiles.length} {selectedFiles.length === 1 ? 'slika' : 'slika'}
                      </span>
                      <span className="text-muted-foreground">
                        {getTotalSize()} MB / 100 MB
                      </span>
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {selectedFiles.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between bg-muted/50 rounded-md px-3 py-2"
                        >
                          <span className="text-sm text-foreground truncate flex-1 mr-2">
                            {file.name}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">
                              {(file.size / (1024 * 1024)).toFixed(1)} MB
                            </span>
                            {!uploading && (
                              <button
                                onClick={() => removeFile(index)}
                                className="p-1 hover:bg-destructive/20 rounded transition-colors"
                              >
                                <X className="h-4 w-4 text-destructive" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Upload progress */}
                {uploading && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-foreground">Učitavanje...</span>
                      <span className="text-muted-foreground">{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} className="h-2" />
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    setShowUploadModal(false);
                    setSelectedFiles([]);
                  }}
                  disabled={uploading}
                >
                  Odustani
                </Button>
                <Button
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={handleUpload}
                  disabled={uploading || selectedFiles.length === 0}
                >
                  {uploading ? "Učitavanje..." : `Učitaj (${selectedFiles.length})`}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SEO Edit Modal */}
      <AnimatePresence>
        {editingImage && (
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
                  Uredi SEO podatke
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
