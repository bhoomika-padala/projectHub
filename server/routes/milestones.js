const express = require('express');
const router = express.Router();
const MilestoneTemplate = require('../models/MilestoneTemplate');
const Milestone = require('../models/Milestone');
const Team = require('../models/Team');
const User = require('../models/User');
const { authMiddleware, requireRole, attachUser } = require('../middleware/auth');
const { canTransitionFrom } = require('../services/milestoneService');
const Notification = require('../models/Notification');

// Helper: Create notification
async function createNotification(userId, message, type) {
  await Notification.create({ user: userId, message, type });
}

// GET /api/milestones/templates - Active templates (coordinators can pass ?all=true)
router.get('/templates', authMiddleware, async (req, res) => {
  try {
    const showAll = req.query.all === 'true' && req.userRole === 'coordinator';
    const filter = showAll ? {} : { isActive: true };

    const templates = await MilestoneTemplate.find(filter)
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

    if (!name || !milestones || !Array.isArray(milestones) || milestones.length === 0) {
      return res.status(400).json({ error: 'Template name and non-empty milestones array required' });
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

// PUT /api/milestones/templates/:id - Edit template (coordinator only)
router.put('/templates/:id', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { name, milestones, isActive } = req.body;

    const template = await MilestoneTemplate.findById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    if (name !== undefined) {
      template.name = String(name).trim();
    }
    if (milestones !== undefined) {
      if (!Array.isArray(milestones) || milestones.length === 0) {
        return res.status(400).json({ error: 'Milestones must be a non-empty array' });
      }
      template.milestones = milestones;
    }
    if (isActive !== undefined) {
      template.isActive = Boolean(isActive);
    }

    await template.save();
    res.json(template);
  } catch (err) {
    console.error('Update template error:', err);
    res.status(500).json({ error: 'Failed to update template' });
  }
});

// PATCH /api/milestones/templates/:id/toggle - Activate/deactivate template (coordinator only)
router.patch('/templates/:id/toggle', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const template = await MilestoneTemplate.findById(req.params.id);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }

    template.isActive = !template.isActive;
    await template.save();

    res.json(template);
  } catch (err) {
    console.error('Toggle template error:', err);
    res.status(500).json({ error: 'Failed to toggle template status' });
  }
});

// POST /api/milestones/apply-template - Generate team milestones from a template (coordinator only)
router.post('/apply-template', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { teamId, templateId } = req.body;

    if (!teamId || !templateId) {
      return res.status(400).json({ error: 'teamId and templateId are required' });
    }

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }
    if (team.status !== 'approved') {
      return res.status(400).json({ error: 'Can only apply templates to approved teams' });
    }

    const template = await MilestoneTemplate.findById(templateId);
    if (!template) {
      return res.status(404).json({ error: 'Template not found' });
    }
    if (!template.isActive) {
      return res.status(400).json({ error: 'Cannot apply an inactive template' });
    }

    const existing = await Milestone.find({ team: teamId }).select('order');
    const existingOrders = new Set(existing.map(m => m.order));

    const toCreate = template.milestones
      .filter(m => !existingOrders.has(m.order))
      .sort((a, b) => a.order - b.order)
      .map(m => ({
        team: teamId,
        template: template._id,
        title: m.title.trim(),
        order: m.order,
        dueDate: new Date(m.defaultDueDate),
        status: 'not_started'
      }));

    if (toCreate.length === 0) {
      return res.status(400).json({ error: 'All milestones from this template already exist for the team' });
    }

    const created = await Milestone.insertMany(toCreate);

    for (const memberId of team.members) {
      await createNotification(
        memberId,
        `${created.length} milestone(s) from "${template.name}" have been assigned to your team`,
        'approval_update'
      );
    }

    if (team.guide) {
      await createNotification(
        team.guide,
        `${created.length} milestone(s) from "${template.name}" have been assigned to team "${team.name}"`,
        'approval_update'
      );
    }

    const allMilestones = await Milestone.find({ team: teamId })
      .populate('team', 'name')
      .sort({ order: 1 });

    res.status(201).json(allMilestones);
  } catch (err) {
    console.error('Apply template error:', err);
    res.status(500).json({ error: 'Failed to apply template' });
  }
});

// GET /api/milestones/team/:teamId - Get milestones for a team
router.get('/team/:teamId', authMiddleware, attachUser, async (req, res) => {
  try {
    const { teamId } = req.params;

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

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

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    if (!isMember) {
      return res.status(403).json({ error: 'You are not a member of this team' });
    }

    if (team.status !== 'approved') {
      return res.status(400).json({ error: 'Team must be approved before milestones can be submitted' });
    }

    const existingMilestone = await Milestone.findOne({ team: teamId, order: parseInt(order) });
    if (existingMilestone) {
      return res.status(400).json({ error: 'Milestone for this order already exists' });
    }

    const milestone = await Milestone.create({
      team: teamId,
      title: title.trim(),
      order: parseInt(order),
      dueDate: new Date(dueDate),
      status: 'submitted',
      submissionLink: submissionLink.trim(),
      submittedAt: new Date()
    });

    if (team.guide) {
      await createNotification(
        team.guide,
        `Team "${team.name}" submitted milestone "${title}"`,
        'milestone_submission'
      );
    }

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
    const { action } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Action must be approve or reject' });
    }

    const milestone = await Milestone.findById(req.params.id).populate('team');
    if (!milestone) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    const team = milestone.team;
    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Only assigned guide or coordinator can approve/reject' });
    }

    if (!canTransitionFrom(milestone.status, action === 'approve' ? 'approved' : 'rejected')) {
      return res.status(400).json({ error: `Cannot change status from ${milestone.status}` });
    }

    milestone.status = action === 'approve' ? 'approved' : 'rejected';
    await milestone.save();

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

// PUT /api/milestones/:id/status - Update milestone status (student: in_progress/submitted, guide/coordinator: other)
router.put('/:id/status', authMiddleware, attachUser, async (req, res) => {
  try {
    const { status, submissionLink } = req.body;

    if (!['not_started', 'in_progress', 'submitted', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const milestone = await Milestone.findById(req.params.id).populate('team');
    if (!milestone) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    const team = milestone.team;
    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isMember && !isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (req.userRole === 'student') {
      if (!isMember) {
        return res.status(403).json({ error: 'Access denied' });
      }
      if (['approved', 'rejected'].includes(status)) {
        return res.status(403).json({ error: 'Only the assigned guide or coordinator can approve or reject milestones' });
      }
      if (!['in_progress', 'submitted'].includes(status)) {
        return res.status(403).json({ error: 'Students can only set status to in_progress or submitted' });
      }
      if (team.status !== 'approved') {
        return res.status(403).json({ error: 'Team must be approved before updating milestone status' });
      }
    }

    if (req.userRole === 'faculty' && !isGuide) {
      if (['approved', 'rejected'].includes(status)) {
        return res.status(403).json({ error: 'Only the assigned guide or coordinator can approve or reject milestones' });
      }
    }

    if (!canTransitionFrom(milestone.status, status)) {
      return res.status(400).json({ error: `Cannot change status from ${milestone.status} to ${status}` });
    }

    milestone.status = status;
    if (status === 'submitted') {
      if (submissionLink) {
        milestone.submissionLink = String(submissionLink).trim();
      }
      milestone.submittedAt = new Date();
    }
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