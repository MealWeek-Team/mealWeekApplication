
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function signToken(user) {
    return jwt.sign(
        { userId: user._id.toString(), role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
    );
}

router.post('/register', async (req, res) => {
    try {
        const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
        const email = typeof req.body?.email === 'string'
            ? req.body.email.trim().toLowerCase()
            : '';
        const password = req.body?.password;
        if (
            !name || name.length > 100 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
            typeof password !== 'string' || password.length < 8 || password.length > 128
        ) {
            return res.status(400).json({
                message: 'Enter a valid name and email, and a password between 8 and 128 characters.'
            });
        }

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ message: 'User with this email already exists' });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const user = await User.create({
            name,
            email,
            passwordHash,
            authProvider: 'local'
        });

        return res.status(201).json({ token: signToken(user), user: user.toPublicJSON() });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ message: 'User with this email already exists' });
        }

        console.error('Registration error:', err);
        return res.status(500).json({ message: 'Registration failed' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body ?? {};
        if (typeof email !== 'string' || !email.trim() ||
            typeof password !== 'string' || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const user = await User.findOne({ email: email.toLowerCase().trim() });
        if (!user || !user.passwordHash) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        res.json({ token: signToken(user), user: user.toPublicJSON() });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/google', async (req, res) => {
    try {
        const { credential } = req.body;
        if (!credential) {
            return res.status(400).json({ message: 'Google credential is required' });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        if (!payload?.email || payload.email_verified !== true) {
            return res.status(401).json({
                message: 'A Google account with a verified email is required.'
            });
        }

        let user = await User.findOne({ email: payload.email.toLowerCase() });
        if (user?.googleId && user.googleId !== payload.sub) {
            return res.status(401).json({
                message: 'This Google account is not linked to the existing user.'
            });
        }

        if (!user) {
            user = await User.create({
                name: payload.name || payload.email.split('@')[0],
                email: payload.email.toLowerCase(),
                googleId: payload.sub,
                avatarUrl: payload.picture,
                authProvider: 'google'
            });
        } else if (!user.googleId) {
            user.googleId = payload.sub;
            user.avatarUrl = user.avatarUrl || payload.picture;
            await user.save();
        }

        res.json({ token: signToken(user), user: user.toPublicJSON() });
    } catch (err){
        console.error('Google auth error:', err);
        res.status(401).json({ message: err.message || 'Google authentication failed' })
    }
});

router.get('/me', requireAuth, async (req, res) => {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user: user.toPublicJSON() });
});

module.exports = router;
