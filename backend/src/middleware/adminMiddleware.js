const { authenticateRequest } = require('./userMiddleware');

const adminMiddleware = async (req, res, next) => {
    try {
        const { user, payload, token } = await authenticateRequest(req);

        if (payload.role !== 'admin' || user.role !== 'admin') {
            return res.status(403).json({ message: 'Admin access required' });
        }

        req.result = user;
        req.authToken = token;
        next();
    } catch (err) {
        res.status(err.statusCode || 401).json({ message: err.message });
    }
};

module.exports = adminMiddleware;
