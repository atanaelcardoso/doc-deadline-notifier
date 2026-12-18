import './config/env.js';
import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import documentRoutes from './config/routes/documentRoutes.js';
import { runDeadlineCheck } from './check/checkDeVencimento.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/documents', documentRoutes);

cron.schedule(
  '0 8 * * *',
  async () => {
    console.log('[CRON] Verificando documentos próximos do vencimento...');
    await runDeadlineCheck();
  },
  {
    timezone: 'America/Fortaleza',
  }
);

const PORT = process.env.PORT || 3001;
app.listen(PORT, '127.0.0.1', async () => {
  console.log(`Servidor rodando na porta ${PORT}`);

  if (process.env.RUN_DEADLINE_CHECK_ON_BOOT !== 'false') {
    console.log('[BOOT] Verificando pendências imediatas...');
    await runDeadlineCheck();
  }
});
