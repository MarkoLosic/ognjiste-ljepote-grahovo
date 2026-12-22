import { useState } from "react";
import { Check, Copy, Facebook, MessageCircle, Phone, Share2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SITE_BASE_URL } from "@/lib/seo";

interface ShareProps {
  title: string;
  path: string;
  compact?: boolean;
}

export function ShareButton({ title, path, compact }: ShareProps) {
  const [copy, setCopy] = useState<"idle" | "done" | "manual">("idle");
  const url = SITE_BASE_URL + path;
  const message = encodeURIComponent(title + " " + url);
  const links = [
    { name: "WhatsApp", Icon: MessageCircle, href: "https://wa.me/?text=" + message },
    { name: "Viber", Icon: Phone, href: "viber://forward?text=" + message },
    { name: "Facebook", Icon: Facebook, href: "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url) },
  ];

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy("done");
    } catch {
      setCopy("manual");
    }
  }

  return (
    <Dialog onOpenChange={() => setCopy("idle")}>
      <DialogTrigger asChild>
        <button type="button" aria-label={"Podijeli — " + title}
          className="inline-flex min-h-11 min-w-11 justify-center items-center gap-2 py-2 text-sm font-medium hover:underline">
          <Share2 size={compact ? 24 : 17} />{!compact && "Podijeli"}
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-card">
        <DialogTitle className="font-serif text-2xl">Podijeli</DialogTitle>
        <DialogDescription className="break-words">{title}</DialogDescription>
        <div className="divide-y">
          {links.map(({ name, Icon, href }) => (
            <a key={name} href={href} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-3 py-3 hover:text-forest hover:underline">
              <Icon size={19} /> {name}
            </a>
          ))}
          <button type="button" className="flex w-full items-center gap-3 py-3 hover:text-forest" onClick={copyLink}>
            {copy === "done" ? <Check size={19} /> : <Copy size={19} />}
            <span aria-live="polite">{copy === "done" ? "Link je kopiran" : "Kopiraj link"}</span>
          </button>
        </div>
        {copy === "manual" && (
          <label className="text-sm">Označite i kopirajte link
            <input className="mt-2 w-full rounded border p-2" readOnly value={url} onFocus={event => event.target.select()} />
          </label>
        )}
      </DialogContent>
    </Dialog>
  );
}
