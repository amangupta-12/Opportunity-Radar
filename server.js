const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const opportunityRoutes = require('./routes/opportunityRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/opportunities', opportunityRoutes);

// Stats shorthand (also available at /api/opportunities/stats)
app.get('/api/stats', async (req, res) => {
    const Opportunity = require('./models/Opportunity');
    function getDaysRemaining(deadline) {
        const diff = new Date(deadline) - new Date();
        return Math.ceil(diff / (1000 * 60 * 60 * 24));
    }
    try {
        const all = await Opportunity.find();
        let active = 0, expiringSoon = 0, totalInterest = 0;
        all.forEach(opp => {
            const d = getDaysRemaining(opp.deadline);
            if (d >= 0) active++;
            if (d >= 0 && d <= 3) expiringSoon++;
            totalInterest += opp.interest;
        });
        res.status(200).json({ success: true, data: { total: all.length, active, expiringSoon, totalInterest } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error' });
    }
});

// ─── Frontend Routing ─────────────────────────────────────────────────────────
// Any non-API route serves the appropriate HTML page (SPA-style fallback)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── MongoDB + Seed ──────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opportunity-radar';

function daysFromNow(days) {
    const d = new Date('2026-02-27');
    d.setDate(d.getDate() + days);
    return d;
}

const SEED_DATA = [
    { title: 'Software Intern', company: 'Google', deadline: daysFromNow(-3), branch: 'CSE', year: '3rd', interest: 12, postedBy: 'Platform' },
    { title: 'Cloud Intern', company: 'Microsoft', deadline: daysFromNow(1), branch: 'CSE', year: '4th', interest: 8, postedBy: 'Platform' },
    { title: 'Data Analyst Intern', company: 'Amazon', deadline: daysFromNow(5), branch: 'IT', year: '3rd', interest: 6, postedBy: 'Platform' },
    { title: 'Graduate Trainee', company: 'TCS', deadline: daysFromNow(30), branch: 'All', year: 'All', interest: 3, postedBy: 'Platform' },
    { title: 'System Engineer', company: 'Infosys', deadline: daysFromNow(45), branch: 'ECE', year: '4th', interest: 2, postedBy: 'Platform' }
];

async function seedDatabase() {
    const Opportunity = require('./models/Opportunity');
    const count = await Opportunity.countDocuments();
    if (count === 0) {
        await Opportunity.insertMany(SEED_DATA);
        console.log('✅ Database seeded with 5 sample opportunities');
    } else {
        console.log(`ℹ️  Database already has ${count} opportunities – skipping seed`);
    }
}

mongoose
    .connect(MONGO_URI)
    .then(async () => {
        console.log('✅ Connected to MongoDB');
        await seedDatabase();
        app.listen(PORT, () => {
            console.log(`🚀 Opportunity Radar running at http://localhost:${PORT}`);
            console.log(`   Login page: http://localhost:${PORT}/login.html`);
        });
    })
    .catch(err => {
        console.error('❌ MongoDB connection failed:', err.message);
        process.exit(1);
    });
