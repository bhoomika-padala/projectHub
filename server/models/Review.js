const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  template: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MilestoneTemplate',
    required: true
  },
  milestoneOrder: {
    type: Number,
    required: true,
    min: [1, 'Milestone order must be at least 1']
  },
  milestoneTitle: {
    type: String,
    required: true,
    trim: true,
    maxlength: [200, 'Milestone title cannot exceed 200 characters']
  },
  date: {
    type: Date,
    required: [true, 'Date is required']
  },
  time: {
    type: String,
    required: [true, 'Time is required'],
    trim: true
  },
  venue: {
    type: String,
    required: [true, 'Venue is required'],
    trim: true,
    maxlength: [300, 'Venue cannot exceed 300 characters']
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Compound unique index for (template, milestoneOrder)
reviewSchema.index({ template: 1, milestoneOrder: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
