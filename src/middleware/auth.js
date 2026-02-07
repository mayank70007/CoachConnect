const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

function extractToken(req) {
  const auth = req.headers.authorization || '';
  const parts = auth.split(' ');
  if (parts.length === 2 && parts[0] === 'Bearer') return parts[1];
  const cookieHeader = req.headers.cookie || '';
  const match = cookieHeader.match(/(?:^|; )token=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return res.redirect('/auth/login');
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub);
    if (!user) return res.redirect('/auth/login');
    req.user = user;
    return next();
  } catch (err) {
    return res.redirect('/auth/login');
  }
}

async function ensureGuest(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub);
    if (user) return res.redirect('/dashboard');
    return next();
  } catch (err) {
    return next();
  }
}

module.exports = { ensureAuth, ensureGuest };
