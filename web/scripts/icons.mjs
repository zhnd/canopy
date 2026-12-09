// Renders the app icons from their SVG sources in assets/icons.
// Run after changing a source: `pnpm --filter canopy-web icons`.
//
// - icon.svg: the tile with a transparent margin, for desktops (manifest "any").
// - maskable.svg: full bleed, for platforms that crop to their own shape
//   (manifest "maskable") and for the Apple touch icon.

import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const web = fileURLToPath(new URL("..", import.meta.url));

const outputs = [
  ["assets/icons/icon.svg", 192, "public/icons/icon-192.png"],
  ["assets/icons/icon.svg", 512, "public/icons/icon-512.png"],
  ["assets/icons/maskable.svg", 512, "public/icons/maskable-512.png"],
  // Next.js serves app/apple-icon.png as the apple-touch-icon (Safari's "Add to Dock" / home screen)
  ["assets/icons/maskable.svg", 180, "src/app/apple-icon.png"],
];

for (const [source, size, target] of outputs) {
  const out = join(web, target);
  await mkdir(dirname(out), { recursive: true });
  // rasterize at 4x the target size (the sources are 512 units wide), then scale down
  await sharp(join(web, source), { density: (72 * size * 4) / 512 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(out);
  console.log(`${target} (${size}px)`);
}
