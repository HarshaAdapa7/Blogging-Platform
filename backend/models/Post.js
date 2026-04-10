const mongoose = require('mongoose');
const slugify = require('slugify');

const postSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, unique: true },
  content: { type: String, required: true },
  status: { type: String, enum: ['draft', 'published'], default: 'published' },
  visibility: { type: String, enum: ['public', 'close_friends'], default: 'public' },
  coverImage: { type: String, default: '' },
  images: [{ type: String }],
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tags: [{ type: String, trim: true }],
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  claps: { type: Number, default: 0 },
  clappedBy: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, count: Number }],
  views: { type: Number, default: 0 },
  readingTime: { type: Number, default: 1 } // in minutes
}, { timestamps: true });

postSchema.pre('save', function () {
  if (this.isModified('title')) {
    const slugBase = slugify(this.title, { lower: true, strict: true });
    this.slug = `${slugBase}-${Math.random().toString(36).substring(2, 8)}`;
  }
});

module.exports = mongoose.model('Post', postSchema);
