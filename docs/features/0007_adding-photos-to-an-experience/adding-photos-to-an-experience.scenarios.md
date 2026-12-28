# Feature: Adding photos to an experience

**Goal:** Keep photos of a meal with what I wrote about it, so I can look back at it on any device.

**Actor:** The list owner

**Status:** draft.

Photos are added, removed and saved with the rest of an experience: nothing changes until I save.

Every photo is stored as a JPEG, at most 2000 pixels on its longest side. It is converted and shrunk in the browser before it is uploaded, which also drops the location and camera details the original carried.

## Background

```gherkin
Given I am signed in as the owner of my list
And "Lilia" is on my list
```

## Main path

```gherkin
Scenario: Recording an experience with photos
  When I record an experience at "Lilia" rated 4.5, with photos of the mafaldini and the tiramisu
  Then that experience shows a rating of 4.5
  And it shows the mafaldini, then the tiramisu
```

Photos show in the order they were added.

## Alternate paths

```gherkin
Scenario: Recording photos and nothing else
  When I record an experience at "Lilia" with a photo of the menu and nothing else
  Then "Lilia" reads as visited
  And that experience shows the photo of the menu
```

```gherkin
Scenario Outline: Photos in the formats cameras produce
  When I record an experience at "Lilia" with <original>
  Then the photo opens on a phone and on a desktop browser
  And it is the right way up

  Examples:
    | original                                    |
    | a 4032 × 3024 HEIC photo from an iPhone     |
    | a 4000 × 3000 JPEG photo taken in portrait  |
    | a 1170 × 2532 PNG screenshot                |
```

```gherkin
Scenario: Looking at a photo properly
  Given I recorded an experience at "Lilia" with photos of the mafaldini and the tiramisu
  When I open the photo of the mafaldini
  Then I see it large
  And I can move on to the tiramisu
```

```gherkin
Scenario: Changing which photos an experience has
  Given I recorded an experience at "Lilia" with photos of the mafaldini and the tiramisu
  When I change it, removing the tiramisu and adding the negroni
  Then it shows the mafaldini, then the negroni
  And the photo of the tiramisu is gone for good
```

```gherkin
Scenario: Removing an experience that has photos
  Given I recorded an experience at "Lilia" with a photo of the mafaldini
  When I remove that experience
  And I acknowledge a confirmation dialog
  Then the photo is gone for good with it
```

## Failure paths

```gherkin
Scenario: Adding more photos than an experience holds
  Given I am recording an experience at "Lilia" with 8 photos
  When I add 3 more
  Then the first 2 of them are added
  And I am told that an experience holds up to 10 photos
```

The limit is mentioned only when somebody reaches past it.

```gherkin
Scenario: Adding a file that cannot be read as a photo
  Given I am recording an experience at "Lilia" with a photo of the mafaldini
  When I add "menu.pdf"
  Then I am told that "menu.pdf" could not be read as a photo
  And the photo of the mafaldini is still there to save
```

```gherkin
Scenario: Losing my connection while saving
  Given I have filled in an experience at "Lilia" rated 4.5, with 2 photos
  When I save it and the upload fails
  Then I am told it was not saved
  And nothing is recorded against "Lilia"
  And the rating and both photos are still there to save again
```

```gherkin
Scenario: Reaching for a photo that is not mine
  Given another user recorded an experience with a photo
  When I try to see or remove that photo
  Then it is reported as not found
  And their photo is unchanged
```

## Out of scope

- Captions, and changing the order of photos.
- Editing a photo: cropping, rotating or filters.
- Video.
- Keeping or downloading the full-resolution original.
- Photos on a restaurant or on a list item.

<!-- alloy: scenario -->
