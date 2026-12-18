const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const Milestone = require('../models/Milestone');
const Team = require('../models/Team');
const { authMiddleware, requireRole } = require('../middleware/auth');
const Notification = require('../models/Notification');

// Helper: Create notification
async function createNotification(userId, message, type) {
  await Notification.create({ user: userId, message, type });
}

// Helper: Notify team members and guide about a review update
async function notifyTeamReview(team, message, type = 'review_created') {
  for (const memberId of team.members || []) {
    await createNotification(memberId, message, type);
  }
  if (team.guide) {
    await createNotification(team.guide, message, type);
  }
}

// GET /api/reviews - Role-scoped review sessions
router.get('/', authMiddleware, async (req, res) => {
  try {
    let query = {};

    if (req.userRole === 'coordinator') {
      query = {};
    } else if (req.userRole === 'faculty') {
      const guidedTeams = await Team.find({ guide: req.userId }).select('_id');
      query = { team: { $in: guidedTeams.map(t => t._id) } };
    } else if (req.userRole === 'student') {
      const myTeams = await Team.find({ members: req.userId }).select('_id');
      query = { team: { $in: myTeams.map(t => t._id) } };
    }

    const reviews = await Review.find(query)
      .populate('team', 'name title branch year')
      .populate('milestone', 'title order status dueDate')
      .populate('template', 'name')
      .populate('createdBy', 'name email')
      .sort({ date: 1, time: 1 });

    res.json(reviews);
  } catch (err) {
    console.error('Get reviews error:', err);
    res.status(500).json({ error: 'Failed to get reviews' });
  }
});

// GET /api/reviews/upcoming - Upcoming review sessions for the student's team
router.get('/upcoming', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const team = await Team.findOne({ members: req.userId, status: 'approved' });
    if (!team) {
      return res.json([]);
    }

    const reviews = await Review.find({
      team: team._id,
      date: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) }
    })
      .populate('team', 'name title')
      .populate('milestone', 'title order status dueDate')
      .populate('createdBy', 'name email')
      .sort({ date: 1, time: 1 });

    res.json(reviews);
  } catch (err) {
    console.error('Get upcoming reviews error:', err);
    res.status(500).json({ error: 'Failed to get upcoming reviews' });
  }
});

// POST /api/reviews - Schedule a review for a specific team & milestone (coordinator only)
router.post('/', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { teamId, milestoneId, milestoneOrder, milestoneTitle, date, time, venue } = req.body;

    if (!teamId || !date || !time || !venue) {
      return res.status(400).json({ error: 'Required: teamId, date, time, venue' });
    }

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    if (team.status !== 'approved') {
      return res.status(400).json({ error: 'Reviews can only be scheduled for approved teams' });
    }

    let milestone = null;
    let resolvedOrder = milestoneOrder ? parseInt(milestoneOrder) : null;
    let resolvedTitle = milestoneTitle ? milestoneTitle.trim() : '';

    if (milestoneId) {
      milestone = await Milestone.findOne({ _id: milestoneId, team: teamId });
      if (!milestone) {
        return res.status(404).json({ error: 'Milestone not found for this team' });
      }
      resolvedOrder = milestone.order;
      resolvedTitle = resolvedTitle || milestone.title;
    }

    if (!resolvedOrder || !resolvedTitle) {
      return res.status(400).json({ error: 'Provide milestoneId or both milestoneOrder and milestoneTitle' });
    }

    const existing = await Review.findOne({ team: teamId, milestoneOrder: resolvedOrder });
    if (existing) {
      return res.status(400).json({ error: `A review already exists for ${team.name} M${resolvedOrder}` });
    }

    const review = await Review.create({
      team: teamId,
      milestone: milestone ? milestone._id : undefined,
      template: milestone ? milestone.template : undefined,
      milestoneOrder: resolvedOrder,
      milestoneTitle: resolvedTitle,
      date: new Date(date),
      time: time.trim(),
      venue: venue.trim(),
      createdBy: req.userId
    });

    // Fan out review schedule onto the matching milestone
    if (milestone) {
      milestone.reviewDate = new Date(date);
      milestone.reviewTime = time.trim();
      milestone.reviewVenue = venue.trim();
      await milestone.save();
    } else {
      await Milestone.updateOne(
        { team: teamId, order: resolvedOrder },
        { reviewDate: new Date(date), reviewTime: time.trim(), reviewVenue: venue.trim() }
      );
    }

    await notifyTeamReview(
      team,
      `Review scheduled for "${team.name}" (M${resolvedOrder}: ${resolvedTitle}) on ${new Date(date).toLocaleDateString()} at ${time.trim()} — ${venue.trim()}`
    );

    const populatedReview = await Review.findById(review._id)
      .populate('team', 'name title branch year')
      .populate('milestone', 'title order status dueDate')
      .populate('createdBy', 'name email');

    res.status(201).json(populatedReview);
  } catch (err) {
    console.error('Create review error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ error: 'A review already exists for this team and milestone' });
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

    // Sync updated schedule onto the matching milestone
    const milestoneFilter = review.milestone
      ? { _id: review.milestone }
      : { team: review.team, order: review.milestoneOrder };
    await Milestone.updateOne(milestoneFilter, {
      reviewDate: review.date,
      reviewTime: review.time,
      reviewVenue: review.venue
    });

    const team = await Team.findById(review.team);
    if (team) {
      await notifyTeamReview(
        team,
        `Review updated for "${team.name}" (M${review.milestoneOrder}: ${review.milestoneTitle}) — ${review.date.toLocaleDateString()} at ${review.time}, ${review.venue}`
      );
    }

    const populatedReview = await Review.findById(review._id)
      .populate('team', 'name title branch year')
      .populate('milestone', 'title order status dueDate')
      .populate('createdBy', 'name email');

    res.json(populatedReview);
  } catch (err) {
    console.error('Update review error:', err);
    res.status(500).json({ error: 'Failed to update review' });
  }
});

// DELETE /api/reviews/:id - Cancel/delete review session (coordinator only)
router.delete('/:id', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    const milestoneFilter = review.milestone
      ? { _id: review.milestone }
      : { team: review.team, order: review.milestoneOrder };
    await Milestone.updateOne(milestoneFilter, {
      $unset: { reviewDate: '', reviewTime: '', reviewVenue: '' }
    });

    await review.deleteOne();

    res.json({ message: 'Review deleted successfully' });
  } catch (err) {
    console.error('Delete review error:', err);
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

module.exports = router;