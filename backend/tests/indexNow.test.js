const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.INDEXNOW_KEY = '0123456789abcdef0123456789abcdef';
process.env.INDEXNOW_SITE_URL = 'https://example.com/';
const { notifyIndexNow, pagePaths, _flush, _pending } = require('../utils/indexNow');

let calls;
beforeEach(() => {
  calls = [];
  _pending.clear();
  global.fetch = async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200 }; };
});

test('batches paths into one IndexNow request with the key location', async () => {
  notifyIndexNow('/blog/new-post', ['/blog', '/blog/new-post']);
  notifyIndexNow('/faq');
  await _flush();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.indexnow.org/indexnow');
  assert.deepEqual(calls[0].body, {
    host: 'example.com',
    key: '0123456789abcdef0123456789abcdef',
    keyLocation: 'https://example.com/0123456789abcdef0123456789abcdef.txt',
    urlList: ['https://example.com/blog/new-post', 'https://example.com/blog', 'https://example.com/faq'],
  });
});

test('includes old addresses and the listing page', () => {
  assert.deepEqual(pagePaths('/blog', { slug: 'new', previousSlugs: ['old'] }, '/blog'), ['/blog/new', '/blog/old', '/blog']);
});

test('ignores bad input and does nothing without a key', async () => {
  notifyIndexNow(undefined, 'https://evil.example/x', '');
  await _flush();
  assert.equal(calls.length, 0);
  delete process.env.INDEXNOW_KEY;
  notifyIndexNow('/about');
  await _flush();
  assert.equal(calls.length, 0);
  process.env.INDEXNOW_KEY = '0123456789abcdef0123456789abcdef';
});

test('a failed ping is only logged', async () => {
  global.fetch = async () => { throw new Error('offline'); };
  notifyIndexNow('/about');
  await assert.doesNotReject(_flush());
});
