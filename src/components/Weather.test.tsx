import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Weather } from "./Weather";

const report = {
  current: { time: "2026-12-22T12:00", temperature_2m: 4, weather_code: 0, is_day: 1, wind_speed_10m: 11 },
  daily: {
    time: [22, 23, 24, 25, 26].map(day => "2026-12-" + day),
    temperature_2m_min: [-1, -2, 0, 2, 1],
    temperature_2m_max: [5, 6, 2, 4, 3],
    weather_code: [0, 71, 61, 3, null],
    precipitation_probability_max: [0, 92, 51, 13, null],
  },
};

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  render(<QueryClientProvider client={client}><Weather /></QueryClientProvider>);
}

afterEach(() => { vi.unstubAllGlobals(); });

it("shows five local days and changes coordinates when selecting a mountain", async () => {
  const request = vi.fn().mockImplementation(async () => Response.json(report));
  vi.stubGlobal("fetch", request);
  show();
  expect(await screen.findByText("4°C")).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(5);
  expect(screen.getByRole("img", { name: "Snijeg" })).toBeVisible();
  expect(screen.getByText("92%")).toBeVisible();
  expect(screen.getByText("Sri")).toBeVisible();
  const city = new URL(request.mock.calls[0][0]).searchParams;
  expect(city.get("timezone")).toBe("Europe/Sarajevo");
  expect(city.get("forecast_days")).toBe("5");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Šator" } });
  expect(await screen.findByText(/područje planine/)).toBeVisible();
  expect(new URL(request.mock.calls[1][0]).searchParams.get("latitude")).not.toBe(city.get("latitude"));
  expect(await screen.findByText("4°C")).toBeVisible();
});

it("allows retry after invalid data without displaying a partial forecast", async () => {
  const request = vi.fn().mockImplementation(async () => Response.json({ daily: {} }));
  vi.stubGlobal("fetch", request);
  show();
  expect(await screen.findByRole("alert")).toHaveTextContent("nije dostupna");
  request.mockImplementation(async () => Response.json(report));
  fireEvent.click(screen.getByText("Pokušaj ponovo"));
  expect(await screen.findByText("4°C")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});
