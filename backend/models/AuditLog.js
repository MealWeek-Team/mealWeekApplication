
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        action: {
            type: String,
            required: true,
            enum: [
                'ingredient_created',
                'ingredient_updated',
                'ingredient_merged',
                'ingredient_deleted',
                'request_approved',
                'request_rejected',
            ],
        },
    },
    {
        timestamps: true,
        versionKey: false,
    }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);