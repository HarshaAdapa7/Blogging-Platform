const Comment = require('../models/Comment');
const Post = require('../models/Post');
const { createAndEmitNotification } = require('./notifications');


exports.addComment = async (req, res) => {
  const { content, parentComment } = req.body;
  try {
    const identifier = req.params.postId;
    const isObjectId = identifier.match(/^[0-9a-fA-F]{24}$/);
    const query = isObjectId ? { _id: identifier } : { slug: identifier };
    
    const post = await Post.findOne(query);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = await Comment.create({
      content,
      author: req.user._id,
      post: post._id,
      parentComment: parentComment || null
    });
    
    const populated = await comment.populate('author', 'username avatar');
    
    // Broadcast live comment via WebSockets
    if (global.io) {
      global.io.to(`post_${post._id}`).emit('new_comment', populated);
    }
    
    // Notify the post author 
    // If it's a reply, ideally we notify the parent comment author, but we'll notify post author for simplicity if not fetching parent
    let recipientId = post.author;
    if (parentComment) {
      const parent = await Comment.findById(parentComment);
      if (parent) recipientId = parent.author;
    }

    await createAndEmitNotification({
      recipient: recipientId,
      sender: req.user._id,
      type: 'comment',
      post: post._id
    });

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};


exports.getCommentsForPost = async (req, res) => {
  try {
    const identifier = req.params.postId;
    const isObjectId = identifier.match(/^[0-9a-fA-F]{24}$/);
    const query = isObjectId ? { _id: identifier } : { slug: identifier };
    
    const post = await Post.findOne(query);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comments = await Comment.find({ post: post._id })
                                  .populate('author', 'username avatar')
                                  .sort({ createdAt: 1 });
    res.json(comments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleCommentLike = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    
    const userId = req.user._id;
    if (comment.likes.includes(userId)) {
      comment.likes.pull(userId);
    } else {
      comment.likes.push(userId);
      comment.dislikes.pull(userId);
    }
    await comment.save();
    res.json({ likes: comment.likes, dislikes: comment.dislikes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleCommentDislike = async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });
    
    const userId = req.user._id;
    if (comment.dislikes.includes(userId)) {
      comment.dislikes.pull(userId);
    } else {
      comment.dislikes.push(userId);
      comment.likes.pull(userId);
    }
    await comment.save();
    res.json({ likes: comment.likes, dislikes: comment.dislikes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
