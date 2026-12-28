import type { Photo } from "@/api/types";

// managing-experiences.wireframe.drawio draws an experience's photos as a line
// of small squares beneath its note, and draws nothing where there are none.
//
// Shortlist keeps one size of each photo, so these are the stored photos drawn
// small. Lazy loading is what stops a long list fetching every one at once.
export function PhotoStrip({ photos }: { photos: Photo[] }) {
  if (photos.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((photo, index) => (
        <img
          key={photo.id}
          src={photo.url}
          alt={`Photo ${index + 1} of ${photos.length}`}
          loading="lazy"
          className="bg-muted size-14 rounded-md object-cover"
        />
      ))}
    </div>
  );
}
