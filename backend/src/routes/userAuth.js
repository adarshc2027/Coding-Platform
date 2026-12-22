const express = require('express');

const authRouter = express.Router();
const { register, login, demoLogin, logout, adminRegister, deleteProfile } = require('../controllers/userAuthent');
const userMiddleware = require('../middleware/userMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const { createRateLimiter } = require('../middleware/security');

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    keyPrefix: 'auth',
    message: 'Too many authentication attempts. Please try again in a few minutes.',
});

authRouter.post('/register', authLimiter, register);
authRouter.post('/login', authLimiter, login);
authRouter.post('/demo-login', authLimiter, demoLogin);
authRouter.post('/logout', userMiddleware, logout);
authRouter.post('/admin/register', adminMiddleware, adminRegister);
authRouter.delete('/deleteProfile', userMiddleware, deleteProfile);
authRouter.get('/check', userMiddleware, (req, res) => {
    const reply = {
        firstName: req.result.firstName,
        emailId: req.result.emailId,
        _id: req.result._id,
        role: req.result.role,
    };

    res.status(200).json({
        user: reply,
        message: 'Valid User',
    });
});

module.exports = authRouter;
