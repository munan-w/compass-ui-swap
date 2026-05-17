/**
 * Build script for Figma plugin using esbuild
 */

const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const isWatch = process.argv.includes('--watch');

// Read UI HTML template
const uiHtml = fs.readFileSync('src/ui.html', 'utf8');

// Build code.ts (plugin main code)
const codeBuildOptions = {
  entryPoints: ['src/code.ts'],
  bundle: true,
  outfile: 'code.js',
  platform: 'node',
  target: 'es2020',
  format: 'cjs',
  external: ['@figma/plugin-typings'],
};

// Build UI (React)
const uiBuildOptions = {
  entryPoints: ['src/ui.tsx'],
  bundle: true,
  outfile: 'ui.js',
  platform: 'browser',
  target: 'es2020',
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

// Inject UI HTML with __html__ for code.ts
const injectHtml = () => {
  const codeContent = fs.readFileSync('code.js', 'utf8');
  const htmlEscaped = uiHtml.replace(/`/g, '\\`').replace(/\$/g, '\\$');
  const injected = codeContent.replace(
    /__html__/g,
    '`' + htmlEscaped + '`'
  );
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
    // Copy UI HTML
    fs.copyFileSync('src/ui.html', 'ui.html');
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
          fs.copyFileSync('src/ui.html', 'ui.html');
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
