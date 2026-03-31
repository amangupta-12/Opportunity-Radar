const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { generateToken } = require('../middleware/authMiddleware');

// POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, role, companyName } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({ success: false, message: 'Name, email, password and role are required.' });
        }
        if (!['student', 'company'].includes(role)) {
            return res.status(400).json({ success: false, message: 'Role must be student or company.' });
        }
        if (role === 'company' && !companyName) {
            return res.status(400).json({ success: false, message: 'Company name is required for company accounts.' });
        }

        const existing = await User.findOne({ email });
        if (existing) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }

        const user = new User({ name, email, password, role, companyName: companyName || null });
        await user.save();

        const token = generateToken({
            id: user._id,
            name: user.name,
            role: user.role,
            companyName: user.companyName
        });

        res.status(201).json({
            success: true,
            message: 'Account created successfully!',
            token,
            user: { id: user._id, name: user.name, role: user.role, companyName: user.companyName }
        });
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({ success: false, message: err.message });
        }
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Email and password are required.' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid email or password.' });
        }

        const token = generateToken({
            id: user._id,
            name: user.name,
            role: user.role,
            companyName: user.companyName
        });

        res.status(200).json({
            success: true,
            message: `Welcome back, ${user.name}!`,
            token,
            user: { id: user._id, name: user.name, role: user.role, companyName: user.companyName }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

module.exports = router;
