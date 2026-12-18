const { isValidObjectId } = require('mongoose');

// Milestone status transitions
const STATUS_FLOW = {
  not_started: ['in_progress'],
  in_progress: ['submitted'],
  submitted: ['approved', 'rejected'],
  approved: [], // No further transitions from approved
  rejected: ['submitted'] // Can be resubmitted
};

// Validate status transition
function canTransitionFrom(currentStatus, newStatus) {
  const validTransitions = STATUS_FLOW[currentStatus] || [];
  return validTransitions.includes(newStatus);
}

// Validate submission state for grading
function isSubmitForGrading(milestone) {
  const validStates = ['submitted'];
  return validStates.includes(milestone.status);
}

// Validate milestone belongs to user's assigned team
function belongsToAssignedTeam(milestone, userId, userRole, assignedTeamIds = []) {
  if (userRole === 'coordinator') {
    return true; // Coordinators can grade all submitted milestones
  }
  if (userRole === 'faculty') {
    return assignedTeamIds.includes(milestone.team.toString());
  }
  return false;
}

// Validate milestone type for grading
function isValidGradeType(milestone, userRole, gradeKind) {
  if (userRole === 'coordinator') {
    return gradeKind === 'presentation';
  }
  if (userRole === 'faculty') {
    return gradeKind === 'guide';
  }
  return false;
}

// Generate join code
function generateJoinCode() {
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  const timestampPart = Date.now().toString(36).substring(2, 6).toUpperCase();
  return `${randomPart}${timestampPart}`;
}

module.exports = {
  canTransitionFrom,
  isSubmitForGrading,
  belongsToAssignedTeam,
  isValidGradeType,
  generateJoinCode
};
