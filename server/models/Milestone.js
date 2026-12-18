const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema({
  team: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true
  },
  template: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MilestoneTemplate'
  },
  title: {
    type: String,
    required: [true, 'Milestone title is required'],
    trim: true,
    maxlength: [200, 'Milestone title cannot exceed 200 characters']
  },
  order: {
    type: Number,
    required: true,
    min: [1, 'Order must be at least 1']
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  status: {
    type: String,
    required: true,
    default: 'not_started',
    enum: ['not_started', 'in_progress', 'submitted', 'approved', 'rejected']
  },
  submissionLink: {
    type: String,
    trim: true
  },
  submittedAt: {
    type: Date
  },
  reviewDate: {
    type: Date
  },
  reviewTime: {
    type: String,
    trim: true
  },
  reviewVenue: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Milestone', milestoneSchema);
