import './config/env.js';
import express from 'express';
import cors from 'cors';
import documentRoutes from './config/routes/documentRoutes.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/documents', documentRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
