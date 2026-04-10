const express = require('express');
const router = express.Router();
const { createPost, getPosts, getPostByIdOrSlug, toggleLike, updatePost, deletePost, clapPost, aiSuggest } = require('../controllers/posts');
const { protect } = require('../middleware/auth');

router.route('/ai-suggest').post(protect, aiSuggest);
router.route('/my/drafts').get(protect, require('../controllers/posts').getMyDrafts);
router.route('/').get(getPosts).post(protect, createPost);
router.route('/:id').get(getPostByIdOrSlug).put(protect, updatePost).delete(protect, deletePost);
router.route('/:id/like').put(protect, toggleLike);
router.route('/:id/clap').put(protect, clapPost);

module.exports = router;
