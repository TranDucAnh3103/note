const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { protect } = require('../middlewares');

router.post('/models', protect, aiController.listModels);
router.post('/format', protect, aiController.formatText);
router.post('/summarize', protect, aiController.summarizeNote);
router.post('/summarize/apply', protect, aiController.saveSummary);
router.post('/suggest-metadata', protect, aiController.suggestMetadata);
router.post('/smart-capture', protect, aiController.smartCapture);
router.post('/smart-capture/save', protect, aiController.saveCapture);
router.get('/organize/history', protect, aiController.organizeHistory);
router.post('/organize/plan', protect, aiController.getOrganizePlan);
router.post('/organize/apply', protect, aiController.applyOrganizePlan);
router.post('/organize/undo', protect, aiController.undoOrganizePlan);
router.post('/assist', protect, aiController.assist);
router.post('/summarize-comments', protect, aiController.summarizeComments);
router.post('/chat', protect, aiController.chat);
router.post('/chat/confirm', protect, aiController.confirmChatProposal);
router.post('/search', protect, aiController.semanticSearch);

module.exports = router;
