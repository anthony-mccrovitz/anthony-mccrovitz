import { build } from 'esbuild'
import { mkdir, copyFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
await mkdir('dist', { recursive: true })
for (const file of ['index.html', 'style.css', 'THIRD_PARTY_NOTICES.txt'])
  await copyFile(file, 'dist/' + file)
for (const ext of ['wasm', 'mjs']) {
  const file = 'ort-wasm-simd-threaded.' + ext
  await copyFile('node_modules/onnxruntime-web/dist/' + file, 'dist/' + file)
}
for (const name of ['app', 'model'])
  await build({
    entryPoints: [name + '.ts'],
    outfile: 'dist/' + name + '.js',
    platform: 'browser',
    target: 'es2022',
    format: 'esm',
    bundle: true,
    minify: true,
    external: ['./model.js'],
    legalComments: 'inline',
  })
await writeFile('dist/results.json', execFileSync(process.execPath, ['scripts/eval.mjs']))
