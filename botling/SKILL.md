---
name: botling
description: |
  Make a botling: a square pixel-art avatar icon for an Orca bot, drawn as a
  calm, competent expert whose role shows in one or two personal details.
  Writes SVG plus PNG at 512 and 128 into the bot's home, offers one round of
  variations, and applies it through Orca when Orca can. Use when someone asks a bot to make
  its own avatar, icon, profile picture or "botling", or when a new Orca bot
  needs a face: "make your botling", "give yourself an icon", "draw your
  avatar", "I want a picture for this bot".
---

# Botling

A botling is a bot's avatar: one person in a close crop, slight head tilt, plain clothes and one or two personal details, on a dark ground, drawn on a true 32 × 32 pixel grid with a small palette. A generator script draws it, so the same name and seed always give the same icon, and a new seed gives a variation. The script needs Node 18+ and nothing else: no installs, no browser, no network.

`S` below is this skill's `scripts/botling.mjs`.

## Steps

1. **Work out the bot.** Its home is the current folder when you are the bot, otherwise `~/.orca/bots/<slug>/`. Take the name from `bot.json` and what it does from the first paragraph of `SOUL.md`. If neither exists, ask the user for the name and one line on what the bot does. Then run `node S archetypes` and pick the archetype that fits the bot's job. The script guesses one from keywords when you leave it out, so check its guess.
   Also check whether Orca can set the icon from a file: run `orca bot --help`, then `--help` on any subcommand that could take it (`set`, or anything named avatar, icon or picture). Note the command if there is one. Never edit `bot.json` or `avatar.png` by hand.
2. **Generate:**
   ```sh
   node S make --name "<name>" --role "<one line>" --archetype <key> --seed 1 --out "<home>/botling"
   ```
   This writes `botling-s1.svg`, `botling-s1-512.png` and `botling-s1-128.png`, and appends to `botling.json` what it chose (details, clothing, hair, seeds). Read the 512 and 128 PNGs and judge them against the design rules below. If one fails, try `--seed 2`, or pass `--details a,b` (one or two of the details `archetypes` lists) or `--clothing`. Then show the user both PNGs and name the details you gave it, in one line ("round glasses and a pencil behind the ear: the one who reads the numbers closely").
3. **Offer one round of variations:** a new pose, a new detail, or a new palette.
   ```sh
   node S vary --name "<name>" --role "<one line>" --archetype <key> --seed 1 --out "<home>/botling"
   ```
   It writes three variants and `variations.png`, which shows the current icon next to them. Show the sheet and ask which one they want, the current one included. Do one round only. If they want more after that, offer to start again from step 2 with a new seed.
4. **Finish.** Tell the user the paths of the chosen icon's PNGs. If step 1 found an Orca command that sets the icon from a file, offer to run it with the 512 PNG, and run it only if they say yes. Otherwise say plainly that this Orca has no command for it, and that they can upload the 512 PNG in the bot's settings in Orca.

## Design rules

These are the skill's principles. The script follows them already, and you use them to judge its output and to choose details.

- **Experts joining your team.** Competent, calm and with a bit of character. Never cute (no chibi proportions, blush, big shiny eyes or mascot smile) and never scary (no hollow or glowing eyes, no horror, no menace).
- **The role shows in the person, not in a uniform.** One or two telling details do the work: round glasses for a code reviewer, a scarf for a support agent, glasses and a pencil behind the ear for a data analyst, keys on a cord and an earpiece for whoever runs the servers. No hard hats, hi-vis, lab coats, suits and ties, badges or labels. A uniform reads as a costume, not a colleague.
- **Icon first.** Close crop, slight head tilt, plain clothing, a dark ground, and readable at 40 px. The face (eyes, brows, mouth, glasses) is placed pixel by pixel so it never smears.
- **Original.** Do not copy an existing avatar style or brand mascot.

## When the user wants something the script can't do

The details and clothing are code in `scripts/lib/`: `model.mjs` holds the parts and `pixel.mjs` turns them into the grid. After a change, run `node S check` (determinism, valid SVG, seeds vary, and the three reference icons unchanged) and `node S sheet --out /tmp/sheet.png`, which draws the three sample bots with 64 px and 32 px copies. Look at the sheet before you show the user anything. Changing how existing icons look is a breaking change: the pinned hashes in `botling.mjs` catch it, and move only on purpose.
