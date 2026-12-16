import assert from 'node:assert/strict';
import { basename, resolve } from 'node:path';
import { test } from 'node:test';
import { InlineCriticalCssProcessor as BuildProcessor } from '@angular/build/private';
import { JSDOM } from 'jsdom';

const outputPath = resolve('dist');

async function readStylesheet(filename) {
  assert.equal(basename(filename), 'styles.css');
  return '.heading { color: blue; } .hidden-panel { color: red; }';
}

async function inlineBuildStyles(html) {
  const processor = new BuildProcessor({ readAsset: readStylesheet });
  const { content, errors, warnings } = await processor.process(html, { outputPath });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  return content;
}

function page(rootAttributes = '') {
  return `<!doctype html><html><head><link rel="stylesheet" href="styles.css"></head>
    <body><app-root ${rootAttributes}><h1 class="heading">Heading</h1></app-root></body></html>`;
}

test('Angular build inlines only matching rules and defers the full stylesheet', async () => {
  const document = new JSDOM(await inlineBuildStyles(page())).window.document;
  const inlineCss = document.querySelector('head style').textContent;
  assert.match(inlineCss, /\.heading\b/);
  assert.doesNotMatch(inlineCss, /\.hidden-panel\b/);
  const stylesheet = document.querySelector('head > link[rel="stylesheet"][href="styles.css"][media="print"]');
  assert.equal(stylesheet.getAttribute('onload'), "this.media='all'");
  assert.ok(document.querySelector('noscript link[rel="stylesheet"][href="styles.css"]'));
});

test('Angular build applies the CSP nonce to inline styles and the deferred stylesheet loader', async () => {
  const document = new JSDOM(await inlineBuildStyles(page('ngCspNonce="fixture"'))).window.document;
  assert.match(document.querySelector('head style[nonce="fixture"]').textContent, /\.heading\b/);
  const stylesheet = document.querySelector('head > link[href="styles.css"][media="print"][ngCspMedia="all"]');
  assert.ok(stylesheet);
  assert.equal(stylesheet.hasAttribute('onload'), false);
  assert.ok(document.querySelector('head script[nonce="fixture"]'));
});
