import { userFromToken } from './supabase.js';

// Express middleware: requires "Authorization: Bearer <token>" and (optionally) a role.
export function requireAuth(...roles) {
  return async (req, res, next) => {
    try {
      const token = (req.headers.authorization || '').replace('Bearer ', '');
      const user = await userFromToken(token);
      if (!user) return res.status(401).json({ error: 'Not logged in or account not approved' });
      if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: 'You do not have permission for this action' });
      req.user = user;
      next();
    } catch (e) {
      next(e);
    }
  };
}
