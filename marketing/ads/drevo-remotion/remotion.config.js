import path from 'path';
import fs from 'fs';
import { Config } from '@remotion/cli/config';

// Claude's cloud container already has Playwright's Chromium; anywhere else (a laptop, a Codespace)
// Remotion downloads its own browser the first time.
const PW = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
if (fs.existsSync(PW)) Config.setBrowserExecutable(PW);
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setConcurrency(4);
Config.setChromiumOpenGlRenderer('swangle');

// The coach scene renders the app's REAL components (src/components/coach, src/utils/carCoach.js).
// Those files sit outside this project and the repo root has no node_modules, so they borrow ours.
Config.overrideWebpackConfig((c) => ({
  ...c,
  resolve: { ...c.resolve, alias: { ...(c.resolve?.alias || {}), react: path.resolve('node_modules/react') } },
}));
