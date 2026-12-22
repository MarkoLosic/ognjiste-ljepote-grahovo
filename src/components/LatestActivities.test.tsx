import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { LatestActivities } from "./LatestActivities";

const { request, order } = vi.hoisted(() => ({ request: vi.fn(), order: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const query = { select: () => query, order, range: () => query, abortSignal: request };
  order.mockReturnValue(query);
  return { supabase: { from: () => query } };
});

const rows = Array.from({ length: 5 }, (_, i) => ({
  id: String(i), title: "Izlet " + i, description: null,
  image_url: "/izlet-" + i + ".jpg", created_at: "2026-11-19T23:30:00Z",
}));

beforeEach(() => {
  vi.clearAllMocks();
  request.mockResolvedValue({ data: rows, count: rows.length, error: null });
});

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <LatestActivities />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it("shows the three newest posts with local dates, original images and working links", async () => {
  show();
  expect(await screen.findAllByRole("article")).toHaveLength(3);
  expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
  expect(screen.queryByText("Izlet 3")).toBeNull();
  expect(screen.getAllByText("20. novembar 2026.")).toHaveLength(3);
  const link = screen.getByRole("link", { name: /Izlet 0/ });
  expect(link).toHaveAttribute("href", "/aktivnosti/0");
  expect(link.querySelector("img")).toHaveAttribute("src", "/izlet-0.jpg");
  expect(screen.getByRole("link", { name: "Sve aktivnosti" })).toHaveAttribute("href", "/aktivnosti");
});

it("shows a real empty state", async () => {
  request.mockResolvedValueOnce({ data: [], count: 0, error: null });
  show();
  expect(await screen.findByText("Još nema objavljenih aktivnosti.")).toBeInTheDocument();
  expect(screen.queryByRole("article")).toBeNull();
});

it("recovers from a failed request with one available post", async () => {
  request.mockResolvedValueOnce({ error: new Error("offline") })
    .mockResolvedValueOnce({ data: [rows[0]], count: 1, error: null });
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Pokušaj ponovo" }));
  await waitFor(() => expect(screen.getAllByRole("article")).toHaveLength(1));
  expect(screen.queryByRole("alert")).toBeNull();
});
