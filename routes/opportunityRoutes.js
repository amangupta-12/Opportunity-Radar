const express = require('express');
const router = express.Router();
const Opportunity = require('../models/Opportunity');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

// Helper: compute days remaining from now
function getDaysRemaining(deadline) {
    const diff = new Date(deadline) - new Date();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// Enrich opportunity object with computed fields
function enrichOpportunity(opp) {
    const obj = opp.toObject ? opp.toObject() : { ...opp };
    const daysLeft = getDaysRemaining(obj.deadline);
    obj.daysLeft = daysLeft;
    obj.expired = daysLeft < 0;
    obj.closingSoon = daysLeft >= 0 && daysLeft <= 3;
    obj.trending = obj.interest > 5;
    return obj;
}

// ─── GET /api/opportunities ── public ───────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const opportunities = await Opportunity.find().sort({ createdAt: -1 });
        const enriched = opportunities.map(enrichOpportunity);
        res.status(200).json({ success: true, data: enriched });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

// ─── GET /api/opportunities/mine ── company only ────────────────────────────
router.get('/mine', verifyToken, requireRole('company'), async (req, res) => {
    try {
        const opportunities = await Opportunity.find({ companyId: req.user.id }).sort({ createdAt: -1 });
        const enriched = opportunities.map(enrichOpportunity);
        res.status(200).json({ success: true, data: enriched });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

// ─── GET /api/opportunities/stats ── public ─────────────────────────────────
router.get('/stats', async (req, res) => {
    try {
        const all = await Opportunity.find();
        let active = 0, expiringSoon = 0, totalInterest = 0;
        all.forEach(opp => {
            const daysLeft = getDaysRemaining(opp.deadline);
            if (daysLeft >= 0) active++;
            if (daysLeft >= 0 && daysLeft <= 3) expiringSoon++;
            totalInterest += opp.interest;
        });
        res.status(200).json({
            success: true,
            data: { total: all.length, active, expiringSoon, totalInterest }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

// ─── POST /api/opportunities ── company only ────────────────────────────────
router.post('/', verifyToken, requireRole('company'), async (req, res) => {
    try {
        const { title, company, deadline, branch, year } = req.body;
        if (!title || !company || !deadline || !branch || !year) {
            return res.status(400).json({ success: false, message: 'All fields are required.' });
        }
        const opportunity = new Opportunity({
            title,
            company,
            deadline,
            branch,
            year,
            companyId: req.user.id,
            postedBy: req.user.companyName || company
        });
        await opportunity.save();
        res.status(201).json({
            success: true,
            data: enrichOpportunity(opportunity),
            message: 'Opportunity posted successfully!'
        });
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({ success: false, message: err.message });
        }
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

// ─── PUT /api/opportunities/:id/interest ── public (student uses it) ────────
router.put('/:id/interest', async (req, res) => {
    try {
        const opportunity = await Opportunity.findByIdAndUpdate(
            req.params.id,
            { $inc: { interest: 1 } },
            { new: true, runValidators: true }
        );
        if (!opportunity) {
            return res.status(404).json({ success: false, message: 'Opportunity not found.' });
        }
        res.status(200).json({ success: true, data: enrichOpportunity(opportunity), message: 'Interest updated.' });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(400).json({ success: false, message: 'Invalid opportunity ID.' });
        }
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

// ─── DELETE /api/opportunities/:id ── company only (own listings) ───────────
router.delete('/:id', verifyToken, requireRole('company'), async (req, res) => {
    try {
        const opportunity = await Opportunity.findById(req.params.id);
        if (!opportunity) {
            return res.status(404).json({ success: false, message: 'Opportunity not found.' });
        }
        // Allow delete only if owner OR it's a seeded (no companyId) entry
        if (opportunity.companyId && opportunity.companyId.toString() !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only delete your own listings.' });
        }
        await opportunity.deleteOne();
        res.status(200).json({ success: true, message: 'Opportunity deleted successfully.' });
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(400).json({ success: false, message: 'Invalid opportunity ID.' });
        }
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
});

module.exports = router;
