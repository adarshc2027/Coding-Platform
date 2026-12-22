function getCookieOptions(req) {
    const isHttps =
        req.secure ||
        req.headers['x-forwarded-proto'] === 'https' ||
        process.env.COOKIE_SECURE === 'true';

    const origin = req.headers.origin;
    const host = req.headers.host;
    let isCrossSite = false;

    if (origin && host) {
        try {
            isCrossSite = new URL(origin).host !== host;
        } catch {
            isCrossSite = false;
        }
    }

    const sameSite = process.env.COOKIE_SAMESITE || (isCrossSite && isHttps ? 'none' : 'lax');

    return {
        httpOnly: true,
        secure: sameSite === 'none' ? true : isHttps,
        sameSite,
        path: '/',
    };
}

function getJwtMaxAgeMs() {
    const seconds = Number(process.env.JWT_EXPIRES_SECONDS || 86400);
    return (Number.isFinite(seconds) && seconds > 0 ? seconds : 86400) * 1000;
}

function getJwtExpiresInSeconds() {
    const seconds = Number(process.env.JWT_EXPIRES_SECONDS || 86400);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : 86400;
}

module.exports = {
    getCookieOptions,
    getJwtMaxAgeMs,
    getJwtExpiresInSeconds,
};
