const express = require('express');
const submitRouter = express.Router();
const userMiddleware = require('../middleware/userMiddleware');
const { createRateLimiter } = require('../middleware/security');
const { submitCode, runCode } = require('../controllers/userSubmission');

const executionLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    keyPrefix: 'exec',
    message: 'Too many code execution requests. Please wait a moment and try again.',
});

submitRouter.post('/submit/:id', userMiddleware, executionLimiter, submitCode);
submitRouter.post('/run/:id', userMiddleware, executionLimiter, runCode);

module.exports = submitRouter;
