
const AuditLog = require('../models/AuditLog');

// GET /api/audit-logs
async function getAuditLogs(req, res) {
    try {
        const logs = await AuditLog.find()
            .populate('user', 'name email')
            .sort({ createdAt: -1 });

        return res.status(200).json(logs);
    } catch (error) {
        console.error('Get audit logs error:', error);
        return res.status(500).json({
            message: 'Failed to retrieve audit logs',
        });
    }
}

module.exports = {
    getAuditLogs,
};