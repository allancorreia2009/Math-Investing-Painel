import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const base = path.resolve(import.meta.dirname, '..');
const src = fs.readFileSync(path.join(base, 'src/App.jsx'), 'utf8');
const main = fs.readFileSync(path.join(base, 'src/main.jsx'), 'utf8');
const css = fs.readFileSync(path.join(base, 'src/editorial.css'), 'utf8');

test('banners usam somente imagens locais otimizadas', () => {
  for (const file of ['skyline-monochrome.webp', 'architecture-monochrome.webp']) {
    const img = path.join(base, 'public/images', file);
    assert.ok(fs.existsSync(img));
    assert.ok(fs.statSync(img).size < 100_000, `${file} precisa ficar abaixo de 100 KB`);
    assert.ok(src.includes(`/images/${file}`));
  }
});

test('imagens decorativas têm alt vazio e não substituem dados reais', () => {
  assert.match(src, /mi-editorial-art[^>]*aria-hidden="true"/);
  assert.match(src, /mi-editorial-news-art[^>]*aria-hidden="true"/);
  assert.match(src, /skyline-monochrome\.webp" alt=""/);
  assert.match(src, /architecture-monochrome\.webp" alt=""/);
});

test('novos estilos são isolados e vêm depois das regras responsivas', () => {
  assert.ok(main.indexOf("'./responsive.css'") < main.indexOf("'./editorial.css'"));
  assert.ok(css.includes('@media(max-width:560px)'));
  assert.ok(css.includes('@media(max-width:800px)'));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
});
