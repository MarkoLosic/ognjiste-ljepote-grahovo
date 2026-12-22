import { useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import type * as Leaflet from "leaflet";
import type { Place } from "@/data/places";
import "leaflet/dist/leaflet.css";
import "./map.css";

interface MapProps {
  locations: Place[];
  selected: Place | null;
  onSelect: (place: Place) => void;
}

function fit(map: Leaflet.Map, locations: Place[]) {
  if (locations.length) {
    map.fitBounds(locations.map(p => p.coordinates), { padding: [36, 36], maxZoom: 13, animate: false });
  }
}

export function PlaceMap({ locations, selected, onSelect }: MapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [instance, setInstance] = useState<{ L: typeof Leaflet; map: Leaflet.Map }>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let disposed = false;
    let map: Leaflet.Map;
    // Leaflet accesses window on import, so load it only in the browser.
    import("leaflet").then(L => {
      if (disposed) return;
      map = L.map(container.current, {
        center: [44.17944, 16.36389], zoom: 10,
        zoomControl: false, scrollWheelZoom: false, zoomSnap: 0.25, minZoom: 7, maxZoom: 18,
      });
      L.control.zoom({ position: "bottomright", zoomInTitle: "Približi", zoomOutTitle: "Udalji" }).addTo(map);
      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      tiles.on("tileerror", () => setFailed(true));
      tiles.on("load", () => {
        if (container.current?.querySelector(".leaflet-tile-loaded")) setFailed(false);
      });
      tiles.addTo(map);
      setInstance({ L, map });
    }).catch(() => { if (!disposed) setFailed(true); });

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [attempt]);

  useEffect(() => {
    if (!instance) return;
    const { L, map } = instance;
    const markers = L.layerGroup().addTo(map);
    const showLocations = () => {
      if (selected) map.setView(selected.coordinates, selected.kind === "Planina" ? 12 : 13, { animate: false });
      else fit(map, locations);
    };

    // Group nearby markers in screen pixels so each remains tappable when zoomed out.
    const draw = () => {
      markers.clearLayers();
      const groups: Place[][] = [];
      for (const place of locations) {
        const point = map.project(place.coordinates);
        const near = groups.find(([first]) => first !== selected && point.distanceTo(map.project(first.coordinates)) < 30);
        if (near && place !== selected) near.push(place);
        else groups.push([place]);
      }

      for (const group of groups) {
        const place = group[0];
        const active = place === selected;
        const cluster = group.length > 1;
        const label = cluster ? "Približi lokacije (" + group.length + ")" : place.name;
        const marker = L.marker(place.coordinates, {
          title: label, zIndexOffset: active ? 1000 : 0,
          icon: L.divIcon({
            className: cluster ? "place-pin pin-group" : "place-pin pin-" + place.kind + (active ? " is-selected" : ""),
            html: cluster ? String(group.length) : "",
            iconSize: [28, 28],
          }),
        }).addTo(markers);
        marker.getElement()?.setAttribute("aria-label", label);
        if (cluster) {
          marker.on("click", () => fit(map, group));
        } else {
          marker.bindTooltip(place.name, {
            permanent: active || locations.length === 1,
            direction: "top", offset: [0, -10], className: "place-label",
          });
          marker.on("click", () => onSelect(place));
        }
      }
    };
    showLocations();
    draw();
    map.on("zoomend", draw);
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      showLocations();
    });
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      map.off("zoomend", draw);
      markers.remove();
    };
  }, [instance, locations, selected, onSelect]);

  return (
    <div className="relative isolate min-w-0 h-[42svh] min-h-72 md:h-full md:col-start-2 md:row-start-1 md:row-span-2">
      <div ref={container} role="region" aria-label="Interaktivna mapa grahovskog kraja" className="h-full w-full" />
      {!instance && !failed && <p role="status" className="absolute inset-0 grid place-items-center bg-muted/10">Učitavanje mape…</p>}
      {instance && !failed && (
        <button type="button" className="absolute right-3 top-3 z-[1000] bg-white text-foreground rounded-md shadow-md p-3 hover:bg-cream"
          title="Prikaži sve rezultate na mapi" aria-label="Prikaži sve rezultate na mapi" onClick={() => fit(instance.map, locations)}>
          <Maximize2 size={18} />
        </button>
      )}
      {failed && (
        <div role="alert" className="absolute inset-0 z-[1000] flex flex-col items-center justify-center bg-cream text-center p-6">
          <p>Mapa se nije učitala. Lokacije su dostupne na spisku.</p>
          <button type="button" className="mt-4 underline" onClick={() => {
            setFailed(false);
            setInstance(undefined);
            setAttempt(n => n + 1);
          }}>Pokušaj ponovo</button>
        </div>
      )}
    </div>
  );
}
