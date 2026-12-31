const mongoose = require("mongoose");

const heroSectionSchema = new mongoose.Schema(
  {
    title: { type: String, default: "Explore the World, One Trail at a Time" },
    subtitle: {
      type: String,
      default:
        "Embark on unforgettable journeys through breathtaking landscapes. Discover nature’s wonders with expert guides and fellow adventurers.",
    },
    backgroundImage: { type: String, default: "" },
    // Focus point of the photo, in percent across (X) and down (Y): the crop position on the homepage.
    focusX: { type: Number, default: 50, min: 0, max: 100 },
    focusY: { type: Number, default: 30, min: 0, max: 100 },
    // Small label on the photo. Unset (never saved) means the default photo's own caption.
    imageCaption: { type: String, trim: true, maxlength: [120, "Keep the caption to 120 characters or fewer."] },
    // Description for screen readers and search engines. Empty means a built-in description.
    imageAlt: { type: String, default: "", trim: true, maxlength: [250, "Keep the photo description to 250 characters or fewer."] },
    overlay: { type: String, default: "linear-gradient(135deg, rgba(13, 110, 140, 0.55) 0%, rgba(59, 130, 246, 0.55) 100%)" },
    ctaText: { type: String, default: "Explore Treks" },
    ctaLink: { type: String, default: "/destinations" },
    // Blog post slugs for the homepage "Trek guides" block, in order (up to three).
    featuredGuides: { type: [{ type: String, trim: true }], default: [] },
  },
  { timestamps: true }
);

const HeroSection =
  mongoose.models.HeroSection || mongoose.model("HeroSection", heroSectionSchema);

module.exports = HeroSection;
