const express = require('express');
const router = express.Router();
const { registerUser, loginUser, getUserProfile, toggleFollow, toggleBookmark, forgotPassword, resetPassword, updateProfile, toggleCloseFriend, getNetwork, searchUsers, getSuggestedUsers, getUserById } = require('../controllers/auth');
const { protect } = require('../middleware/auth');

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/profile', protect, getUserProfile);
router.get('/network', protect, getNetwork);
router.put('/profile', protect, updateProfile);
router.put('/follow/:id', protect, toggleFollow);
router.put('/close-friend/:id', protect, toggleCloseFriend);
router.put('/bookmark/:postId', protect, toggleBookmark);
router.post('/forgotpassword', forgotPassword);
router.put('/resetpassword/:token', resetPassword);
router.get('/search-users', searchUsers);
router.get('/suggested-users', getSuggestedUsers);
router.get('/user/:id', getUserById);

module.exports = router;
