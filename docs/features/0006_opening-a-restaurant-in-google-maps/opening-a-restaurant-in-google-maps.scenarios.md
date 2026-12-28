# Feature: Opening a restaurant in Google Maps

**Goal:** Go from a restaurant on my list to the same restaurant in Google Maps, so I can get directions, check its hours or call it.

**Actor:** The list owner

**Status:** draft.

## Background

```gherkin
Given I am signed in as the owner of my list
And "Joe's Pizza", at 943 Ash Ave, Los Angeles CA, is on my list
And I have opened "Joe's Pizza"
```

## Main path

```gherkin
Scenario Outline: Opening a restaurant in Google Maps
  Given I am using <device>
  When I choose "Open in Google Maps"
  Then "Joe's Pizza" at 943 Ash Ave opens in <destination>
  And Shortlist is still open on "Joe's Pizza" when I come back

  Examples:
    | device                              | destination              |
    | a phone with the Google Maps app    | the Google Maps app      |
    | a phone without the Google Maps app | Google Maps in a new tab |
    | a computer                          | Google Maps in a new tab |
```

A phone set to open Google Maps links in its browser follows that setting.

## Out of scope

- Opening a restaurant in any other maps app, Apple Maps included.
- Starting directions straight from Shortlist. The link opens the restaurant, and directions are one tap further on.

<!-- alloy: scenario -->
