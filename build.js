/**
 * Build script for Figma plugin using esbuild
 */

const esbuild = require('esbuild');
const fs = require('fs');

const isWatch = process.argv.includes('--watch');
const runtimeTarget = 'es2017';

// Build code.ts (plugin main code)
const codeBuildOptions = {
  entryPoints: ['src/code.ts'],
  bundle: true,
  outfile: 'code.js',
  platform: 'node',
  target: runtimeTarget,
  format: 'cjs',
  external: ['@figma/plugin-typings'],
};

// Build UI (React)
const uiBuildOptions = {
  entryPoints: ['src/ui.tsx'],
  bundle: true,
  outfile: 'ui.js',
  platform: 'browser',
  target: runtimeTarget,
  format: 'iife',
  jsx: 'automatic',
  loader: {
    '.ts': 'ts',
    '.tsx': 'tsx',
  },
  define: {
    'process.env.NODE_ENV': isWatch ? '"development"' : '"production"',
  },
  // Bundle React since it's a browser environment
  external: [],
};

const buildUiHtml = () => {
  const uiHtmlTemplate = fs.readFileSync('src/ui.html', 'utf8');
  const uiBundle = fs.readFileSync('ui.js', 'utf8');
  const safeUiBundle = uiBundle.replace(/<\/script/gi, '<\\/script');

  return uiHtmlTemplate.replace('/* __COMPASS_UI_BUNDLE__ */', () => safeUiBundle);
};

const writeUiHtml = () => {
  fs.writeFileSync('ui.html', buildUiHtml());
};

// Inject self-contained UI HTML with __html__ for code.ts
const injectHtml = () => {
  const codeContent = fs.readFileSync('code.js', 'utf8');
  const uiHtml = buildUiHtml();
  const htmlReplacement = JSON.stringify(uiHtml);
  const injected = codeContent.replace(/__html__/g, () => htmlReplacement);

  if (injected === codeContent) {
    throw new Error('Unable to inject UI HTML: __html__ placeholder was not found in code.js.');
  }

  fs.writeFileSync('code.js', injected);
};

async function build() {
  try {
    // Build both in parallel
    await Promise.all([
      esbuild.build(codeBuildOptions),
      esbuild.build(uiBuildOptions)
    ]);
    
    injectHtml();
    writeUiHtml();
    console.log('✓ Build complete!');
    
    if (isWatch) {
      console.log('Watching for changes...');
      // Simple watch mode - rebuild on file changes
      const chokidar = require('chokidar');
      const watcher = chokidar.watch(['src/**/*'], { ignored: /node_modules/ });
      watcher.on('change', async () => {
        console.log('File changed, rebuilding...');
        try {
          await Promise.all([
            esbuild.build(codeBuildOptions),
            esbuild.build(uiBuildOptions)
          ]);
          injectHtml();
          writeUiHtml();
          console.log('✓ Rebuild complete!');
        } catch (error) {
          console.error('Rebuild failed:', error);
        }
      });
    }
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

build();
