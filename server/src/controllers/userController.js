import { getStore } from '../db/store.js';

export async function searchUsers(req, res, next) {
  try {
    const query = String(req.query.search || '');
    const users = await getStore().searchUsers(query, req.user._id);
    res.json({ users });
  } catch (err) {
    next(err);
  }
}
