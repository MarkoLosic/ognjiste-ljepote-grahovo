import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { photoCategory } from "@/lib/galleryCategories";
import Galerija from "./Galerija";

const { order, update, eq } = vi.hoisted(() => ({ order: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock("@/components/layout/Layout", () => ({ Layout: ({ children }) => children }));
vi.mock("@/hooks/useAdmin", () => ({ useAdmin: () => ({ isAdmin: true }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ order }), update }) },
}));

const image = {
  title: "Stožišta1", id: "v1", image_url: "/selo.jpg", category: null,
  alt_text: null, seo_title: null, description: null, seo_description: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  order.mockResolvedValue({ data: [image], error: null });
  update.mockReturnValue({ eq });
  eq.mockResolvedValue({ error: null });
});

it.each([
  ["Troglav11", "Planine"], ["Šatorskojezero", "Priroda"], ["Stožišta1", "Sela"],
  ["Centar Bosanskog Grahova", "Grad"], ["IMG_12345", "Ostalo"],
])("classifies %s as %s", (title, expected) => {
  expect(photoCategory({ ...image, title })).toBe(expected);
});

it("uses the existing gallery when the category column is unavailable", async () => {
  order.mockResolvedValueOnce({ error: { code: "42703", message: "Missing column category" } });
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Galerija /></MemoryRouter>);
  expect(await screen.findByRole("button", { name: image.title })).toBeInTheDocument();
  expect(order).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Planine" }));
  expect(screen.queryByRole("button", { name: image.title })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Sela" }));
  expect(screen.getByRole("button", { name: image.title })).toBeInTheDocument();
});

it("allows the admin to override an automatic category", async () => {
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Galerija /></MemoryRouter>);
  fireEvent.click(await screen.findByRole("button", { name: "Uredi fotografiju" }));
  fireEvent.change(screen.getByRole("combobox", { name: "Kategorija" }), { target: { value: "Priroda" } });
  fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
  await waitFor(() => expect(update).toHaveBeenCalledWith(expect.objectContaining({ category: "Priroda" })));
  expect(eq).toHaveBeenCalledWith("id", image.id);
  fireEvent.click(screen.getByRole("button", { name: "Priroda" }));
  expect(screen.getByRole("button", { name: image.title })).toBeInTheDocument();
  // The only village photo moved, so its empty category is hidden.
  expect(screen.queryByRole("button", { name: "Sela" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Grad" }));
  expect(screen.queryByRole("button", { name: image.title })).toBeNull();
});

it("opens a linked upload, updates the shared link on navigation and closes the viewer", async () => {
  const scroll = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  try {
    render(<MemoryRouter initialEntries={["/galerija#foto-v1"]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Galerija /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: "Podijeli — " + image.title })).toBeVisible();
    fireEvent.keyDown(screen.getByRole("button", { name: "Podijeli — " + image.title }), { key: "ArrowRight" });
    fireEvent.click(await screen.findByRole("button", { name: /Podijeli — Pogled na planine/ }));
    const url = new URL(screen.getByRole("link", { name: "Facebook" }).getAttribute("href")!);
    expect(url.searchParams.get("u")).toMatch(/\/galerija#foto-panorama$/);
    fireEvent.click(screen.getByRole("button", { name: "Kopiraj link" }));
    const manual = await screen.findByRole("textbox");
    expect(manual).toHaveValue(url.searchParams.get("u"));
    fireEvent.keyDown(manual, { key: "ArrowRight" });
    expect(manual).toHaveValue(url.searchParams.get("u"));
    fireEvent.click(screen.getByRole("button", { name: "Zatvori" }));
    fireEvent.click(screen.getByRole("button", { name: "Zatvori" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  } finally {
    HTMLElement.prototype.scrollIntoView = scroll;
  }
});

it("joins letters and accents that a Mac stores separately", async () => {
  order.mockResolvedValue({ data: [{ ...image, title: "Stožišta1".normalize("NFD") }], error: null });
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><Galerija /></MemoryRouter>);
  expect(await screen.findByRole("button", { name: "Stožišta1".normalize("NFC") })).toBeInTheDocument();
});
