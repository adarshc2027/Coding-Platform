const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();

const connectDB = require('./config/db');
const redisClient = require('./config/redis');
const User = require('./models/user');
const authRouter = require('./routes/userAuth');
const problemRouter = require('./routes/problemCreator');
const submitRouter = require('./routes/submit');
const aiRouter = require('./routes/aiChatting');
const videoRouter = require('./routes/videoCreator');
const { securityHeaders, createRateLimiter } = require('./middleware/security');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function validateEnvironment() {
    const required = ['DB_CONNECT_STRING', 'JWT_KEY'];
    const missing = required.filter((key) => !process.env[key]);

    if (!process.env.REDIS_URL && !process.env.REDIS_HOST) {
        missing.push('REDIS_URL or REDIS_HOST');
    }

    if (missing.length > 0) {
        throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    const optionalWarnings = [
        ['JUDGE0_KEY', 'Code execution (Run/Submit)'],
        ['GEMINI_KEY', 'AI tutor chat'],
        ['CLOUDINARY_CLOUD_NAME', 'Editorial video uploads'],
    ];

    for (const [key, feature] of optionalWarnings) {
        if (!process.env[key]) {
            console.warn(`Warning: ${key} is not set — ${feature} will be unavailable.`);
        }
    }
}

function getAllowedOrigins() {
    const configured = [process.env.CORS_ORIGINS, process.env.CLIENT_URL]
        .filter(Boolean)
        .flatMap((value) => value.split(','))
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);

    if (!isProduction && !configured.includes('http://localhost:5173')) {
        configured.push('http://localhost:5173');
    }

    return configured;
}

const allowedOrigins = getAllowedOrigins();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) return callback(null, true);
            const normalized = origin.replace(/\/+$/, '');
            if (allowedOrigins.includes(normalized)) {
                return callback(null, true);
            }
            return callback(new Error('Not allowed by CORS'));
        },
        credentials: true,
    })
);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const apiRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 500,
    keyPrefix: 'api',
});

const apiRouter = express.Router();
apiRouter.use(apiRateLimiter);

apiRouter.get('/health', (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    const redisReady = redisClient.isReady;
    const statusCode = dbReady && redisReady ? 200 : 503;

    res.status(statusCode).json({
        status: statusCode === 200 ? 'ok' : 'degraded',
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        services: {
            database: dbReady ? 'connected' : 'disconnected',
            redis: redisReady ? 'connected' : 'disconnected',
        },
    });
});

apiRouter.use('/user', authRouter);
apiRouter.use('/problem', problemRouter);
apiRouter.use('/submission', submitRouter);
apiRouter.use('/ai', aiRouter);
apiRouter.use('/video', videoRouter);

// Primary version-clean /api mount and backwards-compatible root mounts
app.use('/api', apiRouter);
app.use('/', apiRouter);

app.use('/api', (req, res) => {
    res.status(404).json({ message: 'API route not found' });
});

// Serve built frontend when running as a single full-stack server or Docker container
const frontendDistPath = path.resolve(__dirname, '../../frontend/dist');
const frontendIndexPath = path.join(frontendDistPath, 'index.html');
const shouldServeFrontend =
    process.env.SERVE_FRONTEND === 'true' ||
    (isProduction && process.env.SERVE_FRONTEND !== 'false' && fs.existsSync(frontendIndexPath));

if (shouldServeFrontend && fs.existsSync(frontendIndexPath)) {
    app.use(express.static(frontendDistPath));
    app.use((req, res, next) => {
        if (req.method === 'GET' && !req.path.startsWith('/api')) {
            return res.sendFile(frontendIndexPath);
        }
        next();
    });
}

app.use((err, req, res, next) => {
    if (err.message === 'Not allowed by CORS') {
        return res.status(403).json({ message: 'CORS origin denied' });
    }
    console.error('Unhandled server error:', err);
    if (res.headersSent) {
        return next(err);
    }
    res.status(err.statusCode || 500).json({
        message: isProduction ? 'Internal server error' : err.message || 'Internal server error',
    });
});

let server;

async function initializeConnection() {
    try {
        validateEnvironment();
        await Promise.all([connectDB(), redisClient.connect()]);

        // Remove legacy buggy unique multikey index on User.problemSolved if present
        await User.collection.dropIndex('problemSolved_1').catch(() => {});

        console.log('Database and Redis connected');

        server = app.listen(PORT, () => {
            console.log(`Server listening on port ${PORT} (${isProduction ? 'production' : 'development'})`);
        });
    } catch (err) {
        console.error('Startup failed:', err.message);
        process.exit(1);
    }
}

async function shutdown(signal) {
    console.log(`Received ${signal}, shutting down gracefully...`);
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
    await Promise.allSettled([
        mongoose.connection.close(),
        redisClient.isOpen ? redisClient.quit() : Promise.resolve(),
    ]);
    process.exit(0);
}

if (require.main === module) {
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    initializeConnection();
}

module.exports = { app, initializeConnection };
