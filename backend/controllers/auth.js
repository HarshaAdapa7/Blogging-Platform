const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { createAndEmitNotification } = require('./notifications');


const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'fallbacksecret123!', { expiresIn: '30d' });
};

exports.registerUser = async (req, res) => {
  const { username, email, password } = req.body;
  try {
    const userExists = await User.findOne({ $or: [{ email }, { username }] });
    if (userExists) return res.status(400).json({ message: 'User already exists' });

    const user = await User.create({ username, email, password });
    if (user) {
      res.status(201).json({
        _id: user.id, username: user.username, email: user.email, 
        token: generateToken(user._id)
      });
    } else {
      res.status(400).json({ message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.loginUser = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email });
    if (user && (await user.matchPassword(password))) {
      res.json({
        _id: user.id, username: user.username, email: user.email,
        bio: user.bio, avatar: user.avatar,
        followers: user.followers, following: user.following, bookmarks: user.bookmarks,
        token: generateToken(user._id)
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (user) {
      res.json({ 
        _id: user.id, username: user.username, email: user.email, 
        bio: user.bio, avatar: user.avatar,
        followers: user.followers, following: user.following, bookmarks: user.bookmarks, closeFriends: user.closeFriends
      });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (req.body.username && req.body.username !== user.username) {
      const existingUser = await User.findOne({ username: req.body.username });
      if (existingUser) return res.status(400).json({ message: 'Username is already taken' });
      user.username = req.body.username;
    }

    user.bio = req.body.bio !== undefined ? req.body.bio : user.bio;
    user.avatar = req.body.avatar !== undefined ? req.body.avatar : user.avatar;
    
    await user.save();

    res.json({ 
      _id: user.id, username: user.username, email: user.email, 
      bio: user.bio, avatar: user.avatar,
      followers: user.followers, following: user.following, bookmarks: user.bookmarks, closeFriends: user.closeFriends
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleFollow = async (req, res) => {
  try {
    const targetUserId = req.params.id;
    if (targetUserId === req.user._id.toString()) return res.status(400).json({ message: "You can't follow yourself" });

    const targetUser = await User.findById(targetUserId);
    const currentUser = await User.findById(req.user._id);

    if (!targetUser) return res.status(404).json({ message: 'User not found' });

    let startedFollowing = false;

    if (currentUser.following.includes(targetUserId)) {
      currentUser.following.pull(targetUserId);
      targetUser.followers.pull(currentUser._id);
    } else {
      currentUser.following.push(targetUserId);
      targetUser.followers.push(currentUser._id);
      startedFollowing = true;
    }

    await currentUser.save();
    await targetUser.save();
    
    if (startedFollowing) {
      await createAndEmitNotification({
        recipient: targetUserId,
        sender: currentUser._id,
        type: 'follow'
      });
    }

    res.json({ following: currentUser.following, followers: targetUser.followers });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleCloseFriend = async (req, res) => {
  try {
    const targetUserId = req.params.id;
    if (targetUserId === req.user._id.toString()) return res.status(400).json({ message: "You can't add yourself to close friends" });

    const currentUser = await User.findById(req.user._id);

    if (currentUser.closeFriends.includes(targetUserId)) {
      currentUser.closeFriends.pull(targetUserId);
    } else {
      currentUser.closeFriends.push(targetUserId);
    }

    await currentUser.save();
    
    res.json({ closeFriends: currentUser.closeFriends });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


exports.toggleBookmark = async (req, res) => {
  try {
    const postId = req.params.postId;
    const user = await User.findById(req.user._id);

    if (user.bookmarks.includes(postId)) {
      user.bookmarks.pull(postId);
    } else {
      user.bookmarks.push(postId);
    }

    await user.save();
    res.json({ bookmarks: user.bookmarks });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

exports.forgotPassword = async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email });
    if (!user) return res.status(404).json({ message: 'There is no user with that email' });

    const resetToken = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

    await user.save({ validateBeforeSave: false });

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const finalResetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    const message = `You are receiving this email because you requested a password reset. Please click on the following link or paste it into your browser to complete the process: \n\n ${finalResetUrl}`;

    try {
      await sendEmail({
        email: user.email,
        subject: 'Password reset token',
        message
      });
      res.status(200).json({ message: 'Email sent' });
    } catch (err) {
      console.log(err);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(500).json({ message: 'Email could not be sent' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getNetwork = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('followers', 'username avatar bio followers')
      .populate('following', 'username avatar bio followers');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ followers: user.followers, following: user.following });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const resetPasswordToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() }
    });

    if (!user) return res.status(400).json({ message: 'Invalid token' });

    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json({ message: 'Password reset successful' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.searchUsers = async (req, res) => {
  try {
    const keyword = req.query.keyword || '';
    if (!keyword.trim()) return res.json([]);
    const users = await User.find({
      username: { $regex: keyword, $options: 'i' }
    }).select('username avatar bio followers').limit(10);
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getSuggestedUsers = async (req, res) => {
  try {
    const users = await User.aggregate([
      { $project: { username: 1, avatar: 1, bio: 1, followersCount: { $size: { $ifNull: ["$followers", []] } } } },
      { $sort: { followersCount: -1 } },
      { $limit: 6 }
    ]);
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const userProfile = await User.findById(req.params.id)
      .select('-password -resetPasswordToken -resetPasswordExpire');
    if (!userProfile) return res.status(404).json({ message: 'User not found' });
    res.json(userProfile);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
