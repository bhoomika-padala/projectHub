const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { hashPassword, comparePassword, createToken } = require('../services/auth');

// POST /api/auth/register - Public registration (creates student only)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, branch, year } = req.body;

    // Validate required fields
    if (!name || !email || !password || !branch || !year) {
      return res.status(400).json({ error: 'All fields are required: name, email, password, branch, year' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user (public registration only creates students)
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase(),
      passwordHash,
      role: 'student',
      branch: branch.trim(),
      year: parseInt(year)
    });

    // Generate token
    const token = createToken(user);

    // Return user without passwordHash
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      branch: user.branch,
      year: user.year
    };

    res.status(201).json({ user: userResponse, token });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isValid = await comparePassword(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate token
    const token = createToken(user);

    // Return user without passwordHash
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      branch: user.branch,
      year: user.year
    };

    res.json({ user: userResponse, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

module.exports = router;
