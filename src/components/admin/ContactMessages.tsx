import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, Loader2, Check, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type ContactMessage = { id: string; name: string; email: string; subject: string; message: string; created_at: string; read_at: string | null };

export function ContactMessages() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useToast();

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
    if (error) toast({ title: "Poruke nisu učitane", description: error.message, variant: "destructive" });
    else setMessages(data ?? []);
    setLoading(false);
  }, [toast]);

  useEffect(() => { void load(); }, [load]);

  const markRead = async (item: ContactMessage) => {
    setBusy(item.id);
    const read_at = item.read_at ? null : new Date().toISOString();
    const { error } = await supabase.from("contact_messages").update({ read_at }).eq("id", item.id);
    if (error) toast({ title: "Promjena nije sačuvana", description: error.message, variant: "destructive" });
    else setMessages((current) => current.map((message) => message.id === item.id ? { ...message, read_at } : message));
    setBusy(null);
  };

  const remove = async (id: string) => {
    setBusy(id);
    const { error } = await supabase.from("contact_messages").delete().eq("id", id);
    if (error) toast({ title: "Poruka nije obrisana", description: error.message, variant: "destructive" });
    else setMessages((current) => current.filter((message) => message.id !== id));
    setBusy(null);
  };

  return <Card>
    <CardHeader><CardTitle className="flex items-center justify-between"><span className="flex items-center gap-2"><Mail className="h-5 w-5" />Poruke sa kontakt forme</span><span className="text-sm font-normal text-muted-foreground">{messages.filter((message) => !message.read_at).length} nepročitano</span></CardTitle></CardHeader>
    <CardContent>
      {loading ? <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin" /></div> : messages.length === 0 ? <p className="py-8 text-center text-muted-foreground">Još nema poruka.</p> : <div className="space-y-3">
        {messages.map((item) => <article key={item.id} className={`rounded-lg border p-4 ${item.read_at ? "bg-background" : "bg-muted/50"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p translate="no" className="font-semibold">{item.subject}</p><p className="text-sm text-muted-foreground"><span translate="no">{item.name}</span> · <a className="underline" href={`mailto:${item.email}`}>{item.email}</a> · {new Date(item.created_at).toLocaleString("bs-BA")}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy === item.id} onClick={() => void markRead(item)}>{busy === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}{item.read_at ? "Označi nepročitano" : "Pročitano"}</Button><Button size="icon" variant="ghost" aria-label="Obriši poruku" disabled={busy === item.id} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></div></div>
          <p translate="no" className="mt-3 whitespace-pre-wrap text-sm">{item.message}</p>
        </article>)}
      </div>}
    </CardContent>
  </Card>;
}
