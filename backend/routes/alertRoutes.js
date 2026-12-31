const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Alert = require('../models/Alert');
const { getAlertColorPreset } = require('../utils/alertColorPresets');
const authMiddleware = require('../middleware/authMiddleware');
const { restrictToRoles } = require('../middleware/roleMiddleware');
const { auditContent } = require('../middleware/auditMiddleware');

/** Mongo filter for alerts inside their schedule right now (no start / no end means open-ended). */
const liveNow = (now = new Date()) => ({
  isActive: true,
  $and: [
    { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
    { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
  ],
});

/**
 * Reads startsAt / endsAt from a request body. Returns { value } with only the
 * fields that were sent ('' or null clears one), or { error }.
 */
const readSchedule = (body, existing = {}) => {
  const value = {};
  for (const key of ['startsAt', 'endsAt']) {
    if (body[key] === undefined) continue;
    if (body[key] === null || body[key] === '') {
      value[key] = null;
      continue;
    }
    const date = new Date(body[key]);
    if (Number.isNaN(date.getTime())) return { error: `${key === 'startsAt' ? 'Start' : 'End'} time is not a valid date.` };
    value[key] = date;
  }
  const start = value.startsAt !== undefined ? value.startsAt : existing.startsAt;
  const end = value.endsAt !== undefined ? value.endsAt : existing.endsAt;
  if (start && end && new Date(end) <= new Date(start)) return { error: 'The end time must be after the start time.' };
  return { value };
};

// ✅ GET ALL ACTIVE ALERTS (PUBLIC)
// GET /api/alerts
router.get('/', async (req, res) => {
  try {
    const alerts = await Alert.find(liveNow())
      .sort({ priority: -1, createdAt: -1 })
      .lean();
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ GET ALERT BY TYPE (PUBLIC)
// GET /api/alerts/type/:type
router.get('/type/:type', async (req, res) => {
  try {
    const { type } = req.params;
    const alerts = await Alert.find({ ...liveNow(), type })
      .sort({ priority: -1, createdAt: -1 })
      .lean();
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ GET ALL ALERTS (ADMIN)
// GET /api/alerts/admin/all
router.get('/admin/all', authMiddleware, restrictToRoles('admin', 'superadmin'), async (req, res) => {
  try {
    const alerts = await Alert.find({})
      .sort({ priority: -1, createdAt: -1 })
      .lean();
    res.json(alerts);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ CREATE ALERT (ADMIN)
// POST /api/alerts
router.post('/', authMiddleware, restrictToRoles('admin', 'superadmin'), auditContent('alert', (req) => req.body.title), async (req, res) => {
  try {
    const { title, message, icon, type, isActive, priority, ctaUrl, ctaLabel } = req.body;

    if (!title || !message) {
      return res.status(400).json({ message: 'Title and message are required' });
    }

    const schedule = readSchedule(req.body);
    if (schedule.error) return res.status(400).json({ message: schedule.error });

    const resolvedIcon = icon || 'info';
    const preset = getAlertColorPreset(resolvedIcon);

    const alert = new Alert({
      ...schedule.value,
      title,
      message,
      icon: resolvedIcon,
      type: type || 'global',
      isActive: isActive !== undefined ? isActive : true,
      backgroundColor: preset.backgroundColor,
      textColor: preset.titleColor,
      borderColor: preset.borderColor,
      accentColor: preset.accentColor,
      titleColor: preset.titleColor,
      bodyColor: preset.bodyColor,
      priority: priority || 0,
      ctaUrl,
      ctaLabel,
    });

    await alert.save();
    res.status(201).json(alert);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ UPDATE ALERT (ADMIN)
// PUT /api/alerts/:id
router.put('/:id', authMiddleware, restrictToRoles('admin', 'superadmin'), auditContent('alert', (req) => req.params.id), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid alert ID' });
    }
    const { title, message, icon, type, isActive, priority, ctaUrl, ctaLabel } = req.body;

    const existingAlert = await Alert.findById(id).lean();
    if (!existingAlert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const schedule = readSchedule(req.body, existingAlert);
    if (schedule.error) return res.status(400).json({ message: schedule.error });

    const resolvedIcon = icon || existingAlert.icon || 'info';
    const preset = getAlertColorPreset(resolvedIcon);

    const alert = await Alert.findByIdAndUpdate(
      id,
      {
        title: title !== undefined ? title : existingAlert.title,
        message: message !== undefined ? message : existingAlert.message,
        icon: resolvedIcon,
        type: type !== undefined ? type : existingAlert.type,
        isActive: isActive !== undefined ? isActive : existingAlert.isActive,
        backgroundColor: preset.backgroundColor,
        textColor: preset.titleColor,
        borderColor: preset.borderColor,
        accentColor: preset.accentColor,
        titleColor: preset.titleColor,
        bodyColor: preset.bodyColor,
        priority: priority !== undefined ? priority : existingAlert.priority,
        ctaUrl: ctaUrl !== undefined ? ctaUrl : existingAlert.ctaUrl,
        ctaLabel: ctaLabel !== undefined ? ctaLabel : existingAlert.ctaLabel,
        ...schedule.value,
      },
      { new: true }
    );

    res.json(alert);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// ✅ DELETE ALERT (ADMIN)
// DELETE /api/alerts/:id
router.delete('/:id', authMiddleware, restrictToRoles('admin', 'superadmin'), auditContent('alert', (req) => req.params.id), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid alert ID' });
    }

    const alert = await Alert.findByIdAndDelete(id);

    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    res.json({ message: 'Alert deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
module.exports.liveNow = liveNow;
module.exports.readSchedule = readSchedule;
