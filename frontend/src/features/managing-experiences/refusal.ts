import { ApiError } from "@/api/client";
import { SessionEnded } from "@/session/session";

// adding-photos-to-an-experience.scenarios.md, "Losing my connection while
// saving": I am told it was not saved. The words are an assumption — see
// ASSUMPTIONS.md.
export const NOT_SAVED = "This was not saved. Check your connection and try again.";

// Why a save did not happen, for the reasons no field of the form can show.
//
// A refusal about an attribute is shown beside it. One about the experience or
// the session as a whole is the API's to word. Everything else, a lost
// connection and a server that could not cope alike, comes to the same thing for
// the owner: it was not saved, and saving it again is what to do.
export function refusalOf(error: Error | null): string | undefined {
  if (error === null) return undefined;
  if (error instanceof SessionEnded) return error.message;

  if (error instanceof ApiError && error.status < 500) {
    return Object.keys(error.attributeErrors).length > 0 ? undefined : error.message;
  }

  return NOT_SAVED;
}
