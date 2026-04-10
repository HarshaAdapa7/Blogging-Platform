const Post = require('../models/Post');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { createAndEmitNotification } = require('./notifications');


// Simple helper for estimating reading time
const calculateReadingTime = (text) => {
  const wordsPerMinute = 200;
  const words = text.split(/\s+/).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
};

exports.createPost = async (req, res) => {
  const { title, content, tags, status, coverImage, images } = req.body;
  try {
    const post = new Post({
      title, content, author: req.user._id, tags, status: status || 'published', coverImage, images, readingTime: calculateReadingTime(content)
    });
    const createdPost = await post.save();
    res.status(201).json(createdPost);
  } catch (error) {
    console.error("CreatePost Error:", error);
    res.status(500).json({ message: error.message });
  }
};

exports.updatePost = async (req, res) => {
  const { title, content, tags, status, coverImage, images } = req.body;
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(401).json({ message: 'Not authorized to update this post' });
    }
    
    post.title = title || post.title;
    post.content = content || post.content;
    post.tags = tags || post.tags;
    post.status = status || post.status;
    post.coverImage = coverImage !== undefined ? coverImage : post.coverImage;
    post.images = images !== undefined ? images : post.images;
    post.readingTime = calculateReadingTime(post.content);
    
    const updatedPost = await post.save();
    res.json(updatedPost);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deletePost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (post.author.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(401).json({ message: 'Not authorized to delete this post' });
    }
    
    await post.deleteOne();
    res.json({ message: 'Post removed' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

exports.getPosts = async (req, res) => {
  try {
    let currentUserId = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      try {
        const token = req.headers.authorization.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallbacksecret123!');
        currentUserId = decoded.id;
      } catch (err) {}
    }

    const filterVisibility = (postsList) => {
      return postsList.filter(p => {
        if (p.visibility !== 'close_friends') return true;
        if (!currentUserId) return false;
        if (p.author._id.toString() === currentUserId.toString()) return true;
        if (p.author.closeFriends && p.author.closeFriends.some(id => id.toString() === currentUserId.toString())) return true;
        return false;
      });
    };

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Search and filtering
    const keyword = req.query.keyword ? {
      $or: [
        { title: { $regex: req.query.keyword, $options: 'i' } },
        { content: { $regex: req.query.keyword, $options: 'i' } }
      ]
    } : {};
    
    const tag = req.query.tag ? { tags: req.query.tag } : {};
    const statusQuery = { status: 'published' };
    
    if (req.query.sort === 'trending') {
      const posts = await Post.aggregate([
        { $match: { ...keyword, ...tag, ...statusQuery } },
        { $addFields: {
            likesCount: { $size: "$likes" },
            engagementScore: {
              $add: [
                "$views",
                { $multiply: [{ $size: "$likes" }, 3] },
                { $multiply: [{ $ifNull: ["$claps", 0] }, 1.5] }
              ]
            }
          }
        },
        { $sort: { engagementScore: -1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limit }
      ]);
      const populatedPosts = await Post.populate(posts, { path: 'author', select: 'username avatar closeFriends' });
      return res.json(filterVisibility(populatedPosts));
    }
    
    if (req.query.sort === 'recommended') {
      const posts = await Post.aggregate([
        { $match: { ...keyword, ...tag, ...statusQuery } },
        { $addFields: {
            engagementScore: {
              $add: [
                "$views",
                { $multiply: [{ $size: "$likes" }, 5] },
                { $multiply: [{ $ifNull: ["$claps", 0] }, 2] }
              ]
            }
          }
        },
        { $sort: { engagementScore: -1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limit }
      ]);
      const populatedPosts = await Post.populate(posts, { path: 'author', select: 'username avatar closeFriends' });
      return res.json(filterVisibility(populatedPosts));
    }

    const posts = await Post.find({ ...keyword, ...tag, ...statusQuery })
                            .sort({ createdAt: -1 })
                            .skip(skip)
                            .limit(limit)
                            .populate('author', 'username avatar closeFriends');
                            
    res.json(filterVisibility(posts));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getMyDrafts = async (req, res) => {
  try {
    const drafts = await Post.find({ author: req.user._id, status: 'draft' })
                             .populate('author', 'username avatar')
                             .sort({ createdAt: -1 });
    res.json(drafts);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getPostByIdOrSlug = async (req, res) => {
  try {
    const identifier = req.params.id;
    // Check if valid ObjectId, otherwise treat as slug
    const isObjectId = identifier.match(/^[0-9a-fA-F]{24}$/);
    const query = isObjectId ? { _id: identifier } : { slug: identifier };
    
    const post = await Post.findOne(query).populate('author', 'username avatar bio');
    if (!post) return res.status(404).json({ message: 'Post not found' });
    
    // Increment view count
    post.views += 1;
    await post.save({ validateBeforeSave: false }); // skip pre-save hooks so slug doesn't change
    
    res.json(post);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.toggleLike = async (req, res) => {
  try {
    const identifier = req.params.id;
    const isObjectId = identifier.match(/^[0-9a-fA-F]{24}$/);
    const query = isObjectId ? { _id: identifier } : { slug: identifier };
    
    const post = await Post.findOne(query);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    
    const userId = req.user._id;
    let didLike = false;
    
    if (post.likes.includes(userId)) {
      post.likes.pull(userId);
    } else {
      post.likes.push(userId);
      didLike = true;
    }
    
    await post.save({ validateBeforeSave: false });
    
    if (didLike) {
      await createAndEmitNotification({
        recipient: post.author,
        sender: userId,
        type: 'like',
        post: post._id
      });
    }
    
    res.json({ likes: post.likes });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.clapPost = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    post.claps = (post.claps || 0) + 1;

    // Track array limits ideally, but simple for now
    const existingClap = post.clappedBy.find(c => c.user.toString() === req.user._id.toString());
    if (existingClap) {
      existingClap.count += 1;
    } else {
      post.clappedBy.push({ user: req.user._id, count: 1 });
    }

    await post.save({ validateBeforeSave: false });
    
    // Notify periodically or on first clap? We'll just notify on 10 claps threshold or simple
    if ((post.claps % 10) === 0) {
      await createAndEmitNotification({
        recipient: post.author,
        sender: req.user._id,
        type: 'like', // we map clap to like icon in frontend
        post: post._id
      });
    }

    res.json({ claps: post.claps, clappedBy: post.clappedBy });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.aiSuggest = async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ message: "Content is required" });

    // In a production environment, this would call OpenAI or Gemini API
    // Example: fetch('https://api.openai.com/v1/chat/completions', { ... })
    // For this implementation without an attached key, we'll implement a robust deterministic algorithm mimicking AI matching.
    
    const text = content.replace(/<[^>]+>/g, '');
    const words = text.toLowerCase().match(/\b(\w+)\b/g) || [];
    
    const frequency = {};
    words.forEach(w => {
      if (w.length > 4) frequency[w] = (frequency[w] || 0) + 1;
    });
    
    let sortedWords = Object.keys(frequency).sort((a,b) => frequency[b] - frequency[a]).slice(0, 5);
    if (sortedWords.length === 0) sortedWords = ['coding', 'tech', 'software'];
    
    const suggestedTitle = `The Ultimate Guide to ${sortedWords[0] ? sortedWords[0].charAt(0).toUpperCase() + sortedWords[0].slice(1) : 'Technology'}`;
    const tags = sortedWords;

    // Simulate AI generation delay
    setTimeout(() => {
      res.json({ suggestedTitle, tags, summary: text.substring(0, 150) + '...' });
    }, 1500);
    
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

