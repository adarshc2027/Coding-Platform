const jwt = require('jsonwebtoken');
const User = require('../models/user');
const redisClient = require('../config/redis');

function extractToken(req) {
    if (req.cookies?.token) {
        return req.cookies.token;
    }
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    return null;
}

async function authenticateRequest(req) {
    const token = extractToken(req);
    if (!token) {
        const err = new Error('Authentication required');
        err.statusCode = 401;
        throw err;
    }

    let payload;
    try {
        payload = jwt.verify(token, process.env.JWT_KEY);
    } catch {
        const err = new Error('Invalid or expired session');
        err.statusCode = 401;
        throw err;
    }

    if (!payload?._id) {
        const err = new Error('Invalid token payload');
        err.statusCode = 401;
        throw err;
    }

    if (redisClient.isReady) {
        const isBlocked = await redisClient.exists(`token:${token}`);
        if (isBlocked) {
            const err = new Error('Session has been logged out');
            err.statusCode = 401;
            throw err;
        }
    }

    const user = await User.findById(payload._id).select('-password');
    if (!user) {
        const err = new Error('User account no longer exists');
        err.statusCode = 401;
        throw err;
    }

    return { user, payload, token };
}

const userMiddleware = async (req, res, next) => {
    try {
        const { user, token } = await authenticateRequest(req);
        req.result = user;
        req.authToken = token;
        next();
    } catch (err) {
        res.status(err.statusCode || 401).json({ message: err.message });
    }
};

module.exports = userMiddleware;
module.exports.authenticateRequest = authenticateRequest;
module.exports.extractToken = extractToken;
