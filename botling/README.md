# Botling

Make a pixel-art avatar icon for an Orca bot. When you create a new bot, ask
it to make its botling: it reads its own `SOUL.md` and draws itself as a calm,
competent person in a close crop on a 32 × 32 grid, with one or two details
that tell you what it does.

```text
/botling
make your botling
```

![Three sample bots](examples/preview-sheet.png)

## How it works

`scripts/botling.mjs` draws the icon in code. The bot's name fixes who the
person is (face, hair, skin, clothing). The seed sets the pose, which details
they carry, and the palette, so the same name and seed always give the same
icon and a new seed gives a variation. The role picks an archetype
(executive, ops, creative lead, engineer, research, writer, keeper,
generalist), and the archetype picks the details: glasses and a pen behind the
ear, keys on a cord and an earpiece, headphones round the neck, and so on. No
uniforms, badges or labels.

It writes an SVG plus PNGs at 512 and 128 into `botling/` in the bot's home.
Node 18+ is the only requirement: no npm installs, no browser, no network.

```sh
node scripts/botling.mjs make --name "Code Reviewer" --role "reviews pull requests and keeps the build green" --out ./botling
node scripts/botling.mjs vary --name "Code Reviewer" --seed 1 --out ./botling   # pose, accessory, palette
node scripts/botling.mjs sheet --out sheet.png      # three sample bots
node scripts/botling.mjs check                      # determinism, reference icons unchanged
```

Orca has no command to set a bot's avatar from a file yet, so the skill
checks `orca bot --help` each time. If a command is there, it offers to run
it. If not, it tells you to upload the 512 PNG in the bot's settings.
