// docs/adr/0002-photo-storage.md: every photo is converted in the browser to a
// JPEG of at most 2000 pixels on its longest side, and only the result is
// uploaded. Drawing it afresh is also what drops the location and camera
// details the original carried.
export const LONGEST_SIDE = 2000;

// See ASSUMPTIONS.md, "How hard a photo is compressed".
const JPEG_QUALITY = 0.85;

export class UnreadablePhoto extends Error {
  constructor(readonly fileName: string) {
    super(`“${fileName}” could not be read as a photo.`);
    this.name = "UnreadablePhoto";
  }
}

// Shrinks and never enlarges: a small photo keeps the size it has.
export function fit(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

// The brands a HEIC or HEIF photo opens with. Read from the file rather than
// from its name or type, which are missing or wrong often enough to matter.
const HEIC_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"];

async function isHeic(file: Blob): Promise<boolean> {
  const start = new TextDecoder("latin1").decode(await file.slice(4, 12).arrayBuffer());

  return start.startsWith("ftyp") && HEIC_BRANDS.includes(start.slice(4));
}

// The picture the right way up: both routes apply the rotation the camera
// recorded rather than handing it on.
async function decode(file: Blob): Promise<ImageBitmap> {
  if (await isHeic(file)) {
    // shortlist.stack.md: loaded only when a HEIC photo is picked. It is by far
    // the largest thing the frontend can fetch, and most owners never need it.
    const { heicTo } = await import("heic-to");
    return heicTo({ blob: file, type: "bitmap" });
  }

  return createImageBitmap(file);
}

async function asJpeg(picture: ImageBitmap): Promise<Blob> {
  const { width, height } = fit(picture.width, picture.height);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const drawing = canvas.getContext("2d");
  if (drawing === null) throw new Error("This browser cannot draw a photo.");

  // A JPEG has no transparency, and what was see-through would come out black.
  drawing.fillStyle = "white";
  drawing.fillRect(0, 0, width, height);
  drawing.imageSmoothingQuality = "high";
  drawing.drawImage(picture, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (jpeg) => (jpeg ? resolve(jpeg) : reject(new Error("The photo could not be drawn."))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
}

// One file an owner picked, as the photo Shortlist keeps. Anything that stops
// it becoming one is the same news to them: that file could not be read.
export async function preparePhoto(file: File): Promise<Blob> {
  try {
    const picture = await decode(file);

    try {
      return await asJpeg(picture);
    } finally {
      picture.close();
    }
  } catch {
    throw new UnreadablePhoto(file.name);
  }
}
