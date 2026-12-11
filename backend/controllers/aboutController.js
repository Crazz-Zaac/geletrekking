const AboutPage = require("../models/AboutPage");
const { notifyIndexNow } = require("../utils/indexNow");

// GET /api/about  (Public)
exports.getAboutPage = async (req, res) => {
  try {
    let about = await AboutPage.findOne();

    if (!about) {
      about = await AboutPage.create({});
    }

    res.json(about);
  } catch (err) {
    console.error("Error fetching About page:", err);
    res.status(500).json({ message: "Failed to load About page" });
  }
};

// PUT /api/about  (Admin / Superadmin only)
exports.updateAboutPage = async (req, res) => {
  try {
    const data = req.body;

    let about = await AboutPage.findOne();
    if (!about) {
      about = new AboutPage();
    }

    const allowedFields = [
      "heroTitle",
      "heroSubtitle",
      "heroImageUrl",
      "missionTitle",
      "missionBody",
      "storyTitle",
      "storyBody",
      "highlights",
      "whyChooseUs",
      "stats",
      "teamTitle",
      "teamMembers",
      "associations",
    ];

    // The admin edits licences as lines of text; drop the blank ones.
    if (Array.isArray(data.teamMembers)) {
      data.teamMembers = data.teamMembers.map((member) => ({
        ...member,
        credentials: Array.isArray(member?.credentials)
          ? member.credentials.map((item) => String(item || "").trim()).filter(Boolean)
          : [],
        treksLed: Array.isArray(member?.treksLed) ? member.treksLed.filter((slug) => typeof slug === "string" && slug.trim()) : [],
      }));
    }

    allowedFields.forEach((field) => {
      if (data[field] !== undefined) {
        about[field] = data[field];
      }
    });

    if (req.user && req.user._id) {
      about.updatedBy = req.user._id;
    }

    await about.save();
    // Team members' author pages (/authors/<name>) show this data too.
    const authorPaths = (about.teamMembers || []).map(
      (member) => `/authors/${String(member.name || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`
    );
    notifyIndexNow("/about", authorPaths.filter((path) => path !== "/authors/"));

    res.json(about);
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({ message: "Check team profile fields and use complete HTTP or HTTPS URLs for social links." });
    }
    console.error("Error updating About page:", err);
    res.status(500).json({ message: "Failed to update About page" });
  }
};