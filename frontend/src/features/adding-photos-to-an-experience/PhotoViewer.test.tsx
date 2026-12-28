import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { aPhoto } from "@/features/managing-experiences/testing";

import { PhotoStrip } from "./PhotoStrip";

function largePhoto() {
  return within(screen.getByRole("dialog")).getByRole("img").getAttribute("src");
}

// Derived from adding-photos-to-an-experience.scenarios.md, "Looking at a photo
// properly", and the panel of that name in managing-experiences.wireframe.drawio.
describe("looking at a photo properly", () => {
  const mafaldini = aPhoto(1);
  const tiramisu = aPhoto(2);

  beforeEach(async () => {
    render(<PhotoStrip photos={[mafaldini, tiramisu]} />);
    await userEvent.click(screen.getByRole("button", { name: "Photo 1 of 2" }));
  });

  it("opens the one I chose, and says how many there are", () => {
    expect(largePhoto()).toBe(mafaldini.url);
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
  });

  it("moves on to the next, and back", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Next photo" }));
    expect(largePhoto()).toBe(tiramisu.url);
    expect(screen.getByText("2 of 2")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Previous photo" }));
    expect(largePhoto()).toBe(mafaldini.url);
  });

  it("stops at either end", async () => {
    expect(screen.getByRole("button", { name: "Previous photo" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Next photo" }));

    expect(screen.getByRole("button", { name: "Next photo" })).toBeDisabled();
  });

  it("goes back to the restaurant when I close it", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
