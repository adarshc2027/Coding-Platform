const { createClient } = require('redis');

function buildRedisClient() {
    const url = process.env.REDIS_URL;

    if (url) {
        return createClient({ url });
    }

    const host = process.env.REDIS_HOST;
    const port = Number(process.env.REDIS_PORT || 6379);

    if (!host) {
        throw new Error('REDIS_URL or REDIS_HOST environment variable is required');
    }

    const useTls = process.env.REDIS_TLS === 'true';

    return createClient({
        username: process.env.REDIS_USERNAME || 'default',
        password: process.env.REDIS_PASS,
        socket: {
            host,
            port,
            ...(useTls ? { tls: true } : {}),
        },
    });
}

const redisClient = buildRedisClient();

redisClient.on('error', (err) => {
    console.error('Redis client error:', err.message);
});

module.exports = redisClient;
