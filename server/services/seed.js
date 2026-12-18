const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function seedUsers() {
  const coordinatorEmail = process.env.COORDINATOR_EMAIL || 'coordinator@institute.edu';
  const coordinatorPassword = process.env.COORDINATOR_PASSWORD || 'Coordinator@123';
  const facultyEmail = process.env.FACULTY_EMAIL || 'faculty@institute.edu';
  const facultyPassword = process.env.FACULTY_PASSWORD || 'Faculty@123';

  // Check if coordinator already exists
  let coordinator = await User.findOne({ email: coordinatorEmail });
  if (!coordinator) {
    const passwordHash = await bcrypt.hash(coordinatorPassword, 10);
    coordinator = await User.create({
      name: 'Coordinator',
      email: coordinatorEmail,
      passwordHash,
      role: 'coordinator',
      branch: 'All',
      year: 4
    });
    console.log('Created coordinator:', coordinator.email);
  } else {
    console.log('Coordinator already exists:', coordinator.email);
  }

  // Check if faculty already exists
  let faculty = await User.findOne({ email: facultyEmail });
  if (!faculty) {
    const passwordHash = await bcrypt.hash(facultyPassword, 10);
    faculty = await User.create({
      name: 'Faculty Guide',
      email: facultyEmail,
      passwordHash,
      role: 'faculty',
      branch: 'Computer Science',
      year: 4
    });
    console.log('Created faculty:', faculty.email);
  } else {
    console.log('Faculty already exists:', faculty.email);
  }

  // Check if second faculty already exists
  const faculty2Email = process.env.FACULTY2_EMAIL || 'faculty2@institute.edu';
  const faculty2Password = process.env.FACULTY2_PASSWORD || 'Faculty2@123';
  let faculty2 = await User.findOne({ email: faculty2Email });
  if (!faculty2) {
    const passwordHash = await bcrypt.hash(faculty2Password, 10);
    faculty2 = await User.create({
      name: 'Faculty Guide 2',
      email: faculty2Email,
      passwordHash,
      role: 'faculty',
      branch: 'Electronics',
      year: 4
    });
    console.log('Created faculty 2:', faculty2.email);
  } else {
    console.log('Faculty 2 already exists:', faculty2.email);
  }

  console.log('\n=== Seeded Users ===');
  console.log(`Coordinator: ${coordinatorEmail} / ${coordinatorPassword}`);
  console.log(`Faculty: ${facultyEmail} / ${facultyPassword}`);
  console.log(`Faculty 2: ${faculty2Email} / ${faculty2Password}`);
  console.log('\nNote: Public registration only creates students. Use these credentials to login as coordinator/faculty.');
}

module.exports = { seedUsers };
