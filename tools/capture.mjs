// EMBERFALL — tools/capture.mjs
// Serves game/ on localhost and screenshots it with headless Firefox over
// WebDriver BiDi (no dependencies). Usage:
//   node tools/capture.mjs [1 2 3 4]   (default: all four shots)
// Writes screenshots/<n>-<name>.jpg (1280x720 JPEG, quality stepped down
// until each file is <= 256 KiB) and prints console errors / non-local
// requests seen while shooting.

import { writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bidi, serveGame, sleep } from './bidi.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME_DIR = join(ROOT, 'game');
const SHOTS_DIR = join(ROOT, 'screenshots');
const PORT = 8123;
const BIDI_PORT = 9330;
const NAMES = { 1: '1-cover.jpg', 2: '2-gather.jpg', 3: '3-build.jpg', 4: '4-night.jpg' };

const wanted = process.argv.slice(2).map(Number).filter((n) => NAMES[n]);
const shots = wanted.length > 0 ? wanted : [1, 2, 3, 4];

const { server, url } = await serveGame(GAME_DIR, PORT);
const bidi = new Bidi(BIDI_PORT, join(ROOT, '.local', 'ff-capture-profile'));
let totalErrors = 0;
let totalExternal = 0;
try {
  await bidi.launch();
  for (const shot of shots) {
    await bidi.navigate(`${url}/?shot=${shot}`);
    await sleep(3500); // let the staged scene settle (flames, fireflies)
    let quality = 0.85;
    let buf = await bidi.screenshotJpeg(quality);
    while (buf.length > 262144 && quality > 0.5) {
      quality -= 0.1;
      buf = await bidi.screenshotJpeg(quality);
    }
    await writeFile(join(SHOTS_DIR, NAMES[shot]), buf);
    const errors = bidi.consoleErrors();
    const external = bidi.externalRequests(url);
    totalErrors += errors.length;
    totalExternal += external.length;
    console.log(`${NAMES[shot]}: ${buf.length} bytes (${(buf.length / 1024).toFixed(1)} KiB) quality=${quality.toFixed(2)} consoleErrors=${errors.length} externalRequests=${external.length}`);
    for (const e of errors) console.log('  CONSOLE ERROR:', JSON.stringify(e.params).slice(0, 300));
    for (const e of external) console.log('  EXTERNAL:', e.params.request.url);
  }
  console.log(`capture done: consoleErrors=${totalErrors} externalRequests=${totalExternal}`);
  if (totalErrors > 0 || totalExternal > 0) process.exitCode = 1;
} finally {
  await bidi.close();
  server.close();
}
