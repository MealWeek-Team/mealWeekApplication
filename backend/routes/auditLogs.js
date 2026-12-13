
const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { getAuditLogs } = require('../controllers/auditLogController');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, getAuditLogs);

module.exports = router;