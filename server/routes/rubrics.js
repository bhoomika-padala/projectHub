const express = require('express');
const router = express.Router();
const Rubric = require('../models/Rubric');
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

// GET /api/rubrics - Get all rubrics (coordinator: all, guide: read-only)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const rubrics = await Rubric.find().sort({ kind: 1, name: 1 });
    res.json(rubrics);
  } catch (err) {
    console.error('Get rubrics error:', err);
    res.status(500).json({ error: 'Failed to get rubrics' });
  }
});

// GET /api/rubrics/:id - Get single rubric
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const rubric = await Rubric.findById(req.params.id);
    if (!rubric) {
      return res.status(404).json({ error: 'Rubric not found' });
    }
    res.json(rubric);
  } catch (err) {
    console.error('Get rubric error:', err);
    res.status(500).json({ error: 'Failed to get rubric' });
  }
});

// POST /api/rubrics - Create new rubric (coordinator only)
router.post('/', authMiddleware, async (req, res) => {
  try {
    if (req.userRole !== 'coordinator') {
      return res.status(403).json({ error: 'Only coordinators can create rubrics' });
    }

    const { name, kind, criteria, totalMarks } = req.body;

    // Validate criteria totals 100
    const total = criteria.reduce((sum, c) => sum + c.maxMarks, 0);
    if (total !== 100) {
      return res.status(400).json({ error: 'Criteria maxMarks must total 100' });
    }

    const rubric = new Rubric({ name, kind, criteria, totalMarks: total });
    await rubric.save();
    res.status(201).json(rubric);
  } catch (err) {
    console.error('Create rubric error:', err);
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ error: 'Validation failed', details: messages });
    }
    res.status(500).json({ error: 'Failed to create rubric' });
  }
});

// PUT /api/rubrics/:id - Update rubric (coordinator only)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    if (req.userRole !== 'coordinator') {
      return res.status(403).json({ error: 'Only coordinators can update rubrics' });
    }

    const { name, kind, criteria, totalMarks } = req.body;

    // Validate criteria totals 100
    const total = criteria.reduce((sum, c) => sum + c.maxMarks, 0);
    if (total !== 100) {
      return res.status(400).json({ error: 'Criteria maxMarks must total 100' });
    }

    const rubric = await Rubric.findByIdAndUpdate(
      req.params.id,
      { name, kind, criteria, totalMarks: total },
      { new: true, runValidators: true }
    );

    if (!rubric) {
      return res.status(404).json({ error: 'Rubric not found' });
    }

    res.json(rubric);
  } catch (err) {
    console.error('Update rubric error:', err);
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ error: 'Validation failed', details: messages });
    }
    res.status(500).json({ error: 'Failed to update rubric' });
  }
});

// DELETE /api/rubrics/:id - Delete rubric (coordinator only)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    if (req.userRole !== 'coordinator') {
      return res.status(403).json({ error: 'Only coordinators can delete rubrics' });
    }

    const rubric = await Rubric.findByIdAndDelete(req.params.id);
    if (!rubric) {
      return res.status(404).json({ error: 'Rubric not found' });
    }

    res.json({ message: 'Rubric deleted' });
  } catch (err) {
    console.error('Delete rubric error:', err);
    res.status(500).json({ error: 'Failed to delete rubric' });
  }
});

module.exports = router;