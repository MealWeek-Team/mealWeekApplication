
const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const {
    createRequest,
    getRequests,
    approveRequest,
    rejectRequest,
} = require('../controllers/ingredientRequestController');

const router = express.Router();

// Users can submit ingredient requests
router.post('/', requireAuth, createRequest);

// Admin-only request management
router.get('/', requireAuth, requireAdmin, getRequests);
router.post('/:id/approve', requireAuth, requireAdmin, approveRequest);
router.post('/:id/reject', requireAuth, requireAdmin, rejectRequest);

module.exports = router;