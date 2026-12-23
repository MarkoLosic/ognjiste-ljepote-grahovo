import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { VillageImagesManager } from "./VillageImagesManager";

const api = vi.hoisted(() => ({ select: vi.fn(), upsert: vi.fn(), loadGallery: vi.fn(), uploadPhoto: vi.fn() }));
vi.mock("@/lib/galleryImages", () => api);
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => api } }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
const photo = { id: "photo-1", title: "Jutro", image_url: "/slika.jpg" };

beforeEach(() => {
  vi.clearAllMocks();
  api.select.mockResolvedValue({ data: [] });
  api.upsert.mockResolvedValue({ error: null });
  api.loadGallery.mockResolvedValue({ images: [], categoryEnabled: true });
});

async function selectVillage(name: string) {
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><VillageImagesManager /></MemoryRouter>);
  fireEvent.change(await screen.findByLabelText("Odaberi selo"), { target: { value: name } });
}

it("supports the first upload for a featured village and waits for confirmation", async () => {
  api.uploadPhoto.mockResolvedValue(photo);
  await selectVillage("Stožišta");
  expect(screen.getByText("Dodaj slike")).toBeEnabled();
  fireEvent.click(screen.getByText("Dodaj sliku za Stožišta"));
  const file = new File(["image"], "Jutro.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByLabelText("Odaberi datoteku"), { target: { files: [file] } });
  fireEvent.click(screen.getByText("Učitaj (1)"));
  expect(await screen.findByAltText("Slika za Stožišta")).toHaveAttribute("src", photo.image_url);
  expect(api.uploadPhoto).toHaveBeenCalledWith(file, "Sela");
  expect(api.upsert).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Sačuvaj izbor"));
  await screen.findByText("Slika je povezana sa selom.");
  expect(api.upsert).toHaveBeenCalledWith({ village_name: "Stožišta", gallery_image_id: photo.id }, { onConflict: "village_name" });
});

it("reuses a gallery image and restores the default without deleting that image", async () => {
  api.loadGallery.mockResolvedValue({ images: [photo], categoryEnabled: false });
  await selectVillage("Bastasi");
  fireEvent.click(screen.getByText("Odaberi iz galerije"));
  fireEvent.click(await screen.findByText("Jutro"));
  fireEvent.click(screen.getByRole("button", { name: "Sačuvaj izbor" }));
  await screen.findByText("Slika je povezana sa selom.");
  fireEvent.click(screen.getByText("Vrati zadanu sliku"));
  fireEvent.click(screen.getByText("Sačuvaj izbor"));
  await waitFor(() => expect(screen.getByText("Sačuvaj izbor")).toBeDisabled());
  expect(api.upsert).toHaveBeenLastCalledWith({ village_name: "Bastasi", gallery_image_id: null }, { onConflict: "village_name" });
  expect(screen.getByText("Odaberi iz galerije")).toBeEnabled();
  expect(api.uploadPhoto).not.toHaveBeenCalled();
});
