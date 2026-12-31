const HeroSection = require("../models/HeroSection");

const MAX_FEATURED_GUIDES = 3;

/** Unique, non-empty blog slugs, at most three. */
function normalizeFeaturedGuides(value) {
  if (!Array.isArray(value)) return [];
  const slugs = value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  return [...new Set(slugs)].slice(0, MAX_FEATURED_GUIDES);
}

async function getSingleton() {
  let doc = await HeroSection.findOne();
  if (!doc) doc = await HeroSection.create({});
  return doc;
}

// Public
exports.getHero = async (req, res) => {
  try {
    const doc = await getSingleton();
    res.json(doc);
  } catch (err) {
    console.error("getHero error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Admin/Superadmin
exports.updateHero = async (req, res) => {
  try {
    const doc = await getSingleton();

    const allowed = [
      "title",
      "subtitle",
      "backgroundImage",
      "overlay",
      "ctaText",
      "ctaLink",
    ];

    for (const key of allowed) {
      if (typeof req.body[key] !== "undefined") doc[key] = req.body[key];
    }

    if (typeof req.body.featuredGuides !== "undefined") {
      doc.featuredGuides = normalizeFeaturedGuides(req.body.featuredGuides);
    }

    await doc.save();
    res.json(doc);
  } catch (err) {
    console.error("updateHero error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports._normalizeFeaturedGuides = normalizeFeaturedGuides;
