const mongoose = require('mongoose');

const timeEntrySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Project',
    required: true
  },
  client: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  description: {
    type: String,
    required: [true, 'Please add a description'],
    trim: true
  },
  hours: {
    type: Number,
    required: [true, 'Please add hours'],
    min: 0
  },
  date: {
    type: Date,
    required: [true, 'Please add a date'],
    default: Date.now
  },
  hourlyRate: {
    type: Number,
    default: 0
  },
  billable: {
    type: Boolean,
    default: true
  },
  invoiced: {
    type: Boolean,
    default: false
  },
  invoice: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Invoice'
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('TimeEntry', timeEntrySchema);

