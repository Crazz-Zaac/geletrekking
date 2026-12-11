const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.INDEXNOW_KEY = '0123456789abcdef0123456789abcdef';
process.env.INDEXNOW_SITE_URL = 'https://example.com';

// Stub the two models the helper reads.
let team = [];
let trekQuery = null;
let treks = [];
const chain = (result) => ({ select() { return this; }, lean: async () => result });
require.cache[path.resolve(__dirname, '../models/AboutPage.js')] = {
  id: 'AboutPage', loaded: true,
  exports: { findOne: () => chain({ teamMembers: team }) },
};
require.cache[path.resolve(__dirname, '../models/TrekPackage.js')] = {
  id: 'TrekPackage', loaded: true,
  exports: { find: (query) => { trekQuery = query; return chain(treks); } },
};

const { _flush, _pending } = require('../utils/indexNow');
const { authorPath, notifyBlogChange, notifyTrekChange, notifyAboutChange } = require('../utils/indexNowRelated');

let sent;
beforeEach(() => {
  sent = [];
  _pending.clear();
  team = [{ name: 'Gele Bishokarma', treksLed: ['everest-base-camp-trek'] }, { name: 'Rabin B.K.', treksLed: [] }];
  treks = [];
  trekQuery = null;
  global.fetch = async (_url, init) => { sent.push(...JSON.parse(init.body).urlList); return { ok: true, status: 200 }; };
});
const settle = () => new Promise((resolve) => setImmediate(resolve));
const paths = () => sent.map((url) => url.replace('https://example.com', '') || '/');

test('author paths match the frontend rule', () => {
  assert.equal(authorPath('Gele Bishokarma'), '/authors/gele-bishokarma');
  assert.equal(authorPath('Rabin B.K.'), '/authors/rabin-b-k');
  assert.equal(authorPath('  '), null);
});

test('a blog save pings the post, listing, home, author page and treks that chose it', async () => {
  treks = [{ slug: 'everest-base-camp-trek' }];
  notifyBlogChange({ slug: 'lukla-distance', previousSlugs: ['old-lukla'], author: 'Gele Bishokarma' });
  await settle();
  await _flush();
  assert.deepEqual(paths().sort(), ['/', '/authors/gele-bishokarma', '/blog', '/blog/lukla-distance', '/blog/old-lukla', '/trek/everest-base-camp-trek'].sort());
  assert.deepEqual(trekQuery.related_posts.$in.sort(), ['lukla-distance', 'old-lukla']);
  assert.equal(trekQuery.is_active, true);
});

test('changing the byline pings the old and new author pages, but not names without a page', async () => {
  notifyBlogChange({ slug: 'p', author: 'Rabin B.K.' }, { slug: 'p', author: 'Gele Bishokarma' });
  await settle();
  await _flush();
  assert.ok(paths().includes('/authors/gele-bishokarma'));
  assert.ok(paths().includes('/authors/rabin-b-k'));
  _pending.clear(); sent = [];
  notifyBlogChange({ slug: 'p', author: 'Guest Writer' });
  await settle();
  await _flush();
  assert.ok(!paths().some((p) => p.startsWith('/authors/')));
});

test('a trek save pings the trek, destinations, home and the guides who led it', async () => {
  notifyTrekChange({ slug: 'everest-base-camp-trek', previousSlugs: [] });
  await settle();
  await _flush();
  assert.deepEqual(paths().sort(), ['/', '/authors/gele-bishokarma', '/destinations', '/trek/everest-base-camp-trek'].sort());
});

test('an About save pings about, home and every author page, including renamed ones', async () => {
  notifyAboutChange([{ name: 'Gele Bishokarma' }, { name: '' }], [{ name: 'Gele B' }]);
  await _flush();
  assert.deepEqual(paths().sort(), ['/', '/about', '/authors/gele-b', '/authors/gele-bishokarma'].sort());
});

test('a failed lookup still sends the main pages', async () => {
  team = null;
  const warn = console.warn; console.warn = () => {};
  require.cache[path.resolve(__dirname, '../models/AboutPage.js')].exports.findOne = () => { throw new Error('db down'); };
  notifyTrekChange({ slug: 'x' });
  await settle();
  await _flush();
  console.warn = warn;
  assert.deepEqual(paths().sort(), ['/', '/destinations', '/trek/x'].sort());
});
