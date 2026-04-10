const express = require('express');
const router = express.Router();
const { getUsers, toggleBan, getReports, resolveReport } = require('../controllers/admin');
const { protect, admin } = require('../middleware/auth');

router.use(protect, admin); // Secure all admin routes

router.get('/users', getUsers);
router.put('/users/:id/ban', toggleBan);
router.get('/reports', getReports);
router.put('/reports/:id/resolve', resolveReport);

module.exports = router;
