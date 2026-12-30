# SABA AI — setup and device notes

## Hosting
This repository is connected to Vercel. Pushes to the `main` branch deploy to the production project automatically.

## Required Vercel environment variables
Set these under Project Settings → Environment Variables, with the Production target selected:

- `GEMINI_API_KEY`: your private key from Google AI Studio.
- `APP_ACCESS_CODE`: a private password you choose and enter in SABA's Settings screen.

Never place either value in `index.html`, GitHub source, or a public message. After changing a production variable, redeploy the project.

## iPhone setup
1. Open the production URL in Safari.
2. Open SABA → Settings and enter the same `APP_ACCESS_CODE` saved in Vercel.
3. Keep the voice language set to Urdu if you want Urdu responses.
4. Tap the SABA core once to start a foreground voice session. If Safari supports speech recognition, say “Hello Saba” or “Saba, baat suno”. If not, SABA falls back to microphone recording and automatically sends your speech after a short silence. You can also use Speak for a one-off voice message.
5. To add it to the Home Screen, use Safari Share → Add to Home Screen.

## What this web app can do
- Chat with Gemini through the protected `/api/gemini` server endpoint.
- Send recorded voice messages to Gemini and speak replies using iPhone's available system voices.
- Preview the iPhone camera and send a fresh image frame with a question or voice message for Gemini vision analysis. Camera permission is required.
- Search YouTube videos from the Actions screen; SABA can discuss a video when you share its link or describe it.
- Store chat and saved notes locally in this browser.
- Open supported websites and launch named iPhone Shortcuts when iOS permits.

## iPhone limitations
This is an installable web app, not a native iOS app. iOS does not allow it to listen continuously after Safari is backgrounded or the phone is locked, and it cannot freely control other apps or system settings. Those actions require user-approved Shortcuts or a native iOS app, and Apple still restricts some operations.

## AI model
The server uses Google's `gemini-3.5-flash-lite` GenerateContent API for text and supported audio inputs. Availability and free-tier quotas are controlled by Google. If requests fail, check the Google AI Studio key, its API access/quota, the Vercel environment variables, and the access code entered in SABA.

## Privacy
Chat and saved notes are stored in the browser's local storage. Notes are only sent to Gemini when the “Send saved memories” setting is enabled. The Gemini key remains on the server and is not included in the web page.
