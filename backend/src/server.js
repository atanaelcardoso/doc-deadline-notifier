import 'dotenv/config'; 
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import documentRoutes from './config/routes/documentRoutes.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/documents', documentRoutes);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
