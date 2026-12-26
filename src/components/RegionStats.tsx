import { useInView, useReducedMotion, animate } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { places } from "@/data/places";
import { useLanguage } from "@/lib/language";
import { useClub } from "@/hooks/useClub";

function Count({ value }: { value: number }) {
  const [number, setNumber] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!visible || reduced) {
      setNumber(value);
      return;
    }
    const control = animate(0, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (v) => setNumber(Math.round(v)),
    });
    return () => control.stop();
  }, [value, visible, reduced]);
  return (
    <span ref={ref} className="font-serif text-3xl font-semibold tabular-nums">
      {number}
    </span>
  );
}

export function RegionStats() {
  const { t } = useLanguage();
  const entries = useClub();
  const trails = entries.filter((e) => e.kind === "trail").length;
  const projects = entries.filter((e) => e.kind === "project").length;
  return (
    <div className="container mx-auto flex flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 py-6 text-forest">
      <Link className="py-2 hover:underline" to="/grad-i-sela#mapa">
        <Count value={places.length} /> {t("lokacija na mapi", "mapped places", "Orte auf der Karte")}
      </Link>
      <Link className="py-2 hover:underline" to="/planine">
        <Count value={places.filter((p) => p.kind === "Planina").length} /> {t("planina", "mountains", "Berge")}
      </Link>
      {trails > 0 && (
        <Link className="py-2 hover:underline" to="/planine#staze">
          {t("Staze", "Trails", "Wege")} · <Count value={trails} />
        </Link>
      )}
      {projects > 0 && (
        <Link className="py-2 hover:underline" to="/o-nama#podrska">
          {t("Projekti", "Projects", "Projekte")} · <Count value={projects} />
        </Link>
      )}
    </div>
  );
}
