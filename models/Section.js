const mongoose = require('mongoose');

const sectionSchema = new mongoose.Schema({
  slug: {
    type: String,
    required: [true, 'Slug is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  label: {
    type: String,
    required: [true, 'Label is required'],
    trim: true
  }
}, { timestamps: true });

module.exports = mongoose.model('Section', sectionSchema);
