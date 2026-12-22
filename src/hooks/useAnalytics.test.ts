import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAnalytics } from "./useAnalytics";

const { range } = vi.hoisted(() => ({ range: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => {
  const query = {
    select: () => query,
    gte: () => query,
    lte: () => query,
    order: () => query,
    range,
  };
  return { supabase: { from: () => query } };
});

afterEach(() => { vi.useRealTimers(); });

it("includes today in local time and counts each session once across batches", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 22, 16));
  const row = { path: "/planine", session_id: "one", viewed_at: new Date(2026, 11, 22, 12).toISOString() };
  range.mockResolvedValueOnce({ data: [row], count: 3 })
    .mockResolvedValueOnce({ data: [row, { ...row, session_id: "two" }] });

  const { result } = renderHook(useAnalytics);
  await waitFor(() => expect(result.current.loading).toBe(false));

  expect(range).toHaveBeenNthCalledWith(2, 1, 1000);
  expect(result.current.data).toMatchObject({ pageviews: 3, visitors: 2, topPages: [{ path: "/planine", views: 3 }] });
  expect(result.current.data.days).toHaveLength(30);
  expect(result.current.data.days[29]).toEqual({ date: "2026-12-22", pageviews: 3, visitors: 2 });
});
