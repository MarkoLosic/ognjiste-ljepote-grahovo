import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ClubProvider } from "./ClubProvider";
import { TrailExplorer } from "./TrailExplorer";
import { Footer } from "./layout/Footer";

const api = vi.hoisted(() => ({ abortSignal: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: () => api } }));
vi.mock("@/lib/club", () => ({ clubEnabled: true }));
vi.mock("leaflet", () => ({ map: () => { throw Error("Offline"); } }));

const trail = {
  id: "one", kind: "trail", title: "Test staza", body: "", publish_at: "2025-01-01T00:00:00Z",
  details: { track: [[[44, 16, null], [44.01, 16, null]]] },
};

afterEach(() => localStorage.removeItem("ognjiste-saved-trails"));

it("shows the map and links only for a published, usable track, even with a saved copy", async () => {
  const client = new QueryClient();
  localStorage.setItem("ognjiste-saved-trails", JSON.stringify([trail]));
  api.abortSignal.mockResolvedValueOnce({ data: [trail] });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/planine?staza=one"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ClubProvider>
          <TrailExplorer />
          <Footer />
        </ClubProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.queryByText("Otvori GPX")).toBeNull();
  expect(await screen.findByRole("region", { name: "Mapa staze" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Planinarske staze" })).toHaveAttribute("href", "/planine#staze");
  expect(screen.getByText("Ukloni kopiju")).toBeVisible();

  api.abortSignal.mockResolvedValueOnce({ data: [
    { ...trail, publish_at: null }, { ...trail, details: { track: [[]] } },
  ] });
  await client.invalidateQueries({ queryKey: ["club"] });
  await waitFor(() => expect(screen.queryByRole("region", { name: "Mapa staze" })).toBeNull());
  expect(screen.queryByText("Otvori GPX")).toBeNull();
  expect(screen.queryByRole("link", { name: "Planinarske staze" })).toBeNull();
});
