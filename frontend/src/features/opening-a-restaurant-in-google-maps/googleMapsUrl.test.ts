import { describe, expect, it } from "vitest";

import { aRestaurant } from "@/features/managing-my-list/testing";

import { googleMapsUrl } from "./googleMapsUrl";

// Derived from the "Links to Google Maps" row in shortlist.stack.md.
describe("a restaurant's Google Maps URL", () => {
  const nowhere = {
    address_line_1: null,
    address_line_2: null,
    city: null,
    state: null,
    postal_code: null,
    country: null,
  };

  it("is a Google Maps search carrying the name, the address and the place id", () => {
    const url = new URL(
      googleMapsUrl(
        aRestaurant({
          google_place_id: "ChIJ-joes",
          name: "Joe's Pizza",
          address_line_1: "943 Ash Ave",
          address_line_2: "Suite 2",
          city: "Los Angeles",
          state: "CA",
          postal_code: "90026",
          country: "US",
        }),
      ),
    );

    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/search/");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: "1",
      query: "Joe's Pizza, 943 Ash Ave, Suite 2, Los Angeles, CA, 90026, US",
      query_place_id: "ChIJ-joes",
    });
  });

  // shortlist.data.md: every part of the address is optional, the name is not.
  it("asks for the name alone when there is no address", () => {
    const url = new URL(googleMapsUrl(aRestaurant({ ...nowhere, name: "Joe's Pizza" })));

    expect(url.searchParams.get("query")).toBe("Joe's Pizza");
  });

  it("keeps a name whole when it holds characters a URL gives meaning to", () => {
    const url = new URL(googleMapsUrl(aRestaurant({ ...nowhere, name: "Salt & Straw #2" })));

    expect(url.searchParams.get("query")).toBe("Salt & Straw #2");
  });
});
