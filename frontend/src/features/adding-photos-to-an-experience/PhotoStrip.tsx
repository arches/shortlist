import { useState } from "react";

import type { Photo } from "@/api/types";

import { PhotoViewer } from "./PhotoViewer";

// managing-experiences.wireframe.drawio draws an experience's photos as a line
// of small squares beneath its note, and draws nothing where there are none.
// Choosing one opens it large.
//
// Shortlist keeps one size of each photo, so these are the stored photos drawn
// small. Lazy loading is what stops a long list fetching every one at once.
export function PhotoStrip({ photos }: { photos: Photo[] }) {
  const [open, setOpen] = useState<number | undefined>();

  if (photos.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((photo, index) => (
        <button
          key={photo.id}
          type="button"
          className="focus-visible:ring-ring cursor-pointer rounded-md outline-none focus-visible:ring-2"
          onClick={() => setOpen(index)}
        >
          <img
            src={photo.url}
            alt={`Photo ${index + 1} of ${photos.length}`}
            loading="lazy"
            className="bg-muted size-14 rounded-md object-cover"
          />
        </button>
      ))}

      <PhotoViewer photos={photos} open={open} onOpen={setOpen} />
    </div>
  );
}
