import type { Restaurant } from "@/api/types";

// shortlist.stack.md, "Links to Google Maps": Google Maps URLs, a path of
// /maps/search/?api=1 carrying `query` (name, address) and `query_place_id`.
//
// Every address part is optional in shortlist.data.md, so the ones that are
// absent are left out. Which parts, their order and the host are assumptions —
// see ASSUMPTIONS.md, "What a Google Maps link's query holds" and "The host a
// Google Maps link names".
export function googleMapsUrl(restaurant: Restaurant): string {
  const query = [
    restaurant.name,
    restaurant.address_line_1,
    restaurant.address_line_2,
    restaurant.city,
    restaurant.state,
    restaurant.postal_code,
    restaurant.country,
  ]
    .filter(Boolean)
    .join(", ");

  const parameters = new URLSearchParams({
    api: "1",
    query,
    query_place_id: restaurant.google_place_id,
  });

  return `https://www.google.com/maps/search/?${parameters}`;
}
