import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";

import type { Experience, ExperienceDraft } from "@/api/types";
import { restaurantsKey } from "@/features/managing-my-list/queries";
import { authenticated } from "@/session/session";

// Experiences nest under the restaurant they happened at, as the API has them:
// an Experience has no name and cannot be picked out by one, so the only handle
// on the set is the Restaurant.
export function experiencesKey(restaurantId: number) {
  return ["restaurants", restaurantId, "experiences"] as const;
}

// The order comes from the API — most recent first by the day it happened,
// undated last — so nothing here sorts anything. One order, settled in one
// place.
//
// shortlist.deployment.md: the links to photos are good for one hour. A screen
// left open would outlive them, so the list is read again before they run out.
// See ASSUMPTIONS.md, "A screen left open past the hour a photo link lasts".
export const PHOTO_LINKS_RENEWED_EVERY = 50 * 60 * 1000;

export function useExperiences(restaurantId: number): UseQueryResult<Experience[]> {
  return useQuery({
    queryKey: experiencesKey(restaurantId),
    queryFn: () => authenticated<Experience[]>(`/restaurants/${restaurantId}/experiences`),
    refetchInterval: PHOTO_LINKS_RENEWED_EVERY,
  });
}

// Recording an experience is what makes a restaurant read as visited, and
// visited is derived from the experience count rather than stored — so the list
// is stale the moment one is recorded, and both have to be invalidated.
function useExperienceMutation<Variables>(
  restaurantId: number,
  mutationFn: (variables: Variables) => Promise<unknown>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: experiencesKey(restaurantId) }),
        queryClient.invalidateQueries({ queryKey: restaurantsKey }),
      ]);
    },
  });
}

// JSON, as every other request is, unless there are photos to upload. Those need
// a form, which holds text and files and nothing else: a cleared field goes as
// an empty one, and the API reads the two alike.
function bodyOf(draft: ExperienceDraft): unknown {
  const { photos = [], ...rest } = draft;
  if (photos.length === 0) return { experience: rest };

  const form = new FormData();
  form.set("experience[rating]", String(rest.rating ?? ""));
  form.set("experience[notes]", rest.notes ?? "");
  form.set("experience[occurred_on]", rest.occurred_on ?? "");
  for (const id of rest.removed_photo_ids ?? []) {
    form.append("experience[removed_photo_ids][]", String(id));
  }
  for (const photo of photos) form.append("experience[photos][]", photo, "photo.jpg");

  return form;
}

export function useRecordExperience(restaurantId: number) {
  return useExperienceMutation(restaurantId, (draft: ExperienceDraft) =>
    authenticated<Experience>(`/restaurants/${restaurantId}/experiences`, {
      method: "POST",
      body: bodyOf(draft),
    }),
  );
}

export function useChangeExperience(restaurantId: number) {
  return useExperienceMutation(
    restaurantId,
    ({ id, draft }: { id: number; draft: ExperienceDraft }) =>
      authenticated<Experience>(`/restaurants/${restaurantId}/experiences/${id}`, {
        method: "PATCH",
        body: bodyOf(draft),
      }),
  );
}

// Destroyed, not retained. Taking a restaurant off the list keeps its
// experiences; this destroys one outright, which is why the owner confirms it
// first and why there is nothing to restore afterwards.
export function useRemoveExperience(restaurantId: number) {
  return useExperienceMutation(restaurantId, (id: number) =>
    authenticated<null>(`/restaurants/${restaurantId}/experiences/${id}`, { method: "DELETE" }),
  );
}
