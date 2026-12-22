import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { availability, isFull, type ClubEvent } from "@/lib/events";
import { EventCalendar } from "./EventCalendar";
import { EventEditor } from "./admin/EventEditor";
import { EventRegistrations } from "./admin/EventRegistrations";

const api = vi.hoisted(() => ({
  invoke: vi.fn(), rpc: vi.fn(), abortSignal: vi.fn(), insert: vi.fn(), update: vi.fn(),
  single: vi.fn(), in: vi.fn(), eq: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain = { ...api, order: () => chain, select: () => chain, range: () => chain };
  for (const method of [api.in, api.eq, api.insert, api.update]) method.mockReturnValue(chain);
  return { supabase: { functions: { invoke: api.invoke }, rpc: api.rpc, from: () => chain } };
});

const trip: ClubEvent = {
  id: "one", title: "Šator", starts_local: "2099-04-17T00:30:00", starts_at: "2099-04-16T22:30:00Z",
  location: "Grahovo", status: "published", registration_open: true, description: "Izlet", capacity: 4, approved_count: 3,
};
beforeEach(() => {
  vi.clearAllMocks();
  api.abortSignal.mockResolvedValue({ data: [trip], error: null });
  api.single.mockResolvedValue({ data: { id: trip.id, decision_id: "decision" }, error: null });
  api.invoke.mockResolvedValue({ data: { state: "sent" }, error: null });
  api.rpc.mockResolvedValue({ data: "received", error: null });
});

function show(element: React.ReactNode) {
  render(<QueryClientProvider client={new QueryClient()}>{element}</QueryClientProvider>);
}

it("uses the local calendar date and only requests visible events", async () => {
  show(<EventCalendar />);
  expect(await screen.findByText("17. april 2099. u 00:30")).toBeVisible();
  expect(api.in).toHaveBeenCalledWith("status", ["published", "cancelled"]);
  fireEvent.click(await screen.findByRole("button", { name: "Sljedeći mjesec" }, { timeout: 4000 }));
  expect(screen.queryByText("Šator")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Prvi naredni događaj" }));
  expect(screen.getByText("Šator")).toBeVisible();
});

it("submits only contact details and the event id, leaving the place unconfirmed", async () => {
  show(<EventCalendar />);
  fireEvent.click(await screen.findByRole("button", { name: /Prijavi se za/ }));
  fireEvent.change(screen.getByLabelText("Ime i prezime"), { target: { value: " Test Osoba " } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "test@example.invalid" } });
  fireEvent.click(screen.getByText("Pošalji prijavu"));
  expect(await screen.findByText(/Učešće potvrđuje organizator/)).toBeVisible();
  expect(api.rpc).toHaveBeenCalledWith("register_for_event", { p_event_id: trip.id, p_name: "Test Osoba", p_email: "test@example.invalid" });
  expect(screen.getByText("Slobodna mjesta · 1 od 4")).toBeVisible();
});

it("closes registration when cancelled, unpublished, paused or started and distinguishes a full event", () => {
  expect(availability(trip)).toBeNull();
  expect(availability({ ...trip, status: "cancelled" })).toBe("Otkazano");
  expect(availability({ ...trip, status: "draft" })).toBeTruthy();
  expect(availability({ ...trip, registration_open: false })).toBeTruthy();
  expect(availability(trip, Date.parse(trip.starts_at))).toBeTruthy();
  expect(isFull({ ...trip, approved_count: 4 })).toBe(true);
  expect(availability({ ...trip, capacity: null })).toBeNull();
});

it("creates a draft by default and publishes only when selected", async () => {
  const close = vi.fn();
  show(<EventEditor close={close} />);
  expect(screen.getByText("Sačuvaj nacrt")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Naziv događaja"), { target: { value: trip.title } });
  fireEvent.change(screen.getByLabelText("Početak po vremenu u BiH"), { target: { value: "2099-04-17T00:30" } });
  fireEvent.change(screen.getByLabelText("Mjesto okupljanja"), { target: { value: trip.location } });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "published" } });
  fireEvent.click(screen.getByText("Objavi događaj"));
  await waitFor(() => expect(close).toHaveBeenCalled());
  expect(api.insert).toHaveBeenCalledWith({
    title: trip.title, location: trip.location, starts_local: "2099-04-17T00:30", capacity: null,
    registration_open: true, status: "published", description: "",
  });
});

it.each([["Odobri", "approved"], ["Odbij", "rejected"]])("records a manual decision with %s", async (button, status) => {
  api.abortSignal.mockResolvedValue({ data: [{ id: "r", event_id: trip.id, status: "pending", name: "Test", email: "test@example.invalid" }] });
  show(<EventRegistrations event={trip} close={vi.fn()} />);
  const decision = await screen.findByRole("button", { name: button });
  expect(api.update).not.toHaveBeenCalled();
  fireEvent.click(decision);
  await waitFor(() => expect(api.update).toHaveBeenCalledWith({ status }));
  expect(api.eq).toHaveBeenCalledWith("status", "pending");
  expect(api.eq).toHaveBeenCalledWith("event_id", trip.id);
  expect(api.eq).toHaveBeenCalledWith("id", "r");
  expect(await screen.findByText(/E-mail je poslan/)).toBeVisible();
  expect(api.invoke).toHaveBeenCalledWith("notify-event-decision", { body: { decisionId: "decision" } });
});

it("offers a retry without changing the decision a second time", async () => {
  const person = { id: "r", event_id: trip.id, status: "pending", name: "Test", email: "test@example.invalid" };
  const approved = { ...person, status: "approved", decision_id: "decision" };
  api.abortSignal.mockResolvedValueOnce({ data: [person] }).mockResolvedValueOnce({ data: [approved] })
    .mockResolvedValue({ data: [{ ...approved, notification_sent_at: "2027-01-01" }] });
  api.invoke.mockResolvedValueOnce({ data: { state: "unconfigured" } });
  show(<EventRegistrations event={trip} close={vi.fn()} />);
  fireEvent.click(await screen.findByText("Odobri"));
  expect(await screen.findByText(/Slanje e-maila nije podešeno/)).toBeVisible();
  fireEvent.click(screen.getByText("Ponovi slanje"));
  expect(await screen.findByText("E-mail poslan")).toBeVisible();
  expect(screen.queryByText("Ponovi slanje")).toBeNull();
  expect(api.update).toHaveBeenCalledTimes(1);
  expect(api.invoke).toHaveBeenCalledTimes(2);
});

it("never sends a decision if the database refuses the update", async () => {
  api.abortSignal.mockResolvedValue({ data: [{ id: "r", name: "Test", email: "test@example.invalid", status: "pending" }] });
  api.single.mockResolvedValueOnce({ error: { message: "event_unavailable" } });
  show(<EventRegistrations event={trip} close={vi.fn()} />);
  fireEvent.click(await screen.findByText("Odobri"));
  expect(await screen.findByText("Događaj više ne prima učesnike.")).toBeVisible();
  expect(api.invoke).not.toHaveBeenCalled();
});

it("accepts a waitlist request without confirming a place", async () => {
  api.abortSignal.mockResolvedValue({ data: [{ ...trip, approved_count: 4 }] });
  api.rpc.mockResolvedValueOnce({ data: "waitlisted" });
  show(<EventCalendar />);
  fireEvent.click(await screen.findByText("Prijavi se na listu čekanja"));
  fireEvent.change(screen.getByLabelText("Ime i prezime"), { target: { value: "Test Osoba" } });
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "test@example.invalid" } });
  fireEvent.click(screen.getByText("Upiši me na listu čekanja"));
  expect(await screen.findByText(/Zahtjev za listu čekanja je zaprimljen/)).toBeVisible();
  expect(api.invoke).not.toHaveBeenCalled();
});

it("never offers the waitlist when the organizer has paused registrations", async () => {
  api.abortSignal.mockResolvedValue({ data: [{ ...trip, approved_count: 4, registration_open: false }] });
  show(<EventCalendar />);
  expect(await screen.findByText("Prijave su zatvorene")).toBeVisible();
  expect(screen.queryByText(/listu čekanja/)).toBeNull();
});

it("retains order when a place becomes available and waits for admin approval", async () => {
  const pending = ["First", "Second"].map(name => ({
    name, id: name, email: name + "@example.invalid", status: "pending", joined_waitlist: true,
  }));
  api.abortSignal.mockResolvedValue({ data: pending });
  show(<EventRegistrations event={trip} close={vi.fn()} />);
  expect((await screen.findByText("Prvi na redu za slobodno mjesto")).closest("li")).toHaveTextContent("First");
  expect(screen.getByText("Lista čekanja · 2. mjesto").closest("li")).toHaveTextContent("Second");
  expect(api.update).not.toHaveBeenCalled();
  expect(api.invoke).not.toHaveBeenCalled();
});
