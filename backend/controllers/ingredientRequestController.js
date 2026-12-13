
const mongoose = require('mongoose');
const IngredientRequest = require('../models/IngredientRequest');
const Ingredient = require('../models/Ingredient');
const AuditLog = require('../models/AuditLog');

// POST /api/ingredient-requests
async function createRequest(req, res) {
    try {
        const { name, unit, category } = req.body;

        if (typeof name !== 'string' || !name.trim()) {
            return res.status(400).json({
                message: 'Ingredient name is required',
            });
        }

        if (typeof unit !== 'string' || !unit.trim()) {
            return res.status(400).json({
                message: 'Ingredient unit is required',
            });
        }

        const request = await IngredientRequest.create({
            name: name.trim(),
            unit: unit.trim(),
            category: typeof category === 'string' ? category.trim() : undefined,
            requestedBy: req.userId,
        });

        return res.status(201).json(request);
    } catch (error) {
        console.error('Create ingredient request error:', error);
        return res.status(500).json({
            message: 'Failed to create ingredient request',
        });
    }
}

// GET /api/ingredient-requests
async function getRequests(req, res) {
    try {
        const requests = await IngredientRequest.find()
            .populate('requestedBy', 'name email')
            .populate('reviewedBy', 'name email')
            .sort({ createdAt: -1 });

        return res.status(200).json(requests);
    } catch (error) {
        console.error('Get ingredient requests error:', error);
        return res.status(500).json({
            message: 'Failed to retrieve ingredient requests',
        });
    }
}

// POST /api/ingredient-requests/:id/approve
async function approveRequest(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: 'Invalid request ID',
            });
        }

        const request = await IngredientRequest.findById(id);

        if (!request) {
            return res.status(404).json({
                message: 'Ingredient request not found',
            });
        }

        if (request.status !== 'pending') {
            return res.status(409).json({
                message: 'Request has already been reviewed',
            });
        }

        const ingredient = await Ingredient.create({
            name: request.name,
            unit: request.unit,
            category: request.category,
        });

        request.status = 'approved';
        request.reviewedBy = req.userId;
        request.reviewedAt = new Date();
        await request.save();

        await AuditLog.create({
            user: req.userId,
            action: 'request_approved',
        });

        return res.status(200).json({
            message: 'Ingredient request approved',
            request,
            ingredient,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: 'This ingredient already exists',
            });
        }

        console.error('Approve ingredient request error:', error);
        return res.status(500).json({
            message: 'Failed to approve ingredient request',
        });
    }
}

// POST /api/ingredient-requests/:id/reject
async function rejectRequest(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: 'Invalid request ID',
            });
        }

        const request = await IngredientRequest.findById(id);

        if (!request) {
            return res.status(404).json({
                message: 'Ingredient request not found',
            });
        }

        if (request.status !== 'pending') {
            return res.status(409).json({
                message: 'Request has already been reviewed',
            });
        }

        request.status = 'rejected';
        request.reviewedBy = req.userId;
        request.reviewedAt = new Date();
        await request.save();

        await AuditLog.create({
            user: req.userId,
            action: 'request_rejected',
        });

        return res.status(200).json({
            message: 'Ingredient request rejected',
            request,
        });
    } catch (error) {
        console.error('Reject ingredient request error:', error);
        return res.status(500).json({
            message: 'Failed to reject ingredient request',
        });
    }
}

module.exports = {
    createRequest,
    getRequests,
    approveRequest,
    rejectRequest,
};