# Bill Book

An offline billing app for a small shop. Make a bill, show a UPI QR code for the exact total,
share the bill as an image, and keep a history with daily sales. It installs on a phone like an
app and keeps working with no internet.

Built as part of the Week 2 GenAI internship (Project 7), with an AI agent doing the coding and
me planning, testing and fixing each step.

## Features

- Shop profile (name, phone, address, UPI ID) and a saved item list with prices
- Bills with quantity, discount (percent or flat) and GST
- UPI QR code for the exact bill total (works with any UPI app)
- Share a bill as a PNG image (phone share sheet, or download on a laptop)
- Bill numbers, bill history grouped by day, and a "Today's sales" total
- Works offline and installs on a phone (progressive web app)
- No login, no paid API, no server. All data stays on the device

## How it works

| File | What it does |
|---|---|
| `index.html` | The screen and its styles |
| `app.js` | Buttons, saving to the device, history |
| `calc.js` | Money maths (in paise, so no rounding errors), UPI link, daily totals |
| `billimage.js` | Draws a bill as a picture on a canvas |
| `qrcode.js` | QR code generator library (qrcode-generator, MIT licence) |
| `sw.js` | Service worker that caches the files so the app works offline |
| `manifest.json` | Lets the browser install it as an app |

Money is stored as whole paise (integers). The discount is applied first, then GST is added on the
reduced amount.

## Run it

Open `index.html` in a browser. To install it on a phone, host the folder on any HTTPS site
(for example GitHub Pages), open the link in Chrome, and choose Install app.

## Test it

```
node test-calc.js
```

This checks the bill totals, daily totals and UPI links against hand-worked numbers.

## Privacy

Everything is saved in the browser on your own device. Nothing is uploaded anywhere.
The QR code only shows a payment request. The app never takes a payment.
