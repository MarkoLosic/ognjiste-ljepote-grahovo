import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ONama from "./ONama";

const { insert, invoke, toast } = vi.hoisted(() => ({
  insert: vi.fn(),
  invoke: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@/components/layout/Layout", () => ({ Layout: ({ children }) => children }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert }), functions: { invoke } },
}));

function submit(message = "  Test poruka  ") {
  render(<ONama />);
  for (const [label, value] of [
    ["Ime i prezime", "  Ana  "],
    ["Email", "ana@example.org"],
    ["Naslov", "Upit"],
    ["Poruka", message],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: "Pošalji" }));
}

describe("Kontakt forma", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("IntersectionObserver", class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    vi.stubGlobal("crypto", { randomUUID: () => "26852f12-07d0-4845-ab50-37477bd82d9c" });
    insert.mockResolvedValue({ error: null });
    invoke.mockResolvedValue({ error: null });
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it("saves without requiring SELECT and notifies with the same id", async () => {
    submit();
    expect(await screen.findByRole("status")).toHaveTextContent("Hvala vam!");
    expect(insert).toHaveBeenCalledWith({
      id: crypto.randomUUID(), name: "Ana", email: "ana@example.org", subject: "Upit", message: "Test poruka",
    });
    expect(invoke).toHaveBeenCalledWith("notify-contact-message", { body: { messageId: crypto.randomUUID() } });
  });

  it("rejects whitespace before contacting Supabase", () => {
    submit("   ");
    expect(insert).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Popunite sva polja" }));
  });

  it("stops a bot that fills in the hidden field", () => {
    const { container } = render(<ONama />);
    fireEvent.change(container.querySelector('[name="ostavite_prazno"]'), { target: { value: "spam" } });
    for (const label of ["Ime i prezime", "Email", "Naslov", "Poruka"]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: "bot@example.org" } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Pošalji" }));
    expect(insert).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Poruka nije poslana" }));
  });

  it("explains the submission limit and keeps the message", async () => {
    insert.mockResolvedValue({ error: { code: "PT429", message: "rate_limited" } });
    submit();
    await waitFor(() => expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ description: expect.stringContaining("Previše poruka") })));
    expect(screen.getByLabelText("Poruka")).toHaveValue("  Test poruka  ");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("keeps input and enables retry after a failed insert", async () => {
    insert.mockRejectedValue(new Error("offline"));
    submit();
    await waitFor(() => expect(screen.getByRole("button", { name: "Pošalji" })).toBeEnabled());
    expect(screen.getByLabelText("Poruka")).toHaveValue("  Test poruka  ");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("keeps the success confirmation when the notification fails", async () => {
    invoke.mockRejectedValue(new Error("offline"));
    submit();
    expect(await screen.findByRole("status")).toHaveTextContent("Hvala vam!");
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Poruka je sačuvana" }));
    expect(screen.queryByRole("button", { name: "Pošalji" })).toBeNull();
  });
});
