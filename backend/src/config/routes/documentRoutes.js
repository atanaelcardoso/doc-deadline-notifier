import express from 'express';
import multer from 'multer';
import { extractDocumentInfo } from '../../services/geminiService.js';
import { pool } from '../../config/db.js';
import { runDeadlineCheck } from '../../check/checkDeVencimento.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM documents ORDER BY due_date ASC');
    return res.json(rows);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao listar documentos.' });
  }
});

router.patch('/:id/deliver', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE documents SET status = 'DELIVERED' WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao atualizar status.' });
  }
});

router.post('/check-deadlines', async (req, res) => {
  try {
    const report = await runDeadlineCheck();
    return res.json({ checked: report.length, details: report });
  } catch (error) {
    console.error('Erro no job:', error);
    return res.status(500).json({ error: 'Erro ao executar verificação.' });
  }
});


router.post('/extract', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo PDF enviado.' });
    }

    const extracted = await extractDocumentInfo(req.file.buffer, req.file.mimetype);
    return res.json(extracted);
  } catch (error) {
    console.error('Erro na extração:', error);
    return res.status(500).json({ error: 'Falha ao processar documento com Gemini.' });
  }
});

router.post('/', async (req, res) => {
  const { title, document_type, recipient_name, telegram_chat_id, due_date, extracted_data } = req.body;

  try {
    const query = `
      INSERT INTO documents (title, document_type, recipient_name, telegram_chat_id, due_date, extracted_data)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;
    const values = [title, document_type, recipient_name, telegram_chat_id, due_date, extracted_data || {}];
    const { rows } = await pool.query(query, values);

    return res.status(201).json(rows[0]);
  } catch (error) {
    console.error('Erro ao salvar documento:', error);
    return res.status(500).json({ error: 'Erro ao salvar no banco de dados.' });
  }
});

export default router;
