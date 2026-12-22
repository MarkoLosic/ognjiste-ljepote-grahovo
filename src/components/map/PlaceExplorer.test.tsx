import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceExplorer } from "./PlaceExplorer";
import { places } from "@/data/places";

vi.mock("./PlaceMap", () => ({ PlaceMap: () => null }));
vi.mock("@/hooks/useVillageImages", () => ({ useVillageImages: () => ({}) }));

describe("Mapa kraja", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", vi.fn());
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><PlaceExplorer /></MemoryRouter>);
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it("shows the full list with unique names and regional coordinates", () => {
    const rows = within(screen.getByRole("list")).getAllByRole("button");
    expect(rows).toHaveLength(places.length);
    expect(new Set(places.map(place => place.name)).size).toBe(places.length);
    for (const place of places) {
      expect(place.description).toBeTruthy();
      expect(place.coordinates[0]).toBeGreaterThan(43.9);
      expect(place.coordinates[0]).toBeLessThan(44.4);
      expect(place.coordinates[1]).toBeGreaterThan(16.1);
      expect(place.coordinates[1]).toBeLessThan(16.8);
    }
  });

  it("finds villages without diacritics and links to the correct location", () => {
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: " STOZISTA " } });
    fireEvent.click(screen.getByRole("button", { name: "Stožišta" }));
    expect(screen.getByRole("link", { name: "Navigacija" })).toHaveAttribute("href", expect.stringContaining("44.20707,16.29642"));
    expect(screen.getByRole("link", { name: "Pročitaj više" })).toHaveAttribute("href", "/grad-i-sela#stozista");
  });

  it("prefers an exact mountain name over a partial lake match", () => {
    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "Sator" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("heading", { name: "Šator" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Google Maps" })).toHaveAttribute("href", expect.stringContaining("/search/"));
  });

  it("combines filters with search and restores all results", () => {
    fireEvent.click(screen.getByRole("button", { name: "Planine" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "jezero" } });
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Prikaži sve lokacije" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(places.length);
  });
});
