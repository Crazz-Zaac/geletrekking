const HeroSection = require("../models/HeroSection");

const MAX_FEATURED_GUIDES = 3;

/** Unique, non-empty blog slugs, at most three. */
function normalizeFeaturedGuides(value) {
  if (!Array.isArray(value)) return [];
  const slugs = value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  return [...new Set(slugs)].slice(0, MAX_FEATURED_GUIDES);
}

/** Focus point (percent across or down the photo): a whole number from 0 to 100, or undefined if not a number. */
function normalizeFocus(value) {
  if (typeof value === "string" && value.trim() !== "") value = Number(value);
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.min(100, Math.max(0, Math.round(value)));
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
      "imageCaption",
      "imageAlt",
    ];

    for (const key of allowed) {
      if (typeof req.body[key] !== "undefined") doc[key] = req.body[key];
    }

    for (const key of ["focusX", "focusY"]) {
      const value = normalizeFocus(req.body[key]);
      if (typeof value !== "undefined") doc[key] = value;
    }

    if (typeof req.body.featuredGuides !== "undefined") {
      doc.featuredGuides = normalizeFeaturedGuides(req.body.featuredGuides);
    }

    await doc.save();
    res.json(doc);
  } catch (err) {
    if (err?.name === "ValidationError") {
      return res.status(400).json({ message: Object.values(err.errors)[0]?.message || "Invalid hero settings." });
    }
    console.error("updateHero error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

exports._normalizeFeaturedGuides = normalizeFeaturedGuides;
exports._normalizeFocus = normalizeFocus;
