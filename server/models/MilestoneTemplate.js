const mongoose = require('mongoose');

const milestoneTemplateSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Milestone template name is required'],
    trim: true,
    maxlength: [200, 'Template name cannot exceed 200 characters']
  },
  milestones: [{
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
    defaultDueDate: {
      type: Date,
      required: [true, 'Default due date is required']
    }
  }],
  isActive: {
    type: Boolean,
    required: true,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Sort milestones by order before saving
milestoneTemplateSchema.pre('save', function(next) {
  if (Array.isArray(this.milestones)) {
    this.milestones.sort((a, b) => a.order - b.order);
  }
  next();
});

module.exports = mongoose.model('MilestoneTemplate', milestoneTemplateSchema);