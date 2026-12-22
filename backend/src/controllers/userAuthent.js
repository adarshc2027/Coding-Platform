const crypto = require('crypto');
const redisClient = require('../config/redis');
const User = require('../models/user');
const validate = require('../utils/validator');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const {
    getCookieOptions,
    getJwtMaxAgeMs,
    getJwtExpiresInSeconds,
} = require('../utils/cookies');
const { extractToken } = require('../middleware/userMiddleware');

function buildUserReply(user) {
    return {
        _id: user._id,
        firstName: user.firstName,
        emailId: user.emailId,
        role: user.role,
    };
}

function signAuthToken(user) {
    return jwt.sign(
        { _id: user._id, emailId: user.emailId, role: user.role },
        process.env.JWT_KEY,
        { expiresIn: getJwtExpiresInSeconds(), jwtid: crypto.randomUUID() }
    );
}

function setAuthCookie(res, req, token) {
    res.cookie('token', token, {
        ...getCookieOptions(req),
        maxAge: getJwtMaxAgeMs(),
    });
}

function getDemoUserConfig() {
    const enabled = process.env.DEMO_LOGIN_ENABLED !== 'false';
    const emailId = (process.env.DEMO_USER_EMAIL || 'demo@codingplatform.dev')
        .trim()
        .toLowerCase();
    const rawName = (process.env.DEMO_USER_FIRSTNAME || 'Demo User').trim();
    const firstName = rawName.length >= 3 ? rawName.slice(0, 20) : 'Demo User';

    return { enabled, emailId, firstName };
}

async function findOrCreateDemoUser({ emailId, firstName }) {
    const existing = await User.findOne({ emailId });
    if (existing) {
        return existing;
    }

    const rawPassword =
        process.env.DEMO_USER_PASSWORD || crypto.randomBytes(24).toString('hex');
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    try {
        return await User.create({
            firstName,
            emailId,
            password: hashedPassword,
            role: 'user',
        });
    } catch (err) {
        if (err.code === 11000) {
            return User.findOne({ emailId });
        }
        throw err;
    }
}

async function blacklistToken(token) {
    if (!token || !redisClient.isReady) return;
    const payload = jwt.decode(token);
    if (payload?.exp && payload.exp > Math.floor(Date.now() / 1000)) {
        await redisClient.set(`token:${token}`, 'Blocked');
        await redisClient.expireAt(`token:${token}`, payload.exp);
    }
}

const register = async (req, res) => {
    try {
        validate(req.body);

        const normalizedEmail = req.body.emailId.trim().toLowerCase();
        const existingUser = await User.findOne({ emailId: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({
                message: 'An account with this email already exists',
            });
        }

        const hashedPassword = await bcrypt.hash(req.body.password, 10);
        const userPayload = {
            firstName: req.body.firstName.trim(),
            emailId: normalizedEmail,
            password: hashedPassword,
            role: 'user',
        };
        if (typeof req.body.lastName === 'string' && req.body.lastName.trim()) {
            userPayload.lastName = req.body.lastName.trim();
        }
        if (req.body.age !== undefined) {
            userPayload.age = req.body.age;
        }

        const user = await User.create(userPayload);
        const token = signAuthToken(user);

        setAuthCookie(res, req, token);

        res.status(201).json({
            user: buildUserReply(user),
            message: 'Registered successfully',
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: 'An account with this email already exists',
            });
        }
        const status = err.name === 'ValidationError' || err.message ? 400 : 500;
        res.status(status).json({ message: err.message || 'Registration failed' });
    }
};

const login = async (req, res) => {
    try {
        const { emailId, password } = req.body || {};

        if (typeof emailId !== 'string' || typeof password !== 'string' || !emailId.trim() || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        const normalizedEmail = emailId.trim().toLowerCase();
        const user = await User.findOne({ emailId: normalizedEmail });

        if (!user) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const match = await bcrypt.compare(password, user.password);
        if (!match) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }

        const token = signAuthToken(user);

        setAuthCookie(res, req, token);

        res.status(200).json({
            user: buildUserReply(user),
            message: 'Logged in successfully',
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ message: 'Unable to sign in right now' });
    }
};

const demoLogin = async (req, res) => {
    try {
        const demoConfig = getDemoUserConfig();
        if (!demoConfig.enabled) {
            return res.status(403).json({ message: 'Demo login is disabled' });
        }

        const user = await findOrCreateDemoUser(demoConfig);
        if (!user) {
            return res.status(500).json({ message: 'Unable to initialize demo account' });
        }

        const token = signAuthToken(user);
        setAuthCookie(res, req, token);

        res.status(200).json({
            user: buildUserReply(user),
            message: 'Logged in as demo user',
        });
    } catch (err) {
        console.error('Demo login error:', err);
        res.status(500).json({ message: 'Unable to sign in with demo account right now' });
    }
};

const logout = async (req, res) => {
    try {
        const token = req.authToken || extractToken(req);
        await blacklistToken(token);

        res.clearCookie('token', getCookieOptions(req));
        res.status(200).json({ message: 'Logged out successfully' });
    } catch (err) {
        console.error('Logout error:', err);
        res.clearCookie('token', getCookieOptions(req));
        res.status(200).json({ message: 'Logged out successfully' });
    }
};

const adminRegister = async (req, res) => {
    try {
        validate(req.body);

        const normalizedEmail = req.body.emailId.trim().toLowerCase();
        const existingUser = await User.findOne({ emailId: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({
                message: 'An account with this email already exists',
            });
        }

        const allowedRole = req.body.role === 'admin' ? 'admin' : 'user';
        const hashedPassword = await bcrypt.hash(req.body.password, 10);

        const user = await User.create({
            firstName: req.body.firstName.trim(),
            emailId: normalizedEmail,
            password: hashedPassword,
            role: allowedRole,
        });

        res.status(201).json({
            user: buildUserReply(user),
            message: 'User registered successfully',
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: 'An account with this email already exists',
            });
        }
        res.status(400).json({ message: err.message || 'Admin registration failed' });
    }
};

const deleteProfile = async (req, res) => {
    try {
        if (req.result.emailId === getDemoUserConfig().emailId) {
            return res.status(403).json({ message: 'Demo account cannot be deleted' });
        }

        const userId = req.result._id;
        const token = req.authToken || extractToken(req);

        await User.findByIdAndDelete(userId);
        await blacklistToken(token);

        res.clearCookie('token', getCookieOptions(req));
        res.status(200).json({ message: 'Deleted successfully' });
    } catch (err) {
        console.error('Delete profile error:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
};

module.exports = { register, login, demoLogin, logout, adminRegister, deleteProfile };
