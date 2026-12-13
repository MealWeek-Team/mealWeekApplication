const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');

async function bootstrapAdmin() {
    const { DB_URL, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    if (!DB_URL || !ADMIN_NAME?.trim() || !ADMIN_EMAIL?.trim() || !ADMIN_PASSWORD) {
        throw new Error('DB_URL, ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be configured');
    }

    if (ADMIN_PASSWORD.length < 12) {
        throw new Error('ADMIN_PASSWORD must be at least 12 characters long');
    }

    await mongoose.connect(DB_URL);

    const email = ADMIN_EMAIL.trim().toLowerCase();
    let user = await User.findOne({ email });

    if (user?.googleId) {
        throw new Error('The configured admin email is linked to Google; use a separate local email');
    }

    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

    if (!user) {
        user = new User({
            name: ADMIN_NAME.trim(),
            email,
            passwordHash,
            authProvider: 'local',
            role: 'admin'
        });
    } else {
        user.name = ADMIN_NAME.trim();
        user.passwordHash = passwordHash;
        user.authProvider = 'local';
        user.role = 'admin';
    }

    await user.save();
    console.log(`Admin account ${email} is ready.`);
}

bootstrapAdmin()
    .catch((error) => {
        console.error('Admin bootstrap failed:', error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
