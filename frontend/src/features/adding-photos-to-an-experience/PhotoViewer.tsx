import { ChevronLeft, ChevronRight } from "lucide-react";

import type { Photo } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface PhotoViewerProps {
  photos: Photo[];
  // Which photo is open, counted from 0, or undefined when none is.
  open: number | undefined;
  onOpen: (index: number | undefined) => void;
}

// managing-experiences.wireframe.drawio, "Looking at a photo": as large as the
// screen allows, ‹ and › between the photos of the same experience, how many
// there are beneath, and ✕ back to the restaurant. ✕ is the dialog's own.
export function PhotoViewer({ photos, open, onOpen }: PhotoViewerProps) {
  const photo = open === undefined ? undefined : photos[open];

  return (
    <Dialog open={photo !== undefined} onOpenChange={(next) => !next && onOpen(undefined)}>
      <DialogContent className="w-fit max-w-[calc(100%-1rem)] sm:max-w-[calc(100%-4rem)]">
        <DialogTitle className="sr-only">Looking at a photo</DialogTitle>

        {photo !== undefined && open !== undefined && (
          <>
            <img
              src={photo.url}
              alt={`Photo ${open + 1} of ${photos.length}`}
              className="mt-8 max-h-[calc(100dvh-9rem)] max-w-full justify-self-center rounded-md object-contain"
            />

            <div className="flex items-center justify-center gap-4">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous photo"
                disabled={open === 0}
                onClick={() => onOpen(open - 1)}
              >
                <ChevronLeft />
              </Button>

              <p aria-live="polite" className="text-muted-foreground text-sm">
                {open + 1} of {photos.length}
              </p>

              <Button
                variant="outline"
                size="icon"
                aria-label="Next photo"
                disabled={open === photos.length - 1}
                onClick={() => onOpen(open + 1)}
              >
                <ChevronRight />
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
