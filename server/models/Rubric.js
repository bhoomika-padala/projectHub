const mongoose = require('mongoose');

const rubricSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Rubric name is required'],
    trim: true,
    maxlength: [200, 'Rubric name cannot exceed 200 characters']
  },
  kind: {
    type: String,
    required: true,
    enum: ['guide', 'presentation']
  },
  criteria: [{
    label: {
      type: String,
      required: [true, 'Criterion label is required'],
      trim: true,
      maxlength: [200, 'Criterion label cannot exceed 200 characters']
    },
    maxMarks: {
      type: Number,
      required: [true, 'Max marks is required'],
      min: [1, 'Max marks must be at least 1']
    }
  }],
  totalMarks: {
    type: Number,
    required: [true, 'Total marks is required'],
    default: 100,
    min: [1, 'Total marks must be at least 1']
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Rubric', rubricSchema);
