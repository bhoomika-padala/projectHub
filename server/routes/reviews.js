const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const MilestoneTemplate = require('../models/MilestoneTemplate');
const Milestone = require('../models/Milestone');
const Team = require('../models/Team');
const User = require('../models/User');
const { authMiddleware, requireRole, attachUser } = require('../middleware/auth');
const Notification = require('../models/Notification');

// Helper: Create notification
async function createNotification(userId, message, type) {
  await Notification.create({ user: userId, message, type });
}

// GET /api/reviews - Get all review sessions (coordinators see all)
router.get('/', authMiddleware, async (req, res) => {
  try {
    let query = {};

    if (req.userRole === 'coordinator') {
      query = {};
    } else if (req.userRole === 'faculty') {
      // Faculty see reviews for templates they're associated with (via teams they guide)
      // For simplicity, allow faculty to see all reviews for now
      query = {};
    } else if (req.userRole === 'student') {
      // Students see reviews for their team's template
      const team = await Team.findOne({ members: req.userId, status: 'approved' });
      if (team) {
        const milestones = await Milestone.find({ team: team._id }).select('title order');
        // We'd need to map these to template reviews
        // For now, return empty
      }
      return res.json([]);
    }

    const reviews = await Review.find(query)
      .populate('template', 'name')
      .populate('createdBy', 'name email')
      .sort({ date: 1, time: 1 });

    res.json(reviews);
  } catch (err) {
    console.error('Get reviews error:', err);
    res.status(500).json({ error: 'Failed to get reviews' });
  }
});

// GET /api/reviews/template/:templateId - Get reviews for a specific template
router.get('/template/:templateId', authMiddleware, async (req, res) => {
  try {
    const { templateId } = req.params;

    const template = await MilestoneTemplate.findById(templateId);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    // Check access
    if (req.userRole === 'student') {
      const team = await Team.findOne({ members: req.userId, status: 'approved' });
      // Would need to check if team uses this template - skip for now
    }

    const reviews = await Review.find({ template: templateId })
      .populate('createdBy', 'name email')
      .sort({ milestoneOrder: 1 });

    res.json(reviews);
  } catch (err) {
    console.error('Get template reviews error:', err);
    res.status(500).json({ error: 'Failed to get template reviews' });
  }
});

// POST /api/reviews - Create review session (coordinator only)
router.post('/', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { templateId, milestoneOrder, milestoneTitle, date, time, venue } = req.body;

    if (!templateId || !milestoneOrder || !milestoneTitle || !date || !time || !venue) {
      return res.status(400).json({ error: 'All fields required: templateId, milestoneOrder, milestoneTitle, date, time, venue' });
    }

    const template = await MilestoneTemplate.findById(templateId);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    // Check if review already exists for this template and milestone order
    const existingReview = await Review.findOne({ template: templateId, milestoneOrder: parseInt(milestoneOrder) });
    if (existingReview) {
      return res.status(400).json({ error: 'Review for this milestone order already exists' });
    }

    const review = await Review.create({
      template: templateId,
      milestoneOrder: parseInt(milestoneOrder),
      milestoneTitle: milestoneTitle.trim(),
      date: new Date(date),
      time: time.trim(),
      venue: venue.trim(),
      createdBy: req.userId
    });

    // Notify coordinators
    const coordinators = await User.find({ role: 'coordinator' });
    for (const coord of coordinators) {
      if (coord._id.toString() !== req.userId.toString()) {
        await createNotification(
          coord._id,
          `Review session created for "${milestoneTitle}" on ${date} at ${time}`,
          'review_created'
        );
      }
    }

    // Notify faculty guides of teams using this template
    // This would require finding teams with milestones matching this template
    // Skip for now

    const populatedReview = await Review.findById(review._id)
      .populate('template', 'name')
      .populate('createdBy', 'name email');

    res.status(201).json(populatedReview);
  } catch (err) {
    console.error('Create review error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Review for this milestone order already exists' });
    }
    res.status(500).json({ error: 'Failed to create review' });
  }
});

// PUT /api/reviews/:id - Update review session (coordinator only)
router.put('/:id', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { milestoneTitle, date, time, venue } = req.body;

    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (milestoneTitle) review.milestoneTitle = milestoneTitle.trim();
    if (date) review.date = new Date(date);
    if (time) review.time = time.trim();
    if (venue) review.venue = venue.trim();

    await review.save();

    // Notify team members of affected teams (would need to find teams using this template/milestone)
    // Skip for now

    const populatedReview = await Review.findById(review._id)
      .populate('template', 'name')
      .populate('createdBy', 'name email');

    res.json(populatedReview);
  } catch (err) {
    console.error('Update review error:', err);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

// DELETE /api/reviews/:id - Delete review session (coordinator only)
router.delete('/:id', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    await review.deleteOne();

    res.json({ message: 'Review deleted successfully' });
  } catch (err) {
    console.error('Delete review error:', err);
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

// GET /api/reviews/upcoming - Get upcoming review sessions (for students)
router.get('/upcoming', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const team = await Team.findOne({ members: req.userId, status: 'approved' });
    if (!team) {
      return res.json([]);
    }

    // Get the team's milestones to find their template
    const milestones = await Milestone.find({ team: team._id }).sort({ order: 1 });

    // For simplicity, find reviews that match the milestone titles and orders
    // In a real system, we'd link reviews to milestones more directly
    const reviews = await Review.find({
      milestoneOrder: { $in: milestones.map(m => m.order) },
      date: { $gte: new Date() }
    })
      .populate('template', 'name')
      .populate('createdBy', 'name email')
      .sort({ date: 1, time: 1 });

    res.json(reviews);
  } catch (err) {
    console.error('Get upcoming reviews error:', err);
    res.status(500).json({ error: 'Failed to get upcoming reviews' });
  }
});

module.exports = router;