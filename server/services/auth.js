const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';

// Create JWT token
function createToken(user) {
  const payload = {
    userId: user._id,
    email: user.email,
    role: user.role
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: '24h'
  });
}

// Verify JWT token
function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

// Hash password
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

// Compare password
async function comparePassword(password, hash) {
  return bcrypt.compare(password, hash);
}

// Role checking functions
function isStudent(userId, userRoles = []) {
  return userRoles.includes('student');
}

function isFaculty(userId, userRoles = []) {
  return userRoles.includes('faculty');
}

function isCoordinator(userId, userRoles = []) {
  return userRoles.includes('coordinator');
}

// Check if user can grade their own team
function canGradeMyTeam(userId, teamGuideId) {
  return userId.toString() === teamGuideId.toString();
}

// Check if user can assign guide to team
function canAssignGuide(userId, role) {
  // Only coordinators can assign guides
  return role === 'coordinator';
}

module.exports = {
  createToken,
  verifyToken,
  hashPassword,
  comparePassword,
  isStudent,
  isFaculty,
  isCoordinator,
  canGradeMyTeam
};
