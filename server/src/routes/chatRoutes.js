import { Router } from 'express';
import {
  accessDirectChat,
  addGroupMember,
  createGroupChat,
  listChats,
  markChatRead,
  removeGroupMember,
  updateGroupChat,
} from '../controllers/chatController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', listChats);
router.post('/', accessDirectChat);
router.post('/group', createGroupChat);
router.patch('/group/:chatId', updateGroupChat);
router.post('/group/:chatId/members', addGroupMember);
router.delete('/group/:chatId/members/:userId', removeGroupMember);
router.post('/:chatId/read', markChatRead);

export default router;
