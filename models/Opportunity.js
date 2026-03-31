const mongoose = require('mongoose');

const opportunitySchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true
  },
  company: {
    type: String,
    required: [true, 'Company is required'],
    trim: true
  },
  deadline: {
    type: Date,
    required: [true, 'Deadline is required']
  },
  branch: {
    type: String,
    required: [true, 'Branch is required'],
    enum: ['CSE', 'ECE', 'ME', 'CE', 'EEE', 'IT', 'All']
  },
  year: {
    type: String,
    required: [true, 'Year is required'],
    enum: ['1st', '2nd', '3rd', '4th', 'All']
  },
  interest: {
    type: Number,
    default: 0,
    min: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  companyId: {
    type: require('mongoose').Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  postedBy: {
    type: String,
    default: 'Platform'
  }
});

module.exports = mongoose.model('Opportunity', opportunitySchema);
