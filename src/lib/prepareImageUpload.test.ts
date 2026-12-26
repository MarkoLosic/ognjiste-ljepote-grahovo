import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareImageUpload } from "./prepareImageUpload";

const context = { drawImage: vi.fn(), fillRect: vi.fn() };
const close = vi.fn();
let encode: (type: string) => Blob | null;
const canvases: HTMLCanvasElement[] = [];

function photo(bytes: number, type = "image/jpeg", name = "Dinara.zimi.jpg") {
  return new File([new Uint8Array(bytes)], name, { type });
}
function size(width: number, height: number) {
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width, height, close }));
}

beforeEach(() => {
  vi.clearAllMocks();
  canvases.length = 0;
  encode = (type) => new Blob([new Uint8Array(1000)], { type });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (this: HTMLCanvasElement, done, type) {
    canvases.push(this);
    done(encode(type));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shrinks a phone photo to 1920 px and keeps its proportions", async () => {
  size(4000, 3000);
  const result = await prepareImageUpload(photo(5_000_000));
  expect([canvases[0].width, canvases[0].height]).toEqual([1920, 1440]);
  expect(result).toMatchObject({ name: "Dinara.zimi.webp", type: "image/webp", size: 1000 });
  expect(close).toHaveBeenCalled();
});

it("falls back to JPEG when the browser cannot encode WebP", async () => {
  size(3000, 4000);
  encode = (type) => new Blob([new Uint8Array(1000)], { type: type === "image/webp" ? "image/png" : type });
  const result = await prepareImageUpload(photo(5_000_000));
  expect(result).toMatchObject({ name: "Dinara.zimi.jpg", type: "image/jpeg" });
});

it("keeps small photos, animations, unreadable files and results that are not smaller", async () => {
  size(1200, 800);
  const small = photo(100_000);
  expect(await prepareImageUpload(small)).toBe(small);
  const gif = photo(5_000_000, "image/gif", "a.gif");
  expect(await prepareImageUpload(gif)).toBe(gif);
  size(4000, 3000);
  const packed = photo(900);
  expect(await prepareImageUpload(packed)).toBe(packed);
  vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("format")));
  const broken = photo(5_000_000);
  expect(await prepareImageUpload(broken)).toBe(broken);
});
