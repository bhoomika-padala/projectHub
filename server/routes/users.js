const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { verifyToken } = require('../services/auth');

// Middleware to verify JWT token
const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    if (!decoded) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    req.userId = decoded.userId;
    req.userRole = decoded.role;
    req.userEmail = decoded.email;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

// GET /api/users/me - Get current user profile
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (err) {
    console.error('Get user error:', err);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

// PUT /api/users/update - Update user profile
router.put('/update', authMiddleware, async (req, res) => {
  try {
    const { name, branch, year } = req.body;

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update allowed fields (not email, role, password)
    if (name) user.name = name.trim();
    if (branch) user.branch = branch.trim();
    if (year) user.year = parseInt(year);

    await user.save();

    // Return updated user without passwordHash
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      branch: user.branch,
      year: user.year
    };

    res.json(userResponse);
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// GET /api/users/faculty - Get all faculty users (coordinator only)
router.get('/faculty', authMiddleware, async (req, res) => {
  try {
    if (req.userRole !== 'coordinator') {
      return res.status(403).json({ error: 'Only coordinators can view faculty list' });
    }

    const faculty = await User.find({ role: 'faculty' })
      .select('_id name email branch')
      .sort({ name: 1 });

    res.json(faculty);
  } catch (err) {
    console.error('Get faculty error:', err);
    res.status(500).json({ error: 'Failed to get faculty list' });
  }
});
router.get('/all', authMiddleware, async (req, res) => {
  if (req.userRole !== 'coordinator') {
    return res.status(403).json({ error: 'Access denied' });
  }
  try {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    console.error('Get all users error:', err);
    res.status(500).json({ error: 'Failed to get users' });
  }
});
// GET /api/users/students - List students for teammate selection (any authenticated user)
router.get('/students', authMiddleware, async (req, res) => {
  try {
    const students = await User.find({ role: 'student' })
      .select('_id name email branch year')
      .sort({ name: 1 });

    res.json(students);
  } catch (err) {
    console.error('Get students error:', err);
    res.status(500).json({ error: 'Failed to get students list' });
  }
});
module.exports = router;
