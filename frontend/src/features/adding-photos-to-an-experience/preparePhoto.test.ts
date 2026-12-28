import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UnreadablePhoto, fit, preparePhoto } from "./preparePhoto";

// jsdom neither decodes a picture nor draws one, so both are stood in for here.
// What is checked is what is asked of them: the size, the format, and which
// decoder a file is given to.
const heicTo = vi.fn();
const heicLoaded = vi.fn();

vi.mock("heic-to", () => {
  heicLoaded();
  return { heicTo };
});

function picture(width: number, height: number) {
  return { width, height, close: vi.fn() };
}

const drawing = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
const jpeg = new Blob(["jpeg"], { type: "image/jpeg" });

function heicFile() {
  return new File(["\0\0\0\x18ftypheic\0\0\0\0"], "IMG_0412.HEIC");
}

describe("the size a photo is kept at", () => {
  // The three originals named in adding-photos-to-an-experience.scenarios.md,
  // "Photos in the formats cameras produce".
  it.each([
    [4032, 3024, 2000, 1500],
    [3000, 4000, 1500, 2000],
    [1170, 2532, 924, 2000],
  ])("shrinks %i × %i to %i × %i", (width, height, toWidth, toHeight) => {
    expect(fit(width, height)).toEqual({ width: toWidth, height: toHeight });
  });

  it("leaves a smaller photo the size it is", () => {
    expect(fit(800, 600)).toEqual({ width: 800, height: 600 });
  });
});

// Derived from docs/adr/0002-photo-storage.md.
describe("preparing a photo", () => {
  const createImageBitmap = vi.fn();
  let toBlob: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.stubGlobal("createImageBitmap", createImageBitmap);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(drawing as never);
    toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementation((done: BlobCallback) => done(jpeg));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  // First, while nothing has yet had a reason to load the converter.
  it("draws a JPEG or a PNG without loading the HEIC converter", async () => {
    const original = picture(4000, 3000);
    createImageBitmap.mockResolvedValue(original);

    const kept = await preparePhoto(new File(["png"], "menu.png", { type: "image/png" }));

    expect(kept).toBe(jpeg);
    expect(drawing.drawImage).toHaveBeenCalledWith(original, 0, 0, 2000, 1500);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", expect.any(Number));
    expect(heicLoaded).not.toHaveBeenCalled();
  });

  it("converts a HEIC photo, known by its contents rather than its type", async () => {
    const original = picture(4032, 3024);
    heicTo.mockResolvedValue(original);

    const kept = await preparePhoto(heicFile());

    expect(kept).toBe(jpeg);
    expect(createImageBitmap).not.toHaveBeenCalled();
    expect(drawing.drawImage).toHaveBeenCalledWith(original, 0, 0, 2000, 1500);
  });

  it("names the file that could not be read as a photo", async () => {
    createImageBitmap.mockRejectedValue(new Error("not an image"));

    await expect(preparePhoto(new File(["%PDF"], "menu.pdf"))).rejects.toEqual(
      new UnreadablePhoto("menu.pdf"),
    );
  });

  it("says the same of a HEIC photo that is damaged", async () => {
    heicTo.mockRejectedValue(new Error("damaged"));

    await expect(preparePhoto(heicFile())).rejects.toBeInstanceOf(UnreadablePhoto);
  });
});
