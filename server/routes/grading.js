const express = require('express');
const router = express.Router();
const Mark = require('../models/Mark');
const Milestone = require('../models/Milestone');
const Rubric = require('../models/Rubric');
const Team = require('../models/Team');
const { authMiddleware, requireRole, attachUser } = require('../middleware/auth');
const { isSubmitForGrading } = require('../services/milestoneService');
const { canGradeGuide, canGradePresentation, validateRubric, calculateFinalMark } = require('../services/marksService');
const Notification = require('../models/Notification');

// Helper: Create notification
async function createNotification(userId, message, type) {
  await Notification.create({ user: userId, message, type });
}

// POST /api/grading/submit - Submit grades (guide: faculty, presentation: coordinator)
router.post('/submit', authMiddleware, requireRole('faculty', 'coordinator'), async (req, res) => {
  try {
    const { milestoneId, kind, rubricId, scores, feedback } = req.body;

    if (!milestoneId || !kind || !rubricId || !scores || !Array.isArray(scores)) {
      return res.status(400).json({ error: 'All fields required: milestoneId, kind, rubricId, scores array' });
    }

    if (!['guide', 'presentation'].includes(kind)) {
      return res.status(400).json({ error: 'Kind must be guide or presentation' });
    }

    // Find milestone
    const milestone = await Milestone.findById(milestoneId).populate('team');
    if (!milestone) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    // Check if milestone is in submitted state (ready for grading)
    if (!isSubmitForGrading(milestone)) {
      return res.status(400).json({ error: 'Milestone is not in a state ready for grading' });
    }

    // Find rubric
    const rubric = await Rubric.findById(rubricId);
    if (!rubric) {
      return res.status(404).json({ error: 'Rubric not found' });
    }

    // Validate rubric kind matches grade kind
    if (rubric.kind !== kind) {
      return res.status(400).json({ error: `Rubric kind (${rubric.kind}) does not match grade kind (${kind})` });
    }

    // Validate grading permissions
    if (kind === 'guide') {
      // Faculty can only grade their assigned teams
      const team = await Team.findById(milestone.team._id);
      if (!team.guide || team.guide.toString() !== req.userId.toString()) {
        return res.status(403).json({ error: 'You can only grade your assigned teams' });
      }
    } else if (kind === 'presentation') {
      // Coordinator can grade any presentation
      if (req.userRole !== 'coordinator') {
        return res.status(403).json({ error: 'Only coordinators can grade presentation marks' });
      }
    }

    // Validate rubric scores
    const validation = validateRubric(rubric, scores);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Invalid scores', details: validation.errors });
    }

    // Check if mark already exists for this milestone and kind
    const existingMark = await Mark.findOne({ milestone: milestoneId, kind });
    if (existingMark) {
      return res.status(400).json({ error: `Mark for ${kind} already exists for this milestone` });
    }

    // Create mark
    const mark = await Mark.create({
      milestone: milestoneId,
      kind,
      rubric: rubricId,
      scores,
      total: validation.total,
      feedback: feedback?.trim(),
      gradedBy: req.userId
    });

    // Populate and return
    const populatedMark = await Mark.findById(mark._id)
      .populate('milestone', 'title order team')
      .populate('rubric', 'name kind criteria totalMarks')
      .populate('gradedBy', 'name email');

    // Notify team members
    const team = milestone.team;
    for (const memberId of team.members) {
      await createNotification(
        memberId,
        `${kind === 'guide' ? 'Guide' : 'Presentation'} marks posted for milestone "${milestone.title}"`,
        'marks_posted'
      );
    }

    // If both guide and presentation marks exist, we could calculate final
    const allMarks = await Mark.find({ milestone: milestoneId });
    if (allMarks.length === 2) {
      const guideMark = allMarks.find(m => m.kind === 'guide');
      const presentationMark = allMarks.find(m => m.kind === 'presentation');
      if (guideMark && presentationMark) {
        const finalMark = calculateFinalMark(guideMark, presentationMark);
        // Notify team members about final marks
        for (const memberId of team.members) {
          await createNotification(
            memberId,
            `Final marks calculated for milestone "${milestone.title}": ${finalMark}%`,
            'final_marks'
          );
        }
      }
    }

    res.status(201).json(populatedMark);
  } catch (err) {
    console.error('Submit grades error:', err);
    if (err.code === 11000) {
      return res.status(400).json({ error: 'Mark already exists for this milestone and kind' });
    }
    res.status(500).json({ error: 'Failed to submit grades' });
  }
});

// GET /api/grading/milestone/:milestoneId - Get all grades for a milestone
router.get('/milestone/:milestoneId', authMiddleware, async (req, res) => {
  try {
    const { milestoneId } = req.params;

    const milestone = await Milestone.findById(milestoneId).populate('team');
    if (!milestone) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    // Check access
    const team = milestone.team;
    const isMember = team.members.some(m => m.toString() === req.userId.toString());
    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isMember && !isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const marks = await Mark.find({ milestone: milestoneId })
      .populate('rubric', 'name kind criteria totalMarks')
      .populate('gradedBy', 'name email');

    res.json(marks);
  } catch (err) {
    console.error('Get milestone grades error:', err);
    res.status(500).json({ error: 'Failed to get grades' });
  }
});

// GET /api/grading/team/:teamId - Get all grades for a team (for guides/coordinators)
router.get('/team/:teamId', authMiddleware, requireRole('faculty', 'coordinator'), async (req, res) => {
  try {
    const { teamId } = req.params;

    // Verify access
    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const isGuide = team.guide && team.guide.toString() === req.userId.toString();
    const isCoordinator = req.userRole === 'coordinator';

    if (!isGuide && !isCoordinator) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const milestones = await Milestone.find({ team: teamId });
    const milestoneIds = milestones.map(m => m._id);

    const marks = await Mark.find({ milestone: { $in: milestoneIds } })
      .populate('milestone', 'title order')
      .populate('rubric', 'name kind criteria totalMarks')
      .populate('gradedBy', 'name email');

    // Group by milestone
    const marksByMilestone = {};
    marks.forEach(mark => {
      const milestoneId = mark.milestone._id.toString();
      if (!marksByMilestone[milestoneId]) {
        marksByMilestone[milestoneId] = {
          milestone: mark.milestone,
          guide: null,
          presentation: null
        };
      }
      marksByMilestone[milestoneId][mark.kind] = mark;
    });

    // Calculate final marks
    const result = Object.values(marksByMilestone).map(item => {
      if (item.guide && item.presentation) {
        item.finalMark = calculateFinalMark(item.guide, item.presentation);
      }
      return item;
    });

    res.json(result);
  } catch (err) {
    console.error('Get team grades error:', err);
    res.status(500).json({ error: 'Failed to get team grades' });
  }
});

module.exports = router;