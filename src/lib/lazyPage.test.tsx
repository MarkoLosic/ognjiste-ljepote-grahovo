import { Suspense } from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PageBoundary } from "@/components/PageBoundary";
import { lazyPage } from "./lazyPage";

const reload = vi.fn();
const Hello = () => <p>Sadržaj</p>;
const show = (Page: React.ComponentType) =>
  render(<PageBoundary><Suspense fallback={<p>Učitavanje</p>}><Page /></Suspense></PageBoundary>);

beforeEach(() => {
  reload.mockClear();
  sessionStorage.clear();
  vi.stubGlobal("location", { ...window.location, reload });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("renders a preloaded page at once and other pages after loading", async () => {
  const ready = lazyPage(async () => ({ default: Hello }));
  await ready.preload();
  const view = show(ready);
  expect(screen.getByText("Sadržaj")).toBeVisible();
  view.unmount();

  show(lazyPage(async () => ({ default: Hello })));
  expect(screen.getByText("Učitavanje")).toBeVisible();
  expect(await screen.findByText("Sadržaj")).toBeVisible();
});

it("reloads once for a missing file and then explains the problem", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const missing = () => lazyPage(() => Promise.reject(new Error("404")));
  const view = show(missing());
  await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("alert")).toBeNull();
  view.unmount();

  show(missing());
  expect(await screen.findByRole("alert")).toHaveTextContent("Stranica se nije učitala");
  expect(reload).toHaveBeenCalledTimes(1);
});
