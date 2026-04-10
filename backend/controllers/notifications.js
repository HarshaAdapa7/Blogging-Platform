const Notification = require('../models/Notification');

exports.getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('sender', 'username avatar')
      .populate('post', 'title')
      .sort({ createdAt: -1 })
      .limit(30);
    res.json(notifications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).json({ message: 'Notification not found' });
    if (notification.recipient.toString() !== req.user._id.toString()) return res.status(401).json({ message: 'Not authorized' });

    notification.isRead = true;
    await notification.save();
    res.json(notification);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany({ recipient: req.user._id, isRead: false }, { isRead: true });
    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createAndEmitNotification = async ({ recipient, sender, type, post }) => {
  try {
    if (recipient.toString() === sender.toString()) return; // Don't notify yourself
    
    const notification = await Notification.create({
      recipient,
      sender,
      type,
      post
    });
    
    const populated = await notification.populate([
      { path: 'sender', select: 'username avatar' },
      { path: 'post', select: 'title slug' }
    ]);

    // Emit live to user
    if (global.io && global.userSockets) {
      const socketId = global.userSockets.get(recipient.toString());
      if (socketId) {
        global.io.to(socketId).emit('notification', populated);
      }
    }
  } catch (err) {
    console.error('Error creating notification:', err);
  }
};
