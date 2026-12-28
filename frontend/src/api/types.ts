// The shape the API sends back, from shortlist.data.md's Restaurant attribute
// table plus its three derived values. A Restaurant is shared by every List
// that holds it, so it carries no owner — the derived three are the owner's,
// scoped by the API to whoever asked.
export interface Restaurant {
  id: number;

  // Its identity. The surrogate id above is still what a URL carries — see
  // ASSUMPTIONS.md, "A Restaurant's surrogate id".
  google_place_id: string;
  name: string;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  cuisine: string | null;

  // Where Google puts it. Absent for a Place Google had no point for, and for
  // every row that predates the map — see ASSUMPTIONS.md, "Coordinates for
  // restaurants already on a list". Numbers rather than the strings a decimal
  // column would otherwise serialize to.
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;

  // Mine rather than the Restaurant's: why I put this Place on my list, in my
  // own words. It lives on my List item, so another owner holding the same
  // Place has an unrelated note and neither of us reads the other's. Absent
  // when I wrote none, and absent in the same way when it was emptied —
  // clearing a note is emptying it.
  //
  // Not the notes on an Experience, which are what I thought after eating.
  note: string | null;

  // Derived, not stored, and mine rather than the Restaurant's. Visited is my
  // experience count here being above zero; another owner's never show.
  visited: boolean;
  experience_count: number;
  last_experienced_on: string | null;
}

// The shape the API sends back, from shortlist.data.md's Experience attribute
// table. rating is a number rather than a string: the column is a decimal, and
// an as_json override on the model sends it as the number the data model calls
// it. occurred_on is a plain date with no time and no zone in it; recorded_at
// is a real instant.
// shortlist.data.md: one picture belonging to one Experience. The url is a link
// the API signs afresh each time it answers, good for one hour.
export interface Photo {
  id: number;
  url: string;
}

export interface Experience {
  id: number;
  restaurant_id: number;
  user_id: number;
  rating: number | null;
  notes: string | null;
  occurred_on: string | null;
  recorded_at: string;
  updated_at: string;
  // In the order they were added, which is the order they are shown in.
  photos: Photo[];
}

// What an owner sets. All four are optional individually, because the reasons to
// write an experience down are different — a score, something worth remembering,
// when it happened, and what it looked like. All four absent is not an
// experience, which is the one rule that makes the others safe to leave
// optional, and the API is what enforces it.
export type ExperienceDraft = Partial<
  Pick<Experience, "rating" | "notes" | "occurred_on">
> & {
  // New photos, already converted, and the ids of any being taken away.
  photos?: Blob[];
  removed_photo_ids?: number[];
};

// signing-in.scenarios.md: signing in returns two things, and renewal returns a
// fresh pair of both.
export interface IssuedSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

// What GET /api/configuration serves, per shortlist.principles.md: the bundle
// carries no configuration, so what the frontend cannot infer the API hands it,
// unauthenticated. Both values are the Maps JS API's and neither is the Places
// key, which never leaves the server.
export interface Configuration {
  google_maps_api_key: string;
  google_maps_map_id: string;
}

// One autocomplete result, as GET /api/places/suggestions sends it. The owner
// picks one and Shortlist adds the Place behind it.
export interface PlaceSuggestion {
  google_place_id: string;
  description: string;
}

// Re-exported so callers that only ever go through the session wrapper do not
// have to reach into the client module.
export type { RequestOptions } from "./client";
