const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Team name is required'],
    trim: true,
    minlength: [2, 'Team name must be at least 2 characters'],
    maxlength: [100, 'Team name cannot exceed 100 characters']
  },
  joinCode: {
    type: String,
    required: [true, 'Join code is required'],
    unique: true,
    trim: true,
    uppercase: true
  },
  branch: {
    type: String,
    required: [true, 'Branch is required'],
    trim: true
  },
  year: {
    type: Number,
    required: [true, 'Year is required'],
    min: [1, 'Year must be at least 1'],
    max: [5, 'Year must be at most 5']
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'At least one member is required']
  }],
  guide: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  status: {
    type: String,
    required: true,
    default: 'pending',
    enum: ['pending', 'approved', 'rejected']
  },
  title: {
    type: String,
    trim: true
  },
  abstract: {
    type: String,
    trim: true
  },
  domain: {
    type: String,
    trim: true
  },
  problemStatement: {
    type: String,
    trim: true
  },
  objectives: {
    type: String,
    trim: true
  },
  technologies: [{
    type: String,
    trim: true
  }],
  repositoryLink: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Team', teamSchema);
