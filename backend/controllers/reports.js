const Report = require('../models/Report');

exports.createReport = async (req, res) => {
  const { targetType, targetId, reason } = req.body;
  try {
    const report = new Report({
      reporter: req.user._id,
      targetType,
      targetId,
      reason
    });
    const savedReport = await report.save();
    res.status(201).json(savedReport);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
