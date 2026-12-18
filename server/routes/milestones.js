const express = require('express');
const router = express.Router();
const MilestoneTemplate = require('../models/MilestoneTemplate');
const Milestone = require('../models/Milestone');
const Team = require('../models/Team');
const User = require('../models/User');
const { authMiddleware, requireRole, attachUser } = require('../middleware/auth');
const { canTransitionFrom, isSubmitForGrading } = require('../services/milestoneService');
const Notification = require('../models/Notification');

// Helper: Create notification
async function createNotification(userId, message, type) {
  await Notification.create({ user: userId, message, type });
}

// GET /api/milestones/templates - Get all active milestone templates
router.get('/templates', authMiddleware, async (req, res) => {
  try {
    const templates = await MilestoneTemplate.find({ isActive: true })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(templates);
  } catch (err) {
    console.error('Get templates error:', err);
    res.status(500).json({ error: 'Failed to get templates' });
  }
});

// POST /api/milestones/templates - Create milestone template (coordinator only)
router.post('/templates', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { name, milestones } = req.body;

    if (!name || !milestones || !Array.isArray(milestones)) {
      return res.status(400).json({ error: 'Template name and milestones array required' });
    }

    const template = await MilestoneTemplate.create({
      name: name.trim(),
      milestones,
      createdBy: req.userId
    });

    res.status(201).json(template);
  } catch (err) {
    console.error('Create template error:', err);
    res.status(500).json({ error: 'Failed to create template' });
  }
});

// GET /api/milestones/team/:teamId - Get milestones for a team
router.get('/team/:teamId', authMiddleware, attachUser, async (req, res) => {
  try {
    const { teamId } = req.params;

    // Check access
    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    // Verify access
    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isMember && !isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const milestones = await Milestone.find({ team: teamId })
      .populate('team', 'name')
      .sort({ order: 1 });

    res.json(milestones);
  } catch (err) {
    console.error('Get team milestones error:', err);
    res.status(500).json({ error: 'Failed to get milestones' });
  }
});

// POST /api/milestones/submit - Submit milestone (student only)
router.post('/submit', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const { teamId, title, order, dueDate, submissionLink } = req.body;

    if (!teamId || !title || !order || !dueDate || !submissionLink) {
      return res.status(400).json({ error: 'All fields required: teamId, title, order, dueDate, submissionLink' });
    }

    // Verify team membership
    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    if (!isMember) {
      return res.status(403).json({ error: 'You are not a member of this team' });
    }

    // Check if milestone already exists for this team/order
    const existingMilestone = await Milestone.findOne({ team: teamId, order: parseInt(order) });
    if (existingMilestone) {
      return res.status(400).json({ error: 'Milestone for this order already exists' });
    }

    // Create milestone with submitted status
    const milestone = await Milestone.create({
      team: teamId,
      title: title.trim(),
      order: parseInt(order),
      dueDate: new Date(dueDate),
      status: 'submitted',
      submissionLink: submissionLink.trim(),
      submittedAt: new Date()
    });

    // Notify guide if assigned
    if (team.guide) {
      await createNotification(
        team.guide,
        `Team "${team.name}" submitted milestone "${title}"`,
        'milestone_submission'
      );
    }

    // Notify coordinators
    const coordinators = await User.find({ role: 'coordinator' });
    for (const coord of coordinators) {
      await createNotification(
        coord._id,
        `Team "${team.name}" submitted milestone "${title}"`,
        'milestone_submission'
      );
    }

    const populatedMilestone = await Milestone.findById(milestone._id)
      .populate('team', 'name');

    res.status(201).json(populatedMilestone);
  } catch (err) {
    console.error('Submit milestone error:', err);
    res.status(500).json({ error: 'Failed to submit milestone' });
  }
});

// PUT /api/milestones/:id/approve-reject - Approve/reject milestone (guide/coordinator)
router.put('/:id/approve-reject', authMiddleware, requireRole('faculty', 'coordinator'), async (req, res) => {
  try {
    const { action } = req.body; // 'approve' or 'reject'
    const { feedback } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Action must be approve or reject' });
    }

    const milestone = await Milestone.findById(req.params.id).populate('team');
    if (!milestone) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    // Check permissions
    const team = milestone.team;
    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Only assigned guide or coordinator can approve/reject' });
    }

    // Validate status transition
    if (!canTransitionFrom(milestone.status, action === 'approve' ? 'approved' : 'rejected')) {
      return res.status(400).json({ error: `Cannot change status from ${milestone.status}` });
    }

    milestone.status = action === 'approve' ? 'approved' : 'rejected';
    await milestone.save();

    // Notify team members
    for (const memberId of team.members) {
      await createNotification(
        memberId,
        `Your milestone "${milestone.title}" has been ${action}d`,
        'approval_update'
      );
    }

    const populatedMilestone = await Milestone.findById(milestone._id)
      .populate('team', 'name');

    res.json(populatedMilestone);
  } catch (err) {
    console.error('Approve/reject milestone error:', err);
    res.status(500).json({ error: 'Failed to update milestone' });
  }
});

// PUT /api/milestones/:id/status - Update milestone status (student: in_progress, guide/coordinator: other)
router.put('/:id/status', authMiddleware, attachUser, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['not_started', 'in_progress', 'submitted', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const milestone = await Milestone.findById(req.params.id).populate('team');
    if (!milestone) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    // Check permissions
    const team = milestone.team;
    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isMember && !isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Validate transition
    if (!canTransitionFrom(milestone.status, status)) {
      return res.status(400).json({ error: `Cannot change status from ${milestone.status} to ${status}` });
    }

    milestone.status = status;
    await milestone.save();

    const populatedMilestone = await Milestone.findById(milestone._id)
      .populate('team', 'name');

    res.json(populatedMilestone);
  } catch (err) {
    console.error('Update milestone status error:', err);
    res.status(500).json({ error: 'Failed to update milestone status' });
  }
});

module.exports = router;
