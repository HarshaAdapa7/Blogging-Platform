const User = require('../models/User');
const Report = require('../models/Report');
const Post = require('../models/Post');
const Comment = require('../models/Comment');

exports.getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleBan = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ message: 'Cannot ban another admin' });
    
    user.isBanned = !user.isBanned;
    await user.save();
    
    res.json({ message: `User has been ${user.isBanned ? 'banned' : 'unbanned'}`, isBanned: user.isBanned });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getReports = async (req, res) => {
  try {
    const reports = await Report.find({})
      .populate('reporter', 'username')
      .sort({ createdAt: -1 });
    res.json(reports);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.resolveReport = async (req, res) => {
  const { action } = req.body; // 'deleteContent' or 'dismiss'
  try {
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ message: 'Report not found' });
    
    if (action === 'deleteContent') {
      if (report.targetType === 'Post') {
        await Post.findByIdAndDelete(report.targetId);
      } else if (report.targetType === 'Comment') {
        await Comment.findByIdAndDelete(report.targetId);
      }
      report.status = 'resolved';
      report.details = 'Content was deleted by admin';
    } else {
      report.status = 'dismissed';
      report.details = 'Report was dismissed by admin';
    }
    
    await report.save();
    res.json(report);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
