import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { getUserFriendlyError, uploadPhoto, type GalleryImage } from "@/lib/galleryImages";
import { CategoryField } from "./CategoryField";

interface Props {
  enabled: boolean;
  categoryEnabled: boolean;
  initialCategory?: string;
  village?: string;
  onUploaded: (images: GalleryImage[]) => void;
}

export function GalleryUpload({ enabled, categoryEnabled, initialCategory = "", village, onUploaded }: Props) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const busy = progress !== null;
  const title = village ? "Dodaj sliku za " + village : "Dodaj slike";

  function changeOpen(next: boolean) {
    if (busy) return;
    setFiles([]);
    setError("");
    setCategory(initialCategory);
    setOpen(next);
  }

  function choose(selection: File[]) {
    if (!selection.length) return;
    setFiles([]);
    if (selection.some(file => !/^image\/(jpeg|png|gif|webp)$/.test(file.type) || !/\.(jpe?g|png|webp|gif)$/i.test(file.name)))
      return setError("Odaberite JPG, PNG, WebP ili GIF sliku.");
    if (selection.some(file => !file.size || file.size > 10 * 1024 * 1024))
      return setError("Svaka slika mora imati sadržaj i biti do 10 MB.");
    if (selection.reduce((sum, file) => sum + file.size, 0) > 100 * 1024 * 1024)
      return setError("Ukupna veličina odabranih slika prelazi 100 MB.");
    setError("");
    setFiles(selection);
  }

  async function submit() {
    if (busy || !files.length) return;
    setProgress(0);
    setError("");
    const uploaded: GalleryImage[] = [];
    const failed: File[] = [];
    const messages: string[] = [];
    for (const file of files) {
      try {
        uploaded.push(await uploadPhoto(file, categoryEnabled ? category : undefined));
      } catch (err) {
        failed.push(file);
        messages.push(file.name + " — " + getUserFriendlyError(err, "upload"));
      }
      setProgress(Math.round(100 * (uploaded.length + failed.length) / files.length));
    }
    setProgress(null);
    setFiles(failed);
    setError(messages.join("\n"));
    if (!failed.length) setOpen(false);
    if (uploaded.length) {
      onUploaded(uploaded);
      toast({ title: village ? "Slika je dodana u galeriju. Sačuvajte izbor za selo." : "Dodano u galeriju · " + uploaded.length });
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button disabled={!enabled} variant={village ? "outline" : "default"} className="min-h-11 h-auto gap-2 whitespace-normal">
          <ImagePlus size={18} />{title}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogTitle className="pr-5 font-serif text-2xl">{title}</DialogTitle>
        <DialogDescription>
          {village && "Slika će biti dodana u galeriju. Potom potvrdite izbor za selo. "}
          JPG, PNG, GIF ili WebP do 10 MB po slici{!village && ", ukupno do 100 MB"}.
        </DialogDescription>
        <label className="relative flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed border-primary/50 p-6 text-center focus-within:ring-2">
          <ImagePlus size={32} />
          {village ? "Odaberi datoteku" : "Odaberi datoteke"}
          <input type="file" multiple={!village} accept="image/jpeg,image/png,image/gif,image/webp"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0" disabled={busy}
            onChange={event => { choose(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
        </label>
        {categoryEnabled && <CategoryField value={category} onChange={setCategory} disabled={busy} />}
        {!!files.length && <ul className="max-h-36 min-w-0 overflow-y-auto text-sm">
          {files.map((file, i) => (
            <li className="flex items-center gap-2" key={i}>
              <span className="flex-1 truncate">{file.name}</span>
              <span>{(file.size / 1048576).toFixed(1)} MB</span>
              <Button size="icon" variant="ghost" aria-label={"Ukloni " + file.name} disabled={busy}
                onClick={() => setFiles(files.filter((_, index) => index !== i))}><X size={16} /></Button>
            </li>
          ))}
        </ul>}
        {error && <p role="alert" className="whitespace-pre-line break-words text-sm text-destructive">{error}</p>}
        {busy && <Progress value={progress} />}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" disabled={busy} onClick={() => changeOpen(false)}>Odustani</Button>
          <Button disabled={busy || !files.length} onClick={submit}>
            {busy ? "Učitavanje…" : "Učitaj (" + files.length + ")"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
