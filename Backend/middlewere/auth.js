const jwt = require('jsonwebtoken');
const User = require('../models/user');

const protect = async (req, res, next) => {
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Please sign in again to continue.' });
    }

    if (!process.env.JWT_SECRET) {
        console.error('JWT_SECRET is not configured.');
        return res.status(500).json({ message: 'Authentication is not configured on the server.' });
    }

    let decoded;
    try {
        decoded = jwt.verify(authorization.slice('Bearer '.length), process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({ message: 'Your session is invalid or expired. Please sign in again.' });
    }

    try {
        req.user = await User.findById(decoded.id).select('-password');
    } catch (error) {
        console.error('Failed to load authenticated user:', error);
        return res.status(500).json({ message: 'Could not verify your account. Please try again.' });
    }

    if (!req.user) {
        return res.status(401).json({ message: 'Your account was not found. Please sign in again.' });
    }

    return next();
};
module.exports = {protect};