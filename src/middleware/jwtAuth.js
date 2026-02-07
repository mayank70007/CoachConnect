const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');

async function ensureJwt(req, res, next) {
  try {
    let token = null;
    
    const auth = req.headers.authorization || '';
    const parts = auth.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer') {
      token = parts[1];
    }
    
    if (!token) {
      const cookieHeader = req.headers.cookie || '';
      const match = cookieHeader.match(/(?:^|; )token=([^;]+)/);
      token = match ? decodeURIComponent(match[1]) : null;
    }
    
    if (!token) {
      console.log('JWT Auth Failed - No token found. Headers:', {
        auth: req.headers.authorization,
        cookie: req.headers.cookie ? 'present' : 'missing'
      });
      return res.status(401).json({ error: 'Missing or invalid Authorization' });
    }
    
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Invalid token user' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { ensureJwt };
