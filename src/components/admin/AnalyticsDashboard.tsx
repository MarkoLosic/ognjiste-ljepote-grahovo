import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Eye, Users } from "lucide-react";
import { useAnalytics } from "@/hooks/useAnalytics";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function AnalyticsDashboard() {
  const { data, loading, error } = useAnalytics();
  if (loading) return <div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-primary" /></div>;
  if (error || !data) return <p className="rounded-lg border p-5 text-sm text-muted-foreground">{error ?? "Nema podataka o posjetama."}</p>;

  const chart = data.days.map((day) => ({
    ...day,
    label: new Date(`${day.date}T12:00:00`).toLocaleDateString("bs-BA", { day: "numeric", month: "short" }),
  }));

  return <div className="space-y-5">
    <div className="grid gap-4 sm:grid-cols-2">
      <Card><CardContent className="flex items-center gap-4 p-5"><Eye className="h-8 w-8 text-primary" /><div><p className="text-sm text-muted-foreground">Pregledi stranica · 30 dana</p><p className="text-2xl font-semibold">{data.pageviews.toLocaleString("bs-BA")}</p></div></CardContent></Card>
      <Card><CardContent className="flex items-center gap-4 p-5"><Users className="h-8 w-8 text-primary" /><div><p className="text-sm text-muted-foreground">Posjete · 30 dana</p><p className="text-2xl font-semibold">{data.visitors.toLocaleString("bs-BA")}</p></div></CardContent></Card>
    </div>
    <Card><CardHeader><CardTitle>Saobraćaj kroz zadnjih 30 dana</CardTitle></CardHeader><CardContent><div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <defs><linearGradient id="pageviewsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.28} /><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient></defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={20} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
        <Tooltip />
        <Area type="monotone" dataKey="pageviews" name="Pregledi" stroke="hsl(var(--primary))" fill="url(#pageviewsFill)" />
      </AreaChart></ResponsiveContainer>
    </div></CardContent></Card>
    <Card><CardHeader><CardTitle>Najposjećenije stranice · 30 dana</CardTitle></CardHeader><CardContent>
      {data.topPages.length ? <ul className="space-y-3">{data.topPages.map(({ path, views }) => <li key={path} className="flex justify-between gap-4 text-sm"><span className="truncate">{path}</span><span className="font-medium tabular-nums">{views.toLocaleString("bs-BA")}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Nema još zabilježenih posjeta. Statistika počinje od objave ove verzije.</p>}
    </CardContent></Card>
    <p className="text-xs text-muted-foreground">Statistika koristi sesijski identifikator u pregledniku. Ne bilježimo IP adresu ni query parametre URL-a. Posjeta je broj anonimnih sesija, ne broj jedinstvenih osoba.</p>
  </div>;
}
