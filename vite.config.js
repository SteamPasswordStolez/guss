import { defineConfig } from 'vite';

/** `vite` serves the example, `vite build` makes the library, `vite build --mode example` the example as a page of its own. */
export default defineConfig(({ mode }) => ({
  root: 'example',
  base: './',
  build:
    mode === 'example'
      ? { outDir: '../dist-example', emptyOutDir: true, target: 'esnext' }
      : { outDir: '../dist', emptyOutDir: true, target: 'es2022', minify: false, lib: { entry: '../src/index.ts', formats: ['es'], fileName: 'guss' } },
}));
