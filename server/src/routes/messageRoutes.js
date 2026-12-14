import { Router } from 'express';
import {
  deleteMessage,
  listMessages,
  reactToMessage,
  sendMessage,
} from '../controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/:chatId', listMessages);
router.post('/', sendMessage);
router.post('/:messageId/react', reactToMessage);
router.delete('/:messageId', deleteMessage);

export default router;
