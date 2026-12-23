import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { guideTypes, kinds, localPreview, safeLink, sections, type Entry } from "@/lib/club";
import { profile, readGPX } from "@/lib/trails";

const select = "mt-1 block h-11 w-full rounded-md border bg-background px-2";
const date = (iso: string) => new Date(iso).toLocaleString("bs", { timeZone: "Europe/Sarajevo" });
function dateInput(iso?: string) {
  if (!iso) return "";
  const time = new Date(iso);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function Editor({
  item,
  admin,
  save,
  close,
}: {
  item?: Entry;
  admin: boolean;
  save: (item: Entry) => Promise<void>;
  close: () => void;
}) {
  const [kind, setKind] = useState<Entry["kind"]>(item?.kind ?? "trail");
  const [publish, setPublish] = useState(!!item?.publish_at);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const d = item?.details ?? {};
  const photos = useQuery({
    queryKey: ["club", "photo-options"],
    enabled: admin && !localPreview && kind !== "video",
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_images")
        .select("image_url,title,alt_text")
        .order("created_at", { ascending: false })
        .limit(250);
      if (error) throw error;
      return data;
    },
  });
  const media = ["comparison", "video", "panorama"].includes(kind);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "").trim();
    setBusy(true);
    try {
      if (!field("title")) throw Error("Unesite naziv.");
      const details: Entry["details"] = { en: field("en"), de: field("de") };
      for (const key of ["image", "url"] as const) {
        if (!field(key)) continue;
        details[key] = safeLink(field(key));
        if (!details[key]) throw Error("Koristite punu HTTPS adresu bez korisničkih podataka.");
      }
      if (kind === "trail") {
        const file = form.get("gpx") as File;
        details.track = file.size ? await readGPX(file) : d.track;
        if (!details.track) throw Error("Odaberite GPX datoteku.");
        details.minutes = Number(field("minutes"));
        details.difficulty = field("difficulty");
      }
      if (kind === "guide") {
        details.category = field("category");
        details.lat = Number(field("lat"));
        details.lon = Number(field("lon"));
      }
      if (kind === "project") {
        details.goal = Number(field("goal"));
        details.raised = Number(field("raised"));
      }
      if (kind === "page") details.page = field("page");
      if (kind === "comparison" && details.image === details.url) throw Error("Odaberite dvije različite slike.");
      const publish_at =
        admin && publish ? (field("when") ? new Date(field("when")) : new Date()).toISOString() : null;
      await save({
        id: item?.id ?? crypto.randomUUID(),
        kind,
        title: field("title"),
        body: field("body"),
        details,
        position: Number(field("position")),
        publish_at,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Čuvanje nije uspjelo. Provjerite pristup i podatke.");
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !busy) close();
      }}
    >
      <DialogContent className="max-h-[92dvh] w-[calc(100%-2rem)] max-w-2xl grid-cols-1 overflow-y-auto bg-card p-4 sm:p-6">
        <DialogTitle className="pr-6 font-serif text-2xl">{item ? "Uredi sadržaj" : "Novi sadržaj"}</DialogTitle>
        <DialogDescription>
          {localPreview
            ? "Lokalni podaci se brišu pri gašenju razvojnog servera."
            : "Samo administrator može objaviti provjereni sadržaj."}
        </DialogDescription>
        <form onSubmit={submit}>
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-4 text-sm font-medium sm:grid-cols-2 [&_input]:mt-1 [&_textarea]:mt-1"
          >
            <label>
              Vrsta sadržaja
              <select
                disabled={!!item}
                className={select}
                value={kind}
                onChange={(e) => setKind(e.target.value as Entry["kind"])}
              >
                {Object.entries(kinds).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Redoslijed prikaza
              <Input
                type="number"
                name="position"
                defaultValue={item?.position ?? 0}
                min={0}
                max={99999}
                required
              />
            </label>
            <label className="sm:col-span-2">
              Naziv
              <Input name="title" defaultValue={item?.title} maxLength={160} required />
            </label>
            <label className="sm:col-span-2">
              Opis i upute
              <Textarea
                name="body"
                defaultValue={item?.body}
                maxLength={6000}
                required={!media && kind !== "partner"}
              />
            </label>
            {kind === "page" && (
              <label>
                Stranica
                <select name="page" defaultValue={d.page} className={select}>
                  {Object.entries(sections).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === "trail" && (
              <>
                <label className="min-w-0 sm:col-span-2">
                  GPX trag do 4 MB
                  {d.track &&
                    " · " +
                      (profile(d.track).distance / 1000).toFixed(2) +
                      " km · ostavite prazno za postojeći trag"}
                  <Input type="file" name="gpx" accept=".gpx" required={!d.track} />
                </label>
                <label>
                  Procijenjeno trajanje u minutama
                  <Input type="number" name="minutes" min={1} max={99999} defaultValue={d.minutes} required />
                </label>
                <label>
                  Težina
                  <select name="difficulty" defaultValue={d.difficulty ?? ""} required className={select}>
                    <option value="">Odaberite težinu</option>
                    {["Laka", "Srednje teška", "Teška", "Vrlo teška"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {kind === "guide" && (
              <>
                <label className="sm:col-span-2">
                  Kategorija
                  <select name="category" defaultValue={d.category} className={select}>
                    {guideTypes.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Geografska širina
                  <Input type="number" name="lat" step="any" min="-90" max="90" defaultValue={d.lat} required />
                </label>
                <label>
                  Geografska dužina
                  <Input type="number" name="lon" step="any" min="-180" max="180" defaultValue={d.lon} required />
                </label>
              </>
            )}
            {kind === "project" && (
              <>
                <label>
                  Cilj u KM
                  <Input name="goal" type="number" step="0.01" min="0.01" defaultValue={d.goal} required />
                </label>
                <label>
                  Prikupljeno u KM
                  <Input name="raised" type="number" step="0.01" min="0" defaultValue={d.raised ?? 0} required />
                </label>
              </>
            )}
            <datalist id="gallery-sources">
              {photos.data?.map((photo) => (
                <option key={photo.image_url} value={photo.image_url}>
                  {photo.title || photo.alt_text || "Fotografija"}
                </option>
              ))}
            </datalist>
            {kind !== "video" && (
              <label className="sm:col-span-2">
                {kind === "comparison"
                  ? "Slika prije"
                  : kind === "panorama"
                    ? "Cilindrična panorama od 360°"
                    : "Slika iz galerije"}{" "}
                · HTTPS
                <Input name="image" list="gallery-sources" type="url" defaultValue={d.image} required={media} />
              </label>
            )}
            {kind !== "panorama" && kind !== "trail" && (
              <label className="sm:col-span-2">
                {kind === "video"
                  ? "Direktan video zapis"
                  : kind === "comparison"
                    ? "Slika poslije"
                    : kind === "project"
                      ? "Link za donaciju"
                      : "Poveznica"}{" "}
                · HTTPS
                <Input
                  name="url"
                  list={kind === "comparison" ? "gallery-sources" : undefined}
                  type="url"
                  defaultValue={d.url}
                  required={media}
                />
              </label>
            )}
            <details className="sm:col-span-2">
              <summary className="cursor-pointer">Prevodi opisa</summary>
              <label>
                English
                <Textarea name="en" defaultValue={d.en} maxLength={6000} />
              </label>
              <label>
                Deutsch
                <Textarea name="de" defaultValue={d.de} maxLength={6000} />
              </label>
            </details>
            {admin && (
              <label className="flex items-center gap-2 sm:col-span-2">
                <input
                  className="size-5 shrink-0"
                  type="checkbox"
                  checked={publish}
                  onChange={(e) => setPublish(e.target.checked)}
                />
                Podaci su provjereni i spremni za objavu
              </label>
            )}
            {admin && publish && (
              <label className="min-w-0 sm:col-span-2">
                Termin po vremenu uređaja · prazno za odmah
                <Input name="when" type="datetime-local" defaultValue={dateInput(item?.publish_at)} />
              </label>
            )}
          </fieldset>
          {error && (
            <p role="alert" className="mt-3 text-destructive">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={close}>
              Odustani
            </Button>
            <Button disabled={busy}>{busy ? "Čuvanje…" : publish ? "Sačuvaj za objavu" : "Sačuvaj nacrt"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AccessAndHistory() {
  const [message, setMessage] = useState("");
  const editors = useQuery({
    queryKey: ["editors"],
    queryFn: async () => {
      const { data, error } = await supabase.from("club_editors").select("user_id");
      if (error) throw error;
      return data;
    },
  });
  const history = useQuery({
    queryKey: ["club", "history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("club_history")
        .select("*")
        .order("changed_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
  });
  async function change(user_id: string, remove = false) {
    if (
      !confirm(
        (remove ? "Ukloniti pravo uređivanja nacrta za " : "Dodijeliti pravo uređivanja nacrta za ") +
          user_id +
          "?",
      )
    )
      return;
    const table = supabase.from("club_editors");
    const { error } = remove ? await table.delete().eq("user_id", user_id) : await table.insert({ user_id });
    setMessage(error ? "Promjena nije uspjela. Provjerite ID korisnika." : "Prava su ažurirana.");
    await Promise.all([editors.refetch(), history.refetch()]);
  }
  return (
    <details className="mt-4 border-t pt-4 text-sm">
      <summary className="cursor-pointer font-medium">Urednici i posljednje izmjene</summary>
      <p className="my-2">Urednici mogu mijenjati i brisati sve nacrte. Objavu odobrava administrator.</p>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void change(String(new FormData(e.currentTarget).get("id")).trim());
        }}
      >
        <Input
          name="id"
          aria-label="ID korisnika"
          placeholder="UUID postojećeg korisnika"
          required
          className="max-w-sm"
        />
        <Button>Dodaj urednika</Button>
      </form>
      {message && <p role="status">{message}</p>}
      {editors.data?.map((e) => (
        <div className="my-1 flex flex-wrap items-center gap-2 break-all" key={e.user_id}>
          {e.user_id}
          <Button variant="outline" onClick={() => void change(e.user_id, true)}>
            Ukloni
          </Button>
        </div>
      ))}
      {(editors.isError || history.isError) && <p role="alert">Pregled nije učitan.</p>}
      <ol className="mt-4 max-h-72 divide-y overflow-auto">
        {history.data?.map((row) => (
          <li key={row.id} className="break-words py-2">
            {date(row.changed_at)} · {row.action} · {row.resource} · {row.title ?? row.record_id} · {row.actor}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function ClubManager({ admin }: { admin: boolean }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [error, setError] = useState("");
  const entries = useQuery({
    queryKey: ["club", "manage", admin],
    gcTime: 0,
    retry: false,
    refetchInterval: 60000,
    queryFn: async () => {
      const { data, error } = await supabase.from("club_content").select("*").order("position");
      if (error) throw error;
      return data;
    },
  });
  async function write(item: Entry, remove = false) {
    const table = supabase.from("club_content");
    const query = remove
      ? table.delete().eq("id", item.id)
      : editing === "new"
        ? table.insert(item)
        : table.update(item).eq("id", item.id);
    const { error } = await query.select("id").single();
    if (error) throw error;
    await client.invalidateQueries({ queryKey: ["club"] });
    setEditing(null);
    setError("");
  }
  return (
    <section className="container mx-auto px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl font-semibold">Sadržaj sajta</h2>
        <Button disabled={!entries.data} onClick={() => setEditing("new")}>
          Novi sadržaj
        </Button>
      </div>

      {entries.isLoading && <p>Učitavanje…</p>}
      {entries.isError && <p role="alert">Provjerite pristup i migraciju za sadržaj sajta.</p>}
      {error && <p role="alert">{error}</p>}
      {entries.data && (
        <p className="mt-3 text-sm">
          Ukupno {entries.data.length} · Nacrti {entries.data.filter((e) => !e.publish_at).length} · Zakazano{" "}
          {entries.data.filter((e) => Date.parse(e.publish_at) > Date.now()).length}
        </p>
      )}
      <ul className="mt-4 divide-y">
        {entries.data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0 break-words">
              <h3 className="font-semibold">{item.title}</h3>
              <p className="text-sm">
                {kinds[item.kind]} ·{" "}
                {item.publish_at
                  ? (Date.parse(item.publish_at) > Date.now() ? "Zakazano " : "Objavljeno ") +
                    date(item.publish_at)
                  : "Nacrt"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditing(item)}>
                Uredi
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (confirm("Obrisati „" + item.title + "“?"))
                    void write(item, true).catch(() => setError("Brisanje nije uspjelo."));
                }}
              >
                Obriši
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <Editor
          admin={admin}
          item={editing === "new" ? undefined : editing}
          save={write}
          close={() => setEditing(null)}
        />
      )}
      {admin && !localPreview && <AccessAndHistory />}
    </section>
  );
}
