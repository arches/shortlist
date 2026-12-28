import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

import { useRestaurants } from "@/features/managing-my-list/queries";
import { TakeOffListDialog } from "@/features/managing-my-list/TakeOffListDialog";
import { OpenInGoogleMaps } from "@/features/opening-a-restaurant-in-google-maps/OpenInGoogleMaps";
import { SessionEnded } from "@/session/session";

import { ExperienceList } from "./ExperienceList";
import { ListNote } from "./ListNote";
import { RecordExperienceDialog } from "./RecordExperienceDialog";
import { subtitleOf } from "./subtitle";

// managing-experiences.wireframe.drawio settles where experiences live: the
// restaurant's own screen. It is headed with a "‹ My list" back link, the
// restaurant's name, and "Pizza · visited · 3 experiences" under it. That is
// not what the list's card reads any more — see ./subtitle.ts.
//
// The restaurant itself comes out of the list response. shortlist.data.md has
// exactly one List per owner and the list screen already fetches all of it, so
// nothing here needs a second endpoint that returns one restaurant.
export function RestaurantScreen({ restaurantId }: { restaurantId: number }) {
  const navigate = useNavigate();
  const { data: restaurants, isPending, error } = useRestaurants();
  const [recording, setRecording] = useState(false);
  const [takingOff, setTakingOff] = useState(false);

  const restaurant = restaurants?.find((one) => one.id === restaurantId);

  // Scenario: My session ends in the middle of what I am doing. Only a refused
  // renewal reaches here, and the answer to it is to ask for a sign-in.
  useEffect(() => {
    if (error instanceof SessionEnded) void navigate({ to: "/sign-in" });
  }, [error, navigate]);

  // A restaurant that is not on the list is not reachable, and reaching the
  // experiences of one that is off the list is out of scope in
  // managing-experiences.scenarios.md. There is nothing to show, so the owner
  // goes back to the list rather than being shown an error about a restaurant
  // they cannot see.
  useEffect(() => {
    if (restaurants !== undefined && restaurant === undefined) void navigate({ to: "/" });
  }, [restaurants, restaurant, navigate]);

  return (
    <main className="mx-auto w-full max-w-2xl p-6">
      <Link to="/" className="text-muted-foreground hover:text-foreground mb-4 inline-block text-sm">
        ‹ My list
      </Link>

      {isPending && <p className="text-muted-foreground text-sm">Opening your list…</p>}

      {error && !(error instanceof SessionEnded) && (
        <p role="alert" className="text-destructive text-sm">
          {error.message}
        </p>
      )}

      {restaurant && (
        <>
          {/*
            The wireframe heads the screen with the name and its subtitle, and
            draws "Open in Google Maps ↗" at the right of the subtitle's line.
          */}
          <header className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">{restaurant.name}</h1>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="text-muted-foreground text-sm">{subtitleOf(restaurant)}</p>
              <OpenInGoogleMaps restaurant={restaurant} />
            </div>
          </header>

          {/*
            The wireframe puts the LIST NOTE block between the header and the
            experiences: why the restaurant is on the list comes before what
            the owner thought of the meals, which is the order they happened in.
          */}
          <ListNote restaurant={restaurant} />

          {/*
            The wireframe draws "+ Record an experience" under the list note, at
            the left, directly above the experiences it adds to.
          */}
          <Button className="mb-6" onClick={() => setRecording(true)}>
            Record an experience
          </Button>

          <RecordExperienceDialog
            restaurant={restaurant}
            open={recording}
            onOpenChange={setRecording}
          />

          <ExperienceList restaurantId={restaurant.id} />

          {/*
            managing-experiences.wireframe.drawio puts Remove Restaurant at the
            foot of this screen, below the experiences, and its own subtitle
            says why it is here: this is "the restaurant's own screen, which is
            also where the restaurant comes off the list". Taking a restaurant
            off the list is managing-my-list.scenarios.md's act, so the dialog
            that confirms it is that feature's and is reached from here.

            Last on the screen because it is the one thing here that ends the
            screen. The wireframe draws it as a plain box with a red label
            rather than a filled one — outline carries the fill and
            text-destructive the colour, set together so neither is left to a
            default the other did not expect.
          */}
          <footer className="mt-8 flex justify-center">
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setTakingOff(true)}
            >
              Remove Restaurant
            </Button>
          </footer>

          {/*
            "And I acknowledge a confirmation dialog". Nothing navigates away
            here: the restaurant is off the list once it succeeds, and the
            effect above already sends a restaurant that is not on the list
            back to it.
          */}
          <TakeOffListDialog
            restaurant={takingOff ? restaurant : undefined}
            onClose={() => setTakingOff(false)}
          />
        </>
      )}
    </main>
  );
}
