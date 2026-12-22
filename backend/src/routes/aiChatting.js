const express = require('express');
const aiRouter = express.Router();
const userMiddleware = require('../middleware/userMiddleware');
const { createRateLimiter } = require('../middleware/security');
const solveDoubt = require('../controllers/solveDoubt');

const aiLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    keyPrefix: 'ai',
    message: 'AI tutor rate limit reached. Please wait a few minutes before sending more messages.',
});

aiRouter.post('/chat', userMiddleware, aiLimiter, solveDoubt);

module.exports = aiRouter;
