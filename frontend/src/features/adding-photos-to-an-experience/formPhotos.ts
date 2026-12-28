import { useCallback, useEffect, useRef, useState } from "react";

import type { Photo } from "@/api/types";

import { UnreadablePhoto, preparePhoto } from "./preparePhoto";

// shortlist.data.md, Invariants: an Experience has at most 10 Photos.
export const MOST_PHOTOS = 10;

// A photo in the form: one the experience already has, or one added since it was
// opened and not yet uploaded. adding-photos-to-an-experience.scenarios.md:
// "nothing changes until I save".
export type FormPhoto =
  | { key: string; url: string; id: number }
  | { key: string; url: string; file: Blob };

export interface FormPhotos {
  photos: FormPhoto[];
  // Files are being converted, which a HEIC photo makes a noticeable moment.
  preparing: boolean;
  // What went wrong with the last files picked, in the order it happened.
  problems: string[];
  add: (files: File[]) => Promise<void>;
  remove: (photo: FormPhoto) => void;
  // What saving has to send: the new photos, and the ids of those taken away.
  added: Blob[];
  removedIds: number[];
}

let picked = 0;

export function useFormPhotos(existing: Photo[]): FormPhotos {
  // Taken once, as the form's other fields are. The list behind the form is read
  // again from time to time, and that must not undo what the owner is doing.
  const [original] = useState(existing);
  const [photos, setPhotos] = useState<FormPhoto[]>(() =>
    original.map(({ id, url }) => ({ key: `kept-${id}`, id, url })),
  );
  const [preparing, setPreparing] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);

  // An added photo is shown from the browser's memory, which holds on to it
  // until it is told to let go.
  const held = useRef(new Set<string>());
  const closed = useRef(false);

  useEffect(() => {
    const urls = held.current;
    closed.current = false;

    return () => {
      closed.current = true;
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);

  const add = useCallback(
    async (files: File[]) => {
      setPreparing(true);
      setProblems([]);

      // One at a time. A phone photo is large once it is decoded, and ten at
      // once is more memory than a phone gives a page.
      let room = MOST_PHOTOS - photos.length;
      const found: string[] = [];

      for (const file of files) {
        // The limit is mentioned only when somebody reaches past it.
        if (room === 0) {
          found.push(`An experience holds up to ${MOST_PHOTOS} photos.`);
          break;
        }

        try {
          const jpeg = await preparePhoto(file);
          if (closed.current) return;

          const url = URL.createObjectURL(jpeg);
          held.current.add(url);
          room -= 1;
          picked += 1;

          const photo = { key: `added-${picked}`, url, file: jpeg };
          setPhotos((current) => [...current, photo]);
        } catch (thrown) {
          if (!(thrown instanceof UnreadablePhoto)) throw thrown;
          found.push(thrown.message);
        }
      }

      setProblems(found);
      setPreparing(false);
    },
    [photos.length],
  );

  const remove = useCallback((photo: FormPhoto) => {
    if (held.current.delete(photo.url)) URL.revokeObjectURL(photo.url);

    setPhotos((current) => current.filter((one) => one.key !== photo.key));
    setProblems([]);
  }, []);

  const keptIds = photos.flatMap((photo) => ("id" in photo ? [photo.id] : []));

  return {
    photos,
    preparing,
    problems,
    add,
    remove,
    added: photos.flatMap((photo) => ("file" in photo ? [photo.file] : [])),
    removedIds: original.map(({ id }) => id).filter((id) => !keptIds.includes(id)),
  };
}
