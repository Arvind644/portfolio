---
title: "Shotly AI: a professional headshot from one selfie"
summary: "Most AI headshot tools need 15 to 20 photos and up to an hour. Shotly AI needs one selfie and about a minute."
results:
  - value: "60 seconds"
    label: "or less to get a headshot"
  - value: "1,000+"
    label: "users"
  - value: "8,000+"
    label: "headshots created"
---

## The problem

People need a good photo for LinkedIn, a CV or a company page, but a photographer costs $150 or more and takes days to book and deliver.

AI tools promised a shortcut, but most of them train a new model for every customer. You collect 15 to 20 photos, upload them, and wait 30 to 60 minutes before you find out whether you even like the result. If you don't, you start again.

## What I built

A web app with three steps: upload a selfie, pick a style, download the photo.

**No training step.** This was the decision that shaped the product. Shotly generates directly from a single photo using fal AI, with no model to train for each person. That removes both the long upload and the long wait, so trying a second or third style takes a minute, not another hour.

**More than headshots.** The same approach powers a set of photo tools:

- 150+ styles, from corporate portraits to seasonal themes
- A fashion studio for trying on outfits and swapping backgrounds
- Upscaling to 200 megapixels
- Restoration for old or damaged photos

**A business, not a demo.** Everyone gets one free credit without entering a card. After that there are two monthly plans, with payments and subscriptions handled by Polar.

Next.js runs both the interface and the server, Supabase stores the images, Drizzle handles the database, and it's all deployed on Vercel.

## The result

Shotly AI is live, with free and paid plans. Headshots arrive in 60 seconds or less, and more than 1,000 people have used it to create over 8,000 of them.
