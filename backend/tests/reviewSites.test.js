const test = require('node:test');
const assert = require('node:assert');
const { buildReviewRequestEmail, cleanReviewEmailTemplate, REVIEW_SITES } = require('../utils/reviewRequests');
const { cleanPhone } = require('../utils/phone');

const booking = { firstName: 'Anna', trekPackage: 'Everest Base Camp Trek' };

test('standard review email names the site and links to it', () => {
  const google = buildReviewRequestEmail(booking);
  assert.match(google.text, /experience on Google\?/);
  assert.ok(google.text.includes(REVIEW_SITES.google.url));
  const trustpilot = buildReviewRequestEmail(booking, undefined, 'trustpilot');
  assert.match(trustpilot.text, /experience on Trustpilot\?/);
  assert.ok(trustpilot.text.includes(REVIEW_SITES.trustpilot.url));
  assert.ok(!trustpilot.text.includes(REVIEW_SITES.google.url));
});

test('older wording that names Google is switched to the other site', () => {
  const template = { subject: 'Review us on Google', text: `Please review us on Google: ${REVIEW_SITES.google.url}` };
  const email = buildReviewRequestEmail(booking, template, 'tripadvisor');
  assert.equal(email.subject, 'Review us on Tripadvisor');
  assert.equal(email.text, `Please review us on Tripadvisor: ${REVIEW_SITES.tripadvisor.url}`);
});

test('{site} is an accepted placeholder', () => {
  assert.ok(!cleanReviewEmailTemplate({ subject: 'Hi {name}', text: 'Review on {site}: {reviewLink}' }).error);
});

test('duplicate plus signs are removed from phone numbers', () => {
  assert.equal(cleanPhone('++49 173 555'), '+49 173 555');
  assert.equal(cleanPhone(' + +49123 '), '+49123');
  assert.equal(cleanPhone('+977 980'), '+977 980');
  assert.equal(cleanPhone('0049 1'), '0049 1');
  assert.equal(cleanPhone(undefined), '');
});
