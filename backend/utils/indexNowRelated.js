/**
 * Pages that show a blog post, trek or team member besides its own page.
 * A save changes these too, so they are pinged to IndexNow with it:
 *   - the home page lists treks, the latest posts and the team;
 *   - an author page (/authors/<name>) lists that person's posts and the treks they led;
 *   - a trek page lists the guides chosen for it under "Related guides".
 *
 * The lookups run in the background after the admin's save has been answered,
 * and any failure is only logged.
 */
const { notifyIndexNow, pagePaths } = require('./indexNow');

/** "/authors/<slug>" for a name, e.g. "Gele Bishokarma" → "/authors/gele-bishokarma" (same rule as frontend/lib/authors.ts). */
function authorPath(name) {
  const slug = String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `/authors/${slug}` : null;
}

async function teamMembers() {
  const AboutPage = require('../models/AboutPage');
  const about = await AboutPage.findOne().select('teamMembers.name teamMembers.treksLed').lean();
  return about?.teamMembers || [];
}

/** Author pages for these bylines; only names that have a page (team members) count. */
async function authorPathsFor(names) {
  const wanted = new Set(names.map(authorPath).filter(Boolean));
  if (!wanted.size) return [];
  const members = await teamMembers();
  return members.map((member) => authorPath(member.name)).filter((path) => path && wanted.has(path));
}

function inBackground(label, work) {
  Promise.resolve()
    .then(work)
    .then((paths) => notifyIndexNow(paths))
    .catch((err) => console.warn(`IndexNow: could not list pages related to ${label}:`, err.message));
}

/** A blog post was published, edited, unpublished or deleted. `before` is the post as it was (or null). */
function notifyBlogChange(post, before = null) {
  if (!post) return;
  notifyIndexNow(pagePaths('/blog', post, '/blog'), '/');
  inBackground('a blog post', async () => {
    const TrekPackage = require('../models/TrekPackage');
    const slugs = [post.slug, ...(post.previousSlugs || []), before?.slug].filter(Boolean);
    const [authors, treks] = await Promise.all([
      authorPathsFor([post.author, before?.author]),
      slugs.length
        ? TrekPackage.find({ is_active: true, related_posts: { $in: slugs } }).select('slug').lean()
        : [],
    ]);
    return [...authors, ...treks.filter((trek) => trek.slug).map((trek) => `/trek/${trek.slug}`)];
  });
}

/** A trek (or its departure dates) was created, edited or deleted. */
function notifyTrekChange(trek) {
  if (!trek) return;
  notifyIndexNow(pagePaths('/trek', trek, '/destinations'), '/');
  inBackground('a trek', async () => {
    const slugs = new Set([trek.slug, ...(trek.previousSlugs || [])].filter(Boolean));
    if (!slugs.size) return [];
    const members = await teamMembers();
    return members
      .filter((member) => (member.treksLed || []).some((slug) => slugs.has(slug)))
      .map((member) => authorPath(member.name))
      .filter(Boolean);
  });
}

/** The About page was saved. Pings every team member's author page, including names changed in this save. */
function notifyAboutChange(members = [], previousMembers = []) {
  const paths = [...members, ...previousMembers].map((member) => authorPath(member?.name)).filter(Boolean);
  notifyIndexNow('/about', '/', paths);
}

module.exports = { authorPath, authorPathsFor, notifyBlogChange, notifyTrekChange, notifyAboutChange };
