const redisClient = require('../config/redis');

/**
 * Adds baseline HTTP security headers without external dependencies.
 */
function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
    if (process.env.NODE_ENV === 'production' && isHttps) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    next();
}

/**
 * Creates a sliding/fixed window rate limiter backed by Redis with an in-memory fallback.
 */
function createRateLimiter({ windowMs, max, keyPrefix, message }) {
    const memoryStore = new Map();
    const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));

    return async (req, res, next) => {
        const identifier = req.result?._id?.toString() || req.ip || 'unknown';
        const key = `rl:${keyPrefix}:${identifier}`;

        try {
            if (redisClient.isReady) {
                const count = await redisClient.incr(key);
                if (count === 1) {
                    await redisClient.expire(key, windowSeconds);
                }
                if (count > max) {
                    return res.status(429).json({
                        message: message || 'Too many requests, please try again later.',
                    });
                }
                return next();
            }
        } catch (err) {
            console.error('Rate limiter Redis fallback triggered:', err.message);
        }

        // Bounded in-memory fallback when Redis is unavailable
        const now = Date.now();
        if (memoryStore.size > 10000) {
            memoryStore.clear();
        }
        const entry = memoryStore.get(key);
        if (!entry || now > entry.resetAt) {
            memoryStore.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }

        entry.count += 1;
        if (entry.count > max) {
            return res.status(429).json({
                message: message || 'Too many requests, please try again later.',
            });
        }

        return next();
    };
}

module.exports = {
    securityHeaders,
    createRateLimiter,
};
