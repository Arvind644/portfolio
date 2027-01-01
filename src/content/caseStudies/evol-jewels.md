---
title: "Evol Jewels: a kiosk that lets you try on jewelry"
summary: "A touchscreen kiosk that shows shoppers wearing a necklace or earrings seconds after they take a selfie."
results:
  - value: "2nd place"
    label: "in the hackathon"
  - value: "$500"
    label: "prize"
  - value: "8 seconds"
    label: "to see a piece on yourself"
---

## The problem

Evol Jewels wanted shoppers to see its jewelry on themselves without a fitting. The brief was strict: everything had to work with only sliders and clicks, match the brand's colours, and end with an easy way for the shop to stay in touch.

It also had to run on very different screens, from a phone to a 55-inch touchscreen in a store.

## What I built

A kiosk that guides a shopper from walking up to leaving with a saved look:

1. Tap to start and take a selfie
2. Browse the Evol collection and pick a piece
3. See yourself wearing it about 8 seconds later
4. Get matched with a celebrity who has a similar style, plus more pieces that suit it
5. Scan a QR code to carry on by phone, or email the look to yourself

**Keeping the face right.** A try-on only works if the person still looks like themselves. I used an image model on fal.ai that adds the jewelry while preserving the face.

**Turning a try-on into a lead.** The QR code and email step give shoppers something they want, their own photo, and give the shop a way to follow up.

It's built with Next.js and TypeScript, with PostgreSQL and Prisma storing the catalogue and every try-on. It's a progressive web app, so the same code runs on the kiosk and on phones.

## The result

The kiosk won second place and a $500 prize. The demo is still online, so you can try it yourself.
