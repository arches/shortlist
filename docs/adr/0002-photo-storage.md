# 0002. Photo Storage

## Status: Accepted

## Date: 2026-12-27

## Context

Owners want photos on their experiences, readable later from any device.

A phone photo is several megabytes, and one experience can carry ten. iPhones shoot HEIC, which most desktop browsers cannot display. Originals also carry the exact location they were taken.

The app machine has 512 MB of memory and there is no answer yet for background work, so decoding large images on the server competes with serving requests.

## Decision

We will convert every photo to a JPEG of at most 2000 pixels on its longest side in the browser, and store the result in a private Tigris bucket of its own.

## Options considered

- **Keep the original and convert on the server.** Nothing is lost, but uploads are slow on a phone, and the server needs image libraries, more memory and somewhere to run the work.
- **Rely on the phone to convert HEIC.** iPhones often do when uploading from Safari. A HEIC file picked anywhere else would be stored in a form a desktop cannot show.
- **Store photos in PostgreSQL.** One store and one backup, but the database and every nightly dump grow by the size of the photos.
- **Share the backup bucket.** Its retention rule expires everything in it after 30 days, photos included.

## Consequences

Uploads are small, every stored photo opens in every browser, and location data never leaves the owner's device.

The API needs no image processing.

The full-resolution original is never held, so a photo cannot be printed large or re-derived at a bigger size later.

The browser needs a HEIC decoder, a large download that is fetched only when somebody picks a HEIC file. Converting one takes a noticeable moment on a phone.

The browser can be bypassed, so the API still has to check the type, the size and the count of what it receives.

Photos sit outside the nightly database backup.

<!-- alloy: adr -->
