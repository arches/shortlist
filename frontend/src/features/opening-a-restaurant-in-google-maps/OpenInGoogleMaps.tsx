import type { Restaurant } from "@/api/types";

import { googleMapsUrl } from "./googleMapsUrl";

// managing-experiences.wireframe.drawio: "Opens the Google Maps app on a phone
// that has it, and a new tab everywhere else."
//
// One plain link does both, which is what shortlist.stack.md asks for: the
// phone hands a tapped Google Maps address to the app, and target="_blank"
// leaves Shortlist open on the restaurant either way.
//
// The arrow is drawn and not spoken, so the link is called what
// opening-a-restaurant-in-google-maps.scenarios.md calls it.
export function OpenInGoogleMaps({ restaurant }: { restaurant: Restaurant }) {
  return (
    <a
      href={googleMapsUrl(restaurant)}
      target="_blank"
      rel="noopener"
      className="text-primary shrink-0 text-sm font-medium underline-offset-4 hover:underline"
    >
      Open in Google Maps <span aria-hidden="true">↗</span>
    </a>
  );
}
