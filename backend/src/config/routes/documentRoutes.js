import express from 'express';
import multer from 'multer';
import { pool } from '../../config/db.js';
import { runDeadlineCheck } from '../../check/checkDeVencimento.js';
import { extractWithOCR } from '../../services/ocrService.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

function validateDocument(document) {
  const requiredFields = [
    'title',
    'document_type',
    'recipient_name',
    'telegram_chat_id',
    'due_date',
  ];

  if (
    !document ||
    requiredFields.some(
      (field) => typeof document[field] !== 'string' || !document[field].trim()
    )
  ) {
    return false;
  }

  const dueDate = new Date(`${document.due_date}T00:00:00Z`);
  if (
    Number.isNaN(dueDate.getTime()) ||
    dueDate.toISOString().slice(0, 10) !== document.due_date
  ) {
    return false;
  }

  return (
    document.extracted_data === undefined ||
    (typeof document.extracted_data === 'object' &&
      document.extracted_data !== null &&
      !Array.isArray(document.extracted_data))
  );
}

async function insertDocument(client, document) {
  const { rows } = await client.query(
    `INSERT INTO documents (title, document_type, recipient_name, telegram_chat_id, due_date, extracted_data)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      document.title.trim(),
      document.document_type.trim(),
      document.recipient_name.trim(),
      document.telegram_chat_id.trim(),
      document.due_date,
      document.extracted_data || {},
    ]
  );
  return rows[0];
}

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
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Documento não encontrado.' });
    }
    return res.json(rows[0]);
  } catch (error) {
    return res.status(500).json({ error: 'Erro ao atualizar status.' });
  }
});

router.patch('/:id', async (req, res) => {
  if (!validateDocument(req.body)) {
    return res.status(400).json({ error: 'Dados do documento inválidos.' });
  }

  try {
    const { rows } = await pool.query(
      `UPDATE documents
       SET title = $1, document_type = $2, recipient_name = $3,
           telegram_chat_id = $4, due_date = $5, extracted_data = $6
       WHERE id = $7
       RETURNING *`,
      [
        req.body.title.trim(),
        req.body.document_type.trim(),
        req.body.recipient_name.trim(),
        req.body.telegram_chat_id.trim(),
        req.body.due_date,
        req.body.extracted_data || {},
        req.params.id,
      ]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Documento não encontrado.' });
    }
    return res.json(rows[0]);
  } catch (error) {
    console.error('Erro ao editar documento:', error);
    return res.status(500).json({ error: 'Erro ao editar documento.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM documents WHERE id = $1', [
      req.params.id,
    ]);
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Documento não encontrado.' });
    }
    return res.status(204).end();
  } catch (error) {
    console.error('Erro ao excluir documento:', error);
    return res.status(500).json({ error: 'Erro ao excluir documento.' });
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

    const extracted = await extractWithOCR(req.file.buffer, req.file.originalname);
    return res.json(extracted);
  } catch (error) {
    console.error('Erro no OCR:', error);
    return res.status(500).json({ error: 'Falha ao ler documento com OCR.' });
  }
});

router.post('/batch', async (req, res) => {
  const { documents } = req.body;
  if (
    !Array.isArray(documents) ||
    documents.length === 0 ||
    documents.some((document) => !validateDocument(document))
  ) {
    return res.status(400).json({ error: 'Lista de documentos inválida.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const savedDocuments = [];
    for (const document of documents) {
      savedDocuments.push(await insertDocument(client, document));
    }
    await client.query('COMMIT');
    return res.status(201).json(savedDocuments);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Erro ao salvar documentos em lote:', error);
    return res.status(500).json({ error: 'Erro ao salvar documentos em lote.' });
  } finally {
    client.release();
  }
});

router.post('/', async (req, res) => {
  if (!validateDocument(req.body)) {
    return res.status(400).json({ error: 'Dados do documento inválidos.' });
  }

  try {
    const document = await insertDocument(pool, req.body);
    return res.status(201).json(document);
  } catch (error) {
    console.error('Erro ao salvar documento:', error);
    return res.status(500).json({ error: 'Erro ao salvar no banco de dados.' });
  }
});

export default router;
