const express = require('express');
const router = express.Router();
const applicationController = require('../controllers/applicationController');
const { protect } = require('../middleware/auth');

router.post('/', protect, applicationController.createApplication);
router.get('/', protect, applicationController.getApplications);
router.put('/:id/accept', protect, applicationController.acceptApplication);
router.put('/:id/reject', protect, applicationController.rejectApplication);

module.exports = router;