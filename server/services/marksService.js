const { isValidObjectId } = require('mongoose');

// Validate that guide grades only assigned teams and kind:guide
function canGradeGuide(milestone, userId, userRole, assignedTeamIds = []) {
  if (userRole !== 'faculty') {
    return { valid: false, message: 'Only faculty can grade guide marks' };
  }
  if (milestone.kind !== 'guide') {
    return { valid: false, message: 'This milestone can only be graded as guide marks' };
  }
  if (!belongsToAssignedTeam(milestone, userId, userRole, assignedTeamIds)) {
    return { valid: false, message: 'You can only grade your assigned teams' };
  }
  return { valid: true };
}

// Validate that coordinator grades only kind:presentation
function canGradePresentation(milestone, userId, userRole) {
  if (userRole !== 'coordinator') {
    return { valid: false, message: 'Only coordinators can grade presentation marks' };
  }
  if (milestone.kind !== 'presentation') {
    return { valid: false, message: 'This milestone can only be graded as presentation marks' };
  }
  return { valid: true };
}

// Validate rubric: each criterion present, each score within bounds, total computed
function validateRubric(rubric, scores) {
  const errors = [];

  // Reject duplicate criteria in submitted scores
  const seen = new Set();
  for (const score of scores) {
    if (seen.has(score.criterion)) {
      errors.push(`Duplicate score submitted for criterion: ${score.criterion}`);
    }
    seen.add(score.criterion);
  }

  // Check all criteria are present in scores
  const missingCriteria = rubric.criteria.filter(criterion =>
    !scores.some(score => score.criterion === criterion.label)
  );

  if (missingCriteria.length > 0) {
    errors.push(`Missing scores for criteria: ${missingCriteria.map(c => c.label).join(', ')}`);
  }

  // Check each score is within bounds
  rubric.criteria.forEach(criterion => {
    const score = scores.find(s => s.criterion === criterion.label);
    if (!score) return;

    if (score.score < 0 || score.score > criterion.maxMarks) {
      errors.push(`Score for "${criterion.label}" must be between 0 and ${criterion.maxMarks}`);
    }
  });

  // Calculate total
  const total = scores.reduce((sum, score) => sum + score.score, 0);

  // Validate total is within rubric's totalMarks range
  if (total > rubric.totalMarks) {
    errors.push(`Total marks (${total}) cannot exceed rubric total (${rubric.totalMarks})`);
  }

  return {
    valid: errors.length === 0,
    total,
    errors
  };
}

// Calculate final mark: guide 50% + presentation 50%, max 100
function calculateFinalMark(guideScore, presentationScore) {
  return Math.round((guideScore.total * 0.5) + (presentationScore.total * 0.5));
}

// Helper function for team ownership check
function belongsToAssignedTeam(milestone, userId, userRole, assignedTeamIds) {
  if (userRole === 'coordinator') {
    return true;
  }
  if (userRole === 'faculty') {
    return assignedTeamIds.includes(milestone.team.toString());
  }
  return false;
}

// Validate score values helper
function validateScoreRange(score, maxMarks) {
  return score >= 0 && score <= maxMarks;
}

module.exports = {
  canGradeGuide,
  canGradePresentation,
  validateRubric,
  calculateFinalMark,
  belongsToAssignedTeam,
  validateScoreRange
};
