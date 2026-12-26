import { supabase } from "@/integrations/supabase/client";
import { prepareImageUpload } from "./prepareImageUpload";
import { clubEnabled } from "./club";

export interface GalleryImage {
  position?: number;
  event_id?: string | null;
  category?: string | null;
  id: string;
  title: string | null;
  description: string | null;
  image_url: string;
  created_at: string;
  seo_title: string | null;
  seo_description: string | null;
  alt_text: string | null;
}

const fields = "id, title, description, image_url, created_at, seo_title, seo_description, alt_text";

/** File names from a Mac store "ž" as "z" and a separate caron. Join them into one letter. */
export function joinAccents<T extends object>(row: T): T {
  return Object.fromEntries(Object.entries(row).map(([key, value]) =>
    [key, typeof value === "string" && key !== "image_url" ? value.normalize("NFC") : value])) as T;
}

export async function loadGallery() {
  const legacy = document.querySelector('meta[name="gallery-categories"][content="automatic"]');
  const response = clubEnabled ? await supabase.from("gallery_images")
    .select(`${fields}, category, position, event_id`).order("created_at", { ascending: false })
    : legacy ? null : await supabase.from("gallery_images").select(`${fields}, category`)
    .order("created_at", { ascending: false });

  // Development builds and offline prerenders may not know the schema yet.
  const missingColumn = !response || (response.error?.code === "42703" && response.error.message.includes("category"));
  const { data, error } = missingColumn
    ? await supabase.from("gallery_images").select(fields).order("created_at", { ascending: false })
    : response;
  if (error) throw error;
  return { images: ((data ?? []) as GalleryImage[]).map(joinAccents), categoryEnabled: !missingColumn };
}

export async function uploadPhoto(file: File, category?: string) {
  const upload = await prepareImageUpload(file);
  const extension = upload.name.split(".").pop()?.toLowerCase();
  const path = `images/${crypto.randomUUID()}.${extension}`;
  const bucket = supabase.storage.from("gallery");
  const { error } = await bucket.upload(path, upload, { cacheControl: "2592000", upsert: false });
  if (error) throw error;
  const { data, error: insertError } = await supabase.from("gallery_images").insert({
    title: file.name.replace(/\.[^.]+$/, "").normalize("NFC") || null,
    image_url: bucket.getPublicUrl(path).data.publicUrl,
    ...(category !== undefined && { category: category || null }),
  }).select().single();
  if (insertError) {
    await bucket.remove([path]);
    throw insertError;
  }
  return data;
}

export function getUserFriendlyError(error: unknown, context: 'upload' | 'delete'): string {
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
