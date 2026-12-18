import { pool } from '../config/db.js';
import {
  createDeadlineReminderMessage,
  DOCUMENT_TYPES_WITHOUT_REMINDERS,
  shouldSendReminder,
} from '../services/messageService.js';
import { sendTelegramMessage } from '../services/telegramService.js';

export async function runDeadlineCheck() {
  const query = `
    SELECT * FROM documents
    WHERE status = 'PENDING'
      AND due_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '3 days'
      AND UPPER(document_type) <> ALL($1::text[]);
  `;

  const { rows } = await pool.query(query, [DOCUMENT_TYPES_WITHOUT_REMINDERS]);
  const dueDocs = rows.filter(shouldSendReminder);
  const results = [];

  for (const doc of dueDocs) {
    try {
      if (!doc.telegram_chat_id) {
        throw new Error('Chat ID do Telegram ausente para um documento com vencimento.');
      }

      const message = createDeadlineReminderMessage(doc);
      await sendTelegramMessage(doc.telegram_chat_id, message);

      await pool.query(
        `UPDATE documents SET status = 'NOTIFIED' WHERE id = $1`,
        [doc.id]
      );

      results.push({ id: doc.id, title: doc.title, sent: true });
    } catch (error) {
      console.error(`Falha ao notificar doc #${doc.id}:`, error.message);
      results.push({ id: doc.id, title: doc.title, sent: false, error: error.message });
    }
  }

  return results;
}
