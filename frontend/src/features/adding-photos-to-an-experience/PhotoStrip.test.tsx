import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { aPhoto, anExperience } from "@/features/managing-experiences/testing";
import { ExperienceRow } from "@/features/managing-experiences/ExperienceRow";

import type { Photo } from "@/api/types";

function draw(photos: Photo[]) {
  render(
    <ExperienceRow
      experience={anExperience({ rating: 4.5, photos })}
      onEdit={vi.fn()}
      onRemove={vi.fn()}
    />,
  );
}

// Derived from adding-photos-to-an-experience.scenarios.md, "Recording an
// experience with photos", and the row in managing-experiences.wireframe.drawio.
describe("an experience's photos on its row", () => {
  it("shows them in the order they were added", () => {
    draw([aPhoto(7), aPhoto(3)]);

    const shown = screen.getAllByRole("img", { name: /^Photo/ });

    expect(shown.map((photo) => photo.getAttribute("src"))).toEqual([aPhoto(7).url, aPhoto(3).url]);
    expect(shown[0]).toHaveAccessibleName("Photo 1 of 2");
  });

  it("shows nothing where there are none", () => {
    draw([]);

    expect(screen.queryByRole("img", { name: /^Photo/ })).not.toBeInTheDocument();
  });
});
