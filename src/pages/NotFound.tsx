import { Link, useLocation } from "react-router-dom";
import { useSEO } from "@/lib/seo";

export default function NotFound() {
  const { pathname } = useLocation();
  useSEO({
    title: "Stranica nije pronađena — Ognjište Bosansko Grahovo",
    description: "Tražena stranica nije pronađena.",
    path: pathname,
    noIndex: true,
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">Stranica nije pronađena.</p>
        <Link to="/" className="text-primary underline hover:text-primary/90">
          Povratak na početnu
        </Link>
      </div>
    </main>
  );
}
