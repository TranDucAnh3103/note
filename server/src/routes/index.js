const express = require('express');
const folderRoutes = require('./folderRoutes');
const noteRoutes = require('./noteRoutes');

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString(),
  });
});

const authRoutes = require('./authRoutes');
const aiRoutes = require('./aiRoutes');
const shareRoutes = require('./shareRoutes');
const publicShareRoutes = require('./publicShareRoutes');
const templateRoutes = require('./templateRoutes');
const notificationRoutes = require('./notificationRoutes');
const { protect } = require('../middlewares');

// Mount routes
router.use('/auth', authRoutes);
router.use('/public/shares', publicShareRoutes);
router.use('/folders', protect, folderRoutes);
router.use('/notes', protect, noteRoutes);
router.use('/shares', protect, shareRoutes);
router.use('/templates', protect, templateRoutes);
router.use('/notifications', protect, notificationRoutes);
router.use('/ai', protect, aiRoutes);

module.exports = router;
