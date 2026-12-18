const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const User = require('../models/User');
const { authMiddleware, requireRole, attachUser } = require('../middleware/auth');
const { generateJoinCode } = require('../services/milestoneService');
const Notification = require('../models/Notification');

// Helper: Create notification
async function createNotification(userId, message, type) {
  await Notification.create({ user: userId, message, type });
}

// Helper: Normalize technologies from array or comma-separated string
function parseTechnologies(value) {
  if (Array.isArray(value)) {
    return value.map(t => String(t).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(',').map(t => t.trim()).filter(Boolean);
  }
  return [];
}

// GET /api/teams - Get all teams (role-filtered)
router.get('/', authMiddleware, attachUser, async (req, res) => {
  try {
    let query = {};

    // Students see only their own team
    if (req.userRole === 'student') {
      query = { members: req.userId };
    }
    // Faculty see teams they guide
    else if (req.userRole === 'faculty') {
      query = { guide: req.userId };
    }
    // Coordinators see all teams
    else if (req.userRole === 'coordinator') {
      query = {};
    }

    const teams = await Team.find(query)
      .populate('members', 'name email branch year')
      .populate('guide', 'name email branch')
      .sort({ createdAt: -1 });

    res.json(teams);
  } catch (err) {
    console.error('Get teams error:', err);
    res.status(500).json({ error: 'Failed to get teams' });
  }
});

// POST /api/teams/create - Create a new team (students only)
router.post('/create', authMiddleware, requireRole('student'), async (req, res) => {
  try {
    const {
      name,
      branch,
      year,
      title,
      abstract,
      domain,
      problemStatement,
      objectives,
      technologies,
      repositoryLink,
      memberIds
    } = req.body;

    // Validate required fields
    if (!name || !branch || !year) {
      return res.status(400).json({ error: 'Team name, branch, and year are required' });
    }

    // Check if student is already in a team
    const existingTeam = await Team.findOne({ members: req.userId, status: { $ne: 'rejected' } });
    if (existingTeam) {
      return res.status(400).json({ error: 'You are already a member of a team' });
    }

    // Validate memberIds: dedupe, must exist, be students, not already in an active team
    let validatedMemberIds = [];
    if (memberIds && Array.isArray(memberIds) && memberIds.length > 0) {
      if (memberIds.length > 3) {
        return res.status(400).json({ error: 'Maximum 3 additional members (4 total including you)' });
      }

      const uniqueIds = [...new Set(memberIds.map(id => String(id).trim()).filter(Boolean))];

      for (const memberId of uniqueIds) {
        const member = await User.findById(memberId);
        if (!member) {
          return res.status(400).json({ error: `Member not found: ${memberId}` });
        }
        if (member.role !== 'student') {
          return res.status(400).json({ error: `Member ${member.name} is not a student` });
        }
        const memberActiveTeam = await Team.findOne({ members: memberId, status: { $in: ['pending', 'approved'] } });
        if (memberActiveTeam) {
          return res.status(400).json({ error: `${member.name} is already in an active team` });
        }
      }

      validatedMemberIds = uniqueIds;
    }

    // Create team
    const joinCode = generateJoinCode();
    const team = await Team.create({
      name: name.trim(),
      joinCode,
      branch: branch.trim(),
      year: parseInt(year),
      title: title?.trim(),
      abstract: abstract?.trim(),
      domain: domain?.trim(),
      problemStatement: problemStatement?.trim(),
      objectives: objectives?.trim(),
      technologies: technologies !== undefined ? parseTechnologies(technologies) : [],
      repositoryLink: repositoryLink?.trim(),
      members: [req.userId, ...validatedMemberIds],
      status: 'pending'
    });

    // Populate and return
    const populatedTeam = await Team.findById(team._id)
      .populate('members', 'name email branch year')
      .populate('guide', 'name email branch');

    res.status(201).json(populatedTeam);
  } catch (err) {
    console.error('Create team error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Join code conflict, please try again' });
    }
    res.status(500).json({ error: 'Failed to create team' });
  }
});

// POST /api/teams/join - Join team with join code
router.post('/join', authMiddleware, attachUser, requireRole('student'), async (req, res) => {
  try {
    const { joinCode } = req.body;

    if (!joinCode) {
      return res.status(400).json({ error: 'Join code is required' });
    }

    // Find team by join code
    const team = await Team.findOne({ joinCode: joinCode.toUpperCase() });
    if (!team) {
      return res.status(404).json({ error: 'Invalid join code' });
    }

    // Only pending teams can be joined
    if (team.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending teams can be joined' });
    }

    // Check if student is already in an active team
    const existingTeam = await Team.findOne({ members: req.userId, status: { $in: ['pending', 'approved'] } });
    if (existingTeam) {
      return res.status(400).json({ error: 'You are already a member of a team' });
    }

    // Check team capacity (optional, max 4)
    if (team.members.length >= 4) {
      return res.status(400).json({ error: 'Team is full (max 4 members)' });
    }

    // Add student to team
    team.members.push(req.userId);
    await team.save();

    // Notify team members
    for (const memberId of team.members) {
      if (memberId.toString() !== req.userId.toString()) {
        await createNotification(
          memberId,
          `${req.user.name} joined your team "${team.name}"`,
          'team_invite'
        );
      }
    }

    const populatedTeam = await Team.findById(team._id)
      .populate('members', 'name email branch year')
      .populate('guide', 'name email branch');

    res.json(populatedTeam);
  } catch (err) {
    console.error('Join team error:', err);
    res.status(500).json({ error: 'Failed to join team' });
  }
});

// PUT /api/teams/:id - Edit team fields (student member on pending team, or coordinator)
router.put('/:id', authMiddleware, attachUser, async (req, res) => {
  try {
    const {
      name,
      projectTitle,
      title,
      abstract,
      domain,
      problemStatement,
      objectives,
      technologies,
      repositoryLink
    } = req.body;

    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    const isCoordinator = req.userRole === 'coordinator';

    if (req.userRole === 'faculty') {
      return res.status(403).json({ error: 'Faculty cannot edit team details' });
    }

    if (!isMember && !isCoordinator) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Students can only edit their own team while it is still pending
    if (!isCoordinator && team.status !== 'pending') {
      return res.status(403).json({ error: 'Team can only be edited while pending' });
    }

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (trimmed.length < 2 || trimmed.length > 100) {
        return res.status(400).json({ error: 'Team name must be 2-100 characters' });
      }
      team.name = trimmed;
    }
    // Accept both 'title' and 'projectTitle' (schema field is 'title')
    if (title !== undefined || projectTitle !== undefined) {
      const value = title !== undefined ? title : projectTitle;
      team.title = value === null ? undefined : String(value).trim();
    }
    if (abstract !== undefined) {
      team.abstract = abstract === null ? undefined : String(abstract).trim();
    }
    if (domain !== undefined) {
      team.domain = domain === null ? undefined : String(domain).trim();
    }
    if (problemStatement !== undefined) {
      team.problemStatement = problemStatement === null ? undefined : String(problemStatement).trim();
    }
    if (objectives !== undefined) {
      team.objectives = objectives === null ? undefined : String(objectives).trim();
    }
    if (technologies !== undefined) {
      team.technologies = technologies === null ? [] : parseTechnologies(technologies);
    }
    if (repositoryLink !== undefined) {
      team.repositoryLink = repositoryLink === null ? undefined : String(repositoryLink).trim();
    }

    await team.save();

    const populatedTeam = await Team.findById(team._id)
      .populate('members', 'name email branch year')
      .populate('guide', 'name email branch');

    res.json(populatedTeam);
  } catch (err) {
    console.error('Update team error:', err);
    res.status(500).json({ error: 'Failed to update team' });
  }
});

// PUT /api/teams/:id/approve-reject - Approve or reject team (coordinators only)
router.put('/:id/approve-reject', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { action } = req.body; // 'approve' or 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'Action must be approve or reject' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    if (team.status !== 'pending') {
      return res.status(400).json({ error: 'Team has already been processed' });
    }

    team.status = action === 'approve' ? 'approved' : 'rejected';
    await team.save();

    // Notify team members
    for (const memberId of team.members) {
      await createNotification(
        memberId,
        `Your team "${team.name}" has been ${action}d`,
        'approval_update'
      );
    }

    const populatedTeam = await Team.findById(team._id)
      .populate('members', 'name email branch year')
      .populate('guide', 'name email branch');

    res.json(populatedTeam);
  } catch (err) {
    console.error('Approve/reject team error:', err);
    res.status(500).json({ error: 'Failed to update team' });
  }
});

// PUT /api/teams/:id/assign-guide - Assign guide to team (coordinators only)
router.put('/:id/assign-guide', authMiddleware, requireRole('coordinator'), async (req, res) => {
  try {
    const { guideId } = req.body;

    if (!guideId) {
      return res.status(400).json({ error: 'Guide ID is required' });
    }

    // Verify guide exists and is faculty
    const guide = await User.findById(guideId);
    if (!guide || guide.role !== 'faculty') {
      return res.status(400).json({ error: 'Invalid guide ID' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    if (team.status !== 'approved') {
      return res.status(400).json({ error: 'Can only assign guide to approved teams' });
    }

    team.guide = guideId;
    await team.save();

    // Notify guide
    await createNotification(
      guideId,
      `You have been assigned as guide for team "${team.name}"`,
      'team_invite'
    );

    // Notify team members
    for (const memberId of team.members) {
      await createNotification(
        memberId,
        `Faculty ${guide.name} has been assigned as your guide`,
        'approval_update'
      );
    }

    const populatedTeam = await Team.findById(team._id)
      .populate('members', 'name email branch year')
      .populate('guide', 'name email branch');

    res.json(populatedTeam);
  } catch (err) {
    console.error('Assign guide error:', err);
    res.status(500).json({ error: 'Failed to assign guide' });
  }
});

module.exports = router;