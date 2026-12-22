import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';
export const fail = (status, message) => Object.assign(new Error(message), { status });
export const sign = u => ({ token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: '7d' }), user: { id: u.id, name: u.name, email: u.email, role: u.role } });
export const auth = (...roles) => async (req, res, next) => {
  let id;
  try { id = jwt.verify(req.headers.authorization?.split(' ')[1], process.env.JWT_SECRET).id; } catch { throw fail(401, 'Please log in'); }
  req.user = await User.findById(id);
  if (!req.user) throw fail(401, 'Please log in');
  if (roles.length && !roles.includes(req.user.role)) throw fail(403, 'Admins only');
  next();
};
