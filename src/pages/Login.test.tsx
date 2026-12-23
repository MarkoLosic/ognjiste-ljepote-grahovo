import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { Navbar } from "@/components/layout/Navbar";
import { AuthProvider } from "@/contexts/AuthContext";
import Login from "./Login";

vi.mock("@/components/layout/Layout", () => ({ Layout: ({ children }) => children }));
vi.mock("@/components/layout/SiteSearch", () => ({ SiteSearch: () => null }));
vi.mock("@/components/layout/Preferences", () => ({ Preferences: () => null }));
vi.mock("@/lib/club", () => ({ localPreview: false, clubEnabled: true }));
const api = vi.hoisted(() => ({ login: vi.fn(), role: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  let notify;
  const chain = { select: () => chain, eq: () => chain, abortSignal: () => chain, maybeSingle: api.role };
  return { supabase: {
    from: () => chain,
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: listener => {
        notify = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signInWithPassword: async credentials => {
        const result = await api.login(credentials);
        if (!result.error) notify("SIGNED_IN", { user: { id: "test" } });
        return result;
      },
      signOut: async () => notify("SIGNED_OUT", null),
    },
  } };
});

async function submit() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Navbar />
          <Routes>
            <Route path="/" element={null} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin" element={<h1>Administracija</h1>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("link", { name: "Admin prijava" }));
  expect(screen.queryByText("Otvori lokalni panel")).toBeNull();
  fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "test@example.invalid" } });
  fireEvent.change(screen.getByLabelText("Lozinka"), { target: { value: "test" } });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Prijavi se" }));
  });
}

it("opens the dashboard on login and restores the shield login link on logout", async () => {
  api.login.mockResolvedValueOnce({ error: null });
  api.role.mockResolvedValue({ data: { role: "admin" } });
  await submit();
  expect(await screen.findByText("Administracija")).toBeVisible();
  expect(await screen.findByRole("link", { name: "Admin panel" })).toHaveAttribute("href", "/admin");
  fireEvent.click(screen.getByRole("button", { name: "Odjavi se" }));
  expect(await screen.findByRole("link", { name: "Admin prijava" })).toHaveAttribute("href", "/login");
});

it("keeps the login form visible after the server rejects credentials", async () => {
  api.login.mockResolvedValueOnce({ error: new Error("invalid") });
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent("Prijava nije uspjela");
  expect(screen.queryByText("Administracija")).toBeNull();
  expect(screen.getByRole("button", { name: "Prijavi se" })).toBeEnabled();
});
