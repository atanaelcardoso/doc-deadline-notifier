import { pool } from '../config/db.js';
import { sendTelegramAlert } from '../services/telegramService.js';

export async function runDeadlineCheck() {
  const query = `
    SELECT * FROM documents
    WHERE status = 'PENDING'
    AND due_date <= CURRENT_DATE + INTERVAL '3 days';
  `;

  const { rows: dueDocs } = await pool.query(query);
  const results = [];

  for (const doc of dueDocs) {
    try {
      await sendTelegramAlert(doc.telegram_chat_id, doc);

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
