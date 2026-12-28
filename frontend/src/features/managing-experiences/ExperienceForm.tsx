import { useState, type FormEvent } from "react";

import type { Experience, ExperienceDraft } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhotosField } from "@/features/adding-photos-to-an-experience/PhotosField";
import { useFormPhotos } from "@/features/adding-photos-to-an-experience/formPhotos";

import { RatingInput } from "./RatingInput";
import { meaningOf } from "./rating";

export interface ExperienceFormProps {
  experience?: Experience | undefined;
  submitLabel: string;
  attributeErrors?: Record<string, string[]>;
  // Why the last save did not happen, when it is about no one field.
  refusal?: string | undefined;
  pending?: boolean;
  onSubmit: (draft: ExperienceDraft) => void;
  onCancel: () => void;
}

// managing-experiences.wireframe.drawio draws four fields, each labelled
// optional: RATING, WHEN, NOTES and PHOTOS. "At least one of the four. Save
// stays disabled while all four are empty."
//
// That is the one rule that makes the others safe to leave optional, and it is
// enforced on both sides: here so the owner is not invited to submit nothing,
// and by the API because clearing the last thing an experience says is
// reachable in two steps.
export function saysSomething(draft: ExperienceDraft, photoCount: number): boolean {
  return (
    photoCount > 0 ||
    draft.rating !== null ||
    (draft.notes !== null && draft.notes !== undefined) ||
    (draft.occurred_on !== null && draft.occurred_on !== undefined)
  );
}

export function ExperienceForm({
  experience,
  submitLabel,
  attributeErrors = {},
  refusal,
  pending = false,
  onSubmit,
  onCancel,
}: ExperienceFormProps) {
  const [rating, setRating] = useState<number | null>(experience?.rating ?? null);
  const [occurredOn, setOccurredOn] = useState(experience?.occurred_on ?? "");
  const [notes, setNotes] = useState(experience?.notes ?? "");
  const photos = useFormPhotos(experience?.photos ?? []);

  // An emptied field is sent as null, which is how the API hears "clear this" —
  // the same way the restaurant form says it. Clearing is a distinct act from
  // leaving a field alone, and both have to be sayable.
  const draft: ExperienceDraft = {
    rating,
    occurred_on: occurredOn.length > 0 ? occurredOn : null,
    notes: notes.trim().length > 0 ? notes.trim() : null,
    ...(photos.added.length > 0 && { photos: photos.added }),
    ...(photos.removedIds.length > 0 && { removed_photo_ids: photos.removedIds }),
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(draft);
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      <div className="flex flex-col gap-2">
        <Label className="text-muted-foreground text-xs tracking-wider uppercase">
          Rating <span className="normal-case">optional</span>
        </Label>

        <RatingInput value={rating} onChange={setRating} />

        {/*
          The wireframe draws the rating's meaning under the stars, and clearing
          the rating leaves a line that "tells me how to give a half-star". One
          line that is always there, so choosing a rating moves nothing below it.

          The hint's wording, its showing before a first choice, and the change
          being announced are assumptions — see ASSUMPTIONS.md.
        */}
        <p aria-live="polite" className="text-muted-foreground text-xs">
          {rating === null ? "Click the left half of a star for a half star." : meaningOf(rating)}
        </p>

        {attributeErrors.rating?.map((message) => (
          <p key={message} role="alert" className="text-destructive text-sm">
            {message}
          </p>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label
          htmlFor="occurred_on"
          className="text-muted-foreground text-xs tracking-wider uppercase"
        >
          When <span className="normal-case">optional</span>
        </Label>

        {/*
          The wireframe draws a picker. shortlist.stack.md names shadcn/ui as
          the only source of components and no calendar is installed, so this is
          the browser's own date input — which gives a picker, adds no
          dependency, and cannot express a day that is not a day.
        */}
        <Input
          id="occurred_on"
          name="occurred_on"
          type="date"
          value={occurredOn}
          onChange={(event) => setOccurredOn(event.target.value)}
        />

        <p className="text-muted-foreground text-xs">Leave empty if you can’t remember.</p>

        {attributeErrors.occurred_on?.map((message) => (
          <p key={message} role="alert" className="text-destructive text-sm">
            {message}
          </p>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="notes" className="text-muted-foreground text-xs tracking-wider uppercase">
          Notes <span className="normal-case">optional</span>
        </Label>

        <Textarea
          id="notes"
          name="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        {attributeErrors.notes?.map((message) => (
          <p key={message} role="alert" className="text-destructive text-sm">
            {message}
          </p>
        ))}
      </div>

      <PhotosField field={photos} errors={attributeErrors.photos} disabled={pending} />

      <p className="text-muted-foreground text-xs">At least one of the four.</p>

      {attributeErrors.base?.map((message) => (
        <p key={message} role="alert" className="text-destructive text-sm">
          {message}
        </p>
      ))}

      {refusal !== undefined && (
        <p role="alert" className="text-destructive text-sm">
          {refusal}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>

        {/*
          Save stays disabled while all four are empty, and while photos are
          still being prepared, or it would leave behind the ones on their way.
        */}
        <Button
          type="submit"
          disabled={pending || photos.preparing || !saysSomething(draft, photos.photos.length)}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
