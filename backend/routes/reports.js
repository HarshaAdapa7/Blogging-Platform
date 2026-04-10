const express = require('express');
const router = express.Router();
const { createReport } = require('../controllers/reports');
const { protect } = require('../middleware/auth');

router.post('/', protect, createReport);

module.exports = router;
