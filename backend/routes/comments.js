const express = require('express');
const router = express.Router();
const { addComment, getCommentsForPost, toggleCommentLike, toggleCommentDislike } = require('../controllers/comments');
const { protect } = require('../middleware/auth');

router.route('/:postId').get(getCommentsForPost).post(protect, addComment);
router.route('/action/:commentId/like').put(protect, toggleCommentLike);
router.route('/action/:commentId/dislike').put(protect, toggleCommentDislike);

module.exports = router;
