import { useState } from "react";
import { Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Lock, Mail, AlertCircle } from "lucide-react";
import { Layout } from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSEO } from "@/lib/seo";
import { useAuth } from "@/contexts/AuthContext";
import { localPreview } from "@/lib/club";

export default function Login() {
  useSEO({
    title: "Admin prijava — Ognjište Bosansko Grahovo",
    description: "Prijava za administratore društva Ognjište Bosansko Grahovo.",
    path: "/login",
    noIndex: true,
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn, user, previewActive, openPreview } = useAuth();

  if (localPreview ? previewActive : user) return <Navigate to="/admin" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error } = await signIn(email.trim(), password);
      if (error) setError("Prijava nije uspjela. Provjerite e-mail i lozinku.");
    } catch {
      setError("Prijava trenutno nije dostupna. Pokušajte ponovo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <section className="section-padding bg-cream min-h-[70vh] flex items-center">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-md mx-auto"
          >
            <div className="bg-background rounded-xl p-8 shadow-lg">
              <div className="text-center mb-8">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                  <ShieldCheck aria-hidden="true" className="h-8 w-8 text-primary" />
                </div>
                <h1 className="font-serif text-3xl font-bold text-foreground">
                  Admin prijava
                </h1>
                <p className="text-muted-foreground mt-2">
                  {localPreview
                    ? "Lokalni pregled koristi probne podatke. Za ulazak vam ne treba lozinka."
                    : "Koristite administratorski ili urednički nalog društva."}
                </p>
              </div>

              {localPreview ? (
                <Button className="w-full min-h-11" onClick={openPreview}>Otvori lokalni panel</Button>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                  {error && (
                    <div role="alert" className="flex items-center gap-2 p-3 bg-destructive/10 text-destructive rounded-lg text-sm">
                      <AlertCircle className="h-4 w-4 flex-shrink-0" />
                      {error}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        autoComplete="username"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@example.com"
                        className="pl-10"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Lozinka</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="password"
                        type="password"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pl-10"
                        required
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                    disabled={loading}
                  >
                    {loading ? "Prijava..." : "Prijavi se"}
                  </Button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      </section>
    </Layout>
  );
}
