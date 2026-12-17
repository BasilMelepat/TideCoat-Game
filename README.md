# TideCoat

Developed by HasBas Games.

Run: `npm install`, copy `.env.example` to `.env`, then `npm run dev:server` and `npm run dev:client`.

Deploy (Render): New > Blueprint, select the repo, enter `MONGODB_URI`.
Allow the service's outbound IP ranges in MongoDB Atlas Network Access.

Audio is synthesized at runtime (`client/src/game/audio.ts`); there are no sound files.

Accounts are optional: username + password (scrypt), 30-day sessions. There is no password reset.

Controls: arrows / WASD + Space, or on-screen buttons. Stomp enemies; the boss takes three stomps.

`tools/slice_sprites.py` regenerates `hero.png` and icons from the source sheet.
