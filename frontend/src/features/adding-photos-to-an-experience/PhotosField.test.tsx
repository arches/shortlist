import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aPhoto, anExperience, joesPizza, screenShows } from "@/features/managing-experiences/testing";
import { forgetSession, rememberSession } from "@/session/store";
import { invalid, lastRequestWith, requestsWith, respond, stubFetch } from "@/test/http";
import { renderApp } from "@/test/router";

import type { Experience } from "@/api/types";
import type { Mock } from "vitest";

// Converting a photo needs a real browser and has its own tests. Here a file is
// a photo unless it is a PDF.
vi.mock("./preparePhoto", async (original) => {
  const real = await original<typeof import("./preparePhoto")>();

  return {
    ...real,
    preparePhoto: (file: File) =>
      file.name.endsWith(".pdf")
        ? Promise.reject(new real.UnreadablePhoto(file.name))
        : Promise.resolve(new Blob([file.name], { type: "image/jpeg" })),
  };
});

function inTheDialog() {
  return within(screen.getByRole("dialog"));
}

function photosShown() {
  return inTheDialog().queryAllByRole("img", { name: /^Photo/ });
}

function files(...names: string[]) {
  return names.map((name) => new File([name], name));
}

function manyFiles(count: number) {
  return files(...Array.from({ length: count }, (_, index) => `${index + 1}.jpg`));
}

// The browser's own picker lets somebody choose any file whatever the form says
// it accepts, so the choice is not narrowed here either.
async function add(picked: File[]) {
  await userEvent.upload(inTheDialog().getByLabelText(/Photos/), picked, { applyAccept: false });
}

function sentPhotos(fetchMock: Mock, method: string) {
  const form = lastRequestWith(fetchMock, method).body as FormData;

  return form.getAll("experience[photos][]").length;
}

// Derived from adding-photos-to-an-experience.scenarios.md and the PHOTOS field
// in managing-experiences.wireframe.drawio.
describe("photos in the experience form", () => {
  let fetchMock: Mock;

  beforeEach(() => {
    fetchMock = stubFetch();
    window.localStorage.clear();
    forgetSession();
    rememberSession({ access_token: "access-one", refresh_token: "refresh-one", expires_in: 900 });

    let urls = 0;
    URL.createObjectURL = vi.fn(() => `blob:photo-${(urls += 1)}`);
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function open(button: string, experiences: Experience[] = []) {
    screenShows(fetchMock, { restaurants: [joesPizza()], experiences });
    renderApp("/restaurants/4");

    await userEvent.click(await screen.findByRole("button", { name: button }));
    await screen.findByRole("dialog");
  }

  async function save() {
    fetchMock.mockResolvedValueOnce(respond(200, anExperience({ id: 99 })));
    await userEvent.click(inTheDialog().getByRole("button", { name: "Save" }));
  }

  describe("recording an experience", () => {
    beforeEach(() => open("Record an experience"));

    // Scenario: Recording an experience with photos
    it("sends the photos with the rest of it, in the order they were added", async () => {
      await userEvent.click(inTheDialog().getByRole("radio", { name: "4.5 stars" }));
      await add(files("mafaldini.jpg", "tiramisu.jpg"));
      await waitFor(() => expect(photosShown()).toHaveLength(2));
      await save();

      await waitFor(() => expect(requestsWith(fetchMock, "POST")).toHaveLength(1));
      const { body, headers } = lastRequestWith(fetchMock, "POST");
      const form = body as FormData;
      const sent = form.getAll("experience[photos][]") as File[];

      expect(form.get("experience[rating]")).toBe("4.5");
      expect(sent.map((photo) => photo.size)).toEqual(["mafaldini.jpg".length, "tiramisu.jpg".length]);
      // The browser writes this one itself, boundary and all.
      expect(headers.has("Content-Type")).toBe(false);
    });

    // Scenario: Recording photos and nothing else
    it("can be saved with a photo and nothing else", async () => {
      expect(inTheDialog().getByRole("button", { name: "Save" })).toBeDisabled();

      await add(files("menu.jpg"));
      await waitFor(() => expect(inTheDialog().getByRole("button", { name: "Save" })).toBeEnabled());
      await save();

      await waitFor(() => expect(requestsWith(fetchMock, "POST")).toHaveLength(1));
      const form = lastRequestWith(fetchMock, "POST").body as FormData;
      expect(form.get("experience[rating]")).toBe("");
      expect(form.get("experience[notes]")).toBe("");
    });

    // Scenario: Adding more photos than an experience holds
    it("adds what there is room for, and only then mentions the limit", async () => {
      await add(manyFiles(8));
      await waitFor(() => expect(photosShown()).toHaveLength(8));
      expect(inTheDialog().queryByText(/up to 10/)).not.toBeInTheDocument();

      await add(manyFiles(3));

      expect(
        await inTheDialog().findByText("An experience holds up to 10 photos."),
      ).toBeInTheDocument();
      expect(photosShown()).toHaveLength(10);
    });

    it("says nothing of the limit when exactly ten are added", async () => {
      await add(manyFiles(10));

      await waitFor(() => expect(photosShown()).toHaveLength(10));
      expect(inTheDialog().queryByText(/up to 10/)).not.toBeInTheDocument();
    });

    // Scenario: Adding a file that cannot be read as a photo
    it("names a file that could not be read, and keeps the photos already there", async () => {
      await add(files("mafaldini.jpg"));
      await waitFor(() => expect(photosShown()).toHaveLength(1));

      await add(files("menu.pdf"));

      expect(
        await inTheDialog().findByText("“menu.pdf” could not be read as a photo."),
      ).toBeInTheDocument();
      expect(photosShown()).toHaveLength(1);
      expect(inTheDialog().getByRole("button", { name: "Save" })).toBeEnabled();
    });

    // Scenario: Losing my connection while saving
    it.each([
      ["the connection drops", () => Promise.reject(new TypeError("Failed to fetch"))],
      ["the photos cannot be stored", () => Promise.resolve(respond(503, { error: "Try again." }))],
      [
        "something in between answers with a page",
        () => Promise.resolve({ ok: false, status: 502, text: () => Promise.resolve("<html>") }),
      ],
    ])("says it was not saved and keeps everything when %s", async (_, answer) => {
      await userEvent.click(inTheDialog().getByRole("radio", { name: "4.5 stars" }));
      await add(files("mafaldini.jpg", "tiramisu.jpg"));
      await waitFor(() => expect(photosShown()).toHaveLength(2));

      fetchMock.mockImplementationOnce(answer);
      await userEvent.click(inTheDialog().getByRole("button", { name: "Save" }));

      expect(
        await inTheDialog().findByText("This was not saved. Check your connection and try again."),
      ).toBeInTheDocument();
      expect(photosShown()).toHaveLength(2);
      expect(inTheDialog().getByRole("radio", { name: "4.5 stars" })).toBeChecked();

      // "Still there to save again", and saving again sends all of it.
      await save();
      await waitFor(() => expect(requestsWith(fetchMock, "POST")).toHaveLength(2));
      expect(sentPhotos(fetchMock, "POST")).toBe(2);
    });

    it("shows what the API says is wrong with the photos", async () => {
      await add(files("mafaldini.jpg"));
      await waitFor(() => expect(photosShown()).toHaveLength(1));
      fetchMock.mockResolvedValueOnce(invalid({ photos: ["Photos must be JPEG files"] }));
      await userEvent.click(inTheDialog().getByRole("button", { name: "Save" }));

      expect(await inTheDialog().findByText("Photos must be JPEG files")).toBeInTheDocument();
    });
  });

  // Scenario: Changing which photos an experience has
  describe("changing an experience", () => {
    const mafaldini = aPhoto(1);
    const tiramisu = aPhoto(2);

    beforeEach(() =>
      open("Edit", [anExperience({ id: 11, rating: 4.5, photos: [mafaldini, tiramisu] })]),
    );

    it("takes one away and adds another, and sends neither until I save", async () => {
      await userEvent.click(inTheDialog().getByRole("button", { name: "Remove photo 2" }));
      await add(files("negroni.jpg"));

      await waitFor(() =>
        expect(photosShown().map((photo) => photo.getAttribute("src"))).toEqual([
          mafaldini.url,
          "blob:photo-1",
        ]),
      );
      expect(requestsWith(fetchMock, "PATCH")).toHaveLength(0);

      await save();

      await waitFor(() => expect(requestsWith(fetchMock, "PATCH")).toHaveLength(1));
      const form = lastRequestWith(fetchMock, "PATCH").body as FormData;
      expect(form.getAll("experience[removed_photo_ids][]")).toEqual(["2"]);
      expect(sentPhotos(fetchMock, "PATCH")).toBe(1);
    });

    it("sends only the id of a photo I took away", async () => {
      await userEvent.click(inTheDialog().getByRole("button", { name: "Remove photo 1" }));
      await save();

      await waitFor(() => {
        expect(lastRequestWith(fetchMock, "PATCH").body).toEqual({
          experience: { rating: 4.5, occurred_on: null, notes: null, removed_photo_ids: [1] },
        });
      });
    });
  });

  // An experience that is only a photo cannot lose it.
  it("cannot be saved once its only photo is taken away", async () => {
    await open("Edit", [anExperience({ id: 11, photos: [aPhoto(1)] })]);

    await userEvent.click(inTheDialog().getByRole("button", { name: "Remove photo 1" }));

    expect(inTheDialog().getByRole("button", { name: "Save" })).toBeDisabled();
  });
});
