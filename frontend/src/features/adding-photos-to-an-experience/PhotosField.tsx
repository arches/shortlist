import { X } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

import type { FormPhotos } from "./formPhotos";

// managing-experiences.wireframe.drawio draws PHOTOS as the form's last field:
// each photo with a ✕ in its corner, and "+ Add photos" after them.
export function PhotosField({
  field,
  errors = [],
  disabled = false,
}: {
  field: FormPhotos;
  errors?: string[] | undefined;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { photos, preparing, problems, add, remove } = field;

  return (
    <div className="flex flex-col gap-2">
      <Label
        htmlFor="photos"
        className="text-muted-foreground text-xs tracking-wider uppercase"
      >
        Photos <span className="normal-case">optional</span>
      </Label>

      <div className="flex flex-wrap gap-2">
        {photos.map((photo, index) => (
          <div key={photo.key} className="relative">
            <img
              src={photo.url}
              alt={`Photo ${index + 1} of ${photos.length}`}
              className="bg-muted size-14 rounded-md object-cover"
            />

            <Button
              type="button"
              variant="secondary"
              size="icon-xs"
              className="absolute -top-1.5 -right-1.5 rounded-full border"
              aria-label={`Remove photo ${index + 1}`}
              disabled={disabled}
              onClick={() => remove(photo)}
            >
              <X />
            </Button>
          </div>
        ))}

        {/*
          The browser's own file input, which is what offers a phone's camera
          and photo library. HEIC is named as well as image/*, because not every
          browser counts it as an image.
        */}
        <input
          ref={input}
          id="photos"
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          className="sr-only"
          tabIndex={-1}
          disabled={disabled || preparing}
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            // Emptied, so picking the same file again is still a change.
            event.target.value = "";
            void add(files);
          }}
        />

        <Button
          type="button"
          variant="outline"
          className="h-14"
          disabled={disabled || preparing}
          onClick={() => input.current?.click()}
        >
          + Add photos
        </Button>
      </div>

      {/* The words are an assumption — see ASSUMPTIONS.md. */}
      <p aria-live="polite" className="text-muted-foreground text-xs empty:hidden">
        {preparing ? "Preparing photos…" : ""}
      </p>

      {[...problems, ...errors].map((message) => (
        <p key={message} role="alert" className="text-destructive text-sm">
          {message}
        </p>
      ))}
    </div>
  );
}
