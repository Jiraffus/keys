import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const files = [
  'index.html',
  'src/content.js',
  'src/main.js',
  'src/scene.js',
  'src/session.js',
  'src/tatoeba.js',
  'src/style.css',
  ['node_modules/three/build/three.module.js', 'vendor/three.module.js'],
  ['node_modules/three/build/three.core.js', 'vendor/three.core.js'],
  ['node_modules/three/LICENSE', 'vendor/LICENSE'],
];

await Promise.all(files.map(async (file) => {
  const [source, target] = Array.isArray(file) ? file : [file, file];
  const destination = resolve('dist', target);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(source, destination);
}));
console.log('Готово: dist/index.html');
