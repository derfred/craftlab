#!/usr/bin/env node
// Starts the SolidCraft desktop app on a private X display, asks it for its on-screen handles and
// takes a screenshot: proof that the app runs where the recorder will (the pipeline image's
// libraries, Xvfb, the control channel). Exit status 1 when it doesn't.
//
//   SOLIDCRAFT_APP=<desktop binary> node tools/app-check.mjs [screenshot.png]
import { execFileSync } from 'node:child_process';
import { desktop } from './lib/app.mjs';

const shot = process.argv[2];
const d = await desktop({ width: 1280, height: 800 });
try {
  const app = await d.launch();
  const handles = await app.request('ui.handles', { prefix: '' });
  console.log(`the app runs: ${handles.length} handles on screen`);
  if (shot) {
    execFileSync('import', ['-display', `:${d.display}`, '-window', 'root', shot]);
    console.log(`screenshot: ${shot}`);
  }
  app.close();
  d.shutdown();
  process.exit(handles.length ? 0 : 1);
} catch (e) {
  console.error(`the app doesn't run: ${e.message}\n${d.log().slice(-2000)}`);
  d.shutdown();
  process.exit(1);
}
