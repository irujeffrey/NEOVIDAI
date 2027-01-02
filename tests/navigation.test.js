const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PAGE_ROUTES, resolvePageRoute } = require('../navigation');

test('every workspace page has its own stable route', () => {
  for (const [key, route] of Object.entries(PAGE_ROUTES)) {
    assert.equal(resolvePageRoute(route.path), key);
    assert.equal(resolvePageRoute(route.path + '/'), key);
    assert.ok(route.title);
    assert.ok(route.eyebrow);
  }
});

test('the root URL and unknown paths safely open Studio', () => {
  assert.equal(resolvePageRoute('/'), 'studio');
  assert.equal(resolvePageRoute('/not-a-page'), 'studio');
});

test('legacy section links resolve to their dedicated pages', () => {
  assert.equal(resolvePageRoute('/', '#jingle-studio'), 'studio');
  assert.equal(resolvePageRoute('/jingle-studio'), 'studio');
  assert.equal(resolvePageRoute('/', '#projects'), 'projects');
  assert.equal(resolvePageRoute('/', '#publishing'), 'publishing');
  assert.equal(resolvePageRoute('/', '#video-series-studio'), 'video-series-studio');
  assert.equal(resolvePageRoute('/', '#settings'), 'settings');
});

test('navigation links and page sections are wired for every route', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const [key, route] of Object.entries(PAGE_ROUTES)) {
    if (key !== 'jingle-studio') assert.ok(html.includes('href="' + route.path + '"'), 'missing navigation link for ' + key);
    assert.ok(html.includes('data-page-view="' + key + '"'), 'missing page section for ' + key);
  }
  assert.ok(html.includes('id="pageTitle"'));
  assert.ok(html.includes('src="navigation.js"'));
});
