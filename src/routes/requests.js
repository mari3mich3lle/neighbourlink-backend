const express = require('express');
const router = express.Router();
const requestController = require('../controllers/requestController');
const { protect } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.post('/', protect, upload.array('images', 5), requestController.createRequest);
router.get('/', protect, requestController.getRequests);
router.get('/:id', protect, requestController.getRequestById);
router.put('/:id', protect, requestController.updateRequest);
router.delete('/:id', protect, requestController.deleteRequest);

module.exports = router;