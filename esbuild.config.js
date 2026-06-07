const esbuild = require('esbuild');
const { copyFileSync, mkdirSync, existsSync, readdirSync, statSync } = require('fs');
const path = require('path');

const BUILD_DIR = 'dist';

const POPUP_ENTRIES = [
  'popup-voice-test.js',
  'popup-ui-lang.js',
  'popup-fix.js',
  'popup-sync.js',
  'popup-names.js',
  'popup-subs.js',
  'popup-ollama.js',
  'popup-dubbing.js',
  'popup-tabs.js',
  'popup-bootstrap.js',
];

async function buildPopup() {
  console.log('[esbuild] Building popup bundle...');

  await esbuild.build({
    entryPoints: POPUP_ENTRIES.map(f => `./${f}`),
    bundle: true,
    outfile: `${BUILD_DIR}/popup.bundle.js`,
    minify: false,
    sourcemap: false,
    format: 'iife',
    target: ['chrome88'],
  });

  console.log('[esbuild] popup.bundle.js written to dist/');
}

async function build() {
  if (!existsSync(BUILD_DIR)) mkdirSync(BUILD_DIR);

  await buildPopup();

  // Copy static assets needed at runtime
  const COPY_FILES = [
    'popup.html',
    'popup.css',
    'manifest.json',
    'background.js',
  ];

  for (const f of COPY_FILES) {
    const src = `./${f}`;
    const dst = `${BUILD_DIR}/${f}`;
    if (existsSync(src)) {
      copyFileSync(src, dst);
      console.log(`[copy] ${f}`);
    }
  }

  console.log('[esbuild] Build complete.');
}

build().catch(err => {
  console.error('[esbuild] Build failed:', err);
  process.exit(1);
});
