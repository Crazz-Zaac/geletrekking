const test = require('node:test');
const assert = require('node:assert');
const { requirePermission, restrictToRoles } = require('../middleware/roleMiddleware');

const run = (middleware, role) => {
  let status = 200;
  const res = { status(code) { status = code; return this; }, json() { return this; } };
  let passed = false;
  middleware({ user: { role } }, res, () => { passed = true; });
  return passed ? 200 : status;
};

test('site settings: superadmin and admin, not editor', () => {
  const mw = requirePermission('edit_site_settings');
  assert.equal(run(mw, 'superadmin'), 200);
  assert.equal(run(mw, 'admin'), 200);
  assert.equal(run(mw, 'editor'), 403);
});

test('registrations, analytics, users and security stay with the superadmin', () => {
  for (const perm of ['manage_settings', 'manage_users', 'manage_security']) {
    assert.equal(run(requirePermission(perm), 'superadmin'), 200, perm);
    assert.equal(run(requirePermission(perm), 'admin'), 403, perm);
    assert.equal(run(requirePermission(perm), 'editor'), 403, perm);
  }
});

test('admin keeps every editor right', () => {
  assert.equal(run(requirePermission('manage_content'), 'admin'), 200);
  assert.equal(run(restrictToRoles('editor', 'superadmin'), 'admin'), 200);
  assert.equal(run(restrictToRoles('admin', 'superadmin'), 'editor'), 200);
});
