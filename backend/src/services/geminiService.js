import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateClientReminderMessage(doc) {
  const formattedDate = new Date(doc.due_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  const fallbackMessage =
    `Olá, ${doc.recipient_name}!\n\n` +
    `O documento ${doc.title} (${doc.document_type}) vence em ${formattedDate}. ` +
    'Por favor, providencie o envio ou a regularização antes do prazo.';

  const prompt = `
    Escreva uma mensagem curta, cordial e direta (máximo 4 linhas) para enviar no Telegram ao cliente/responsável avisando que um documento está prestes a vencer.
    Dados:
    - Destinatário: ${doc.recipient_name}
    - Documento: ${doc.title} (${doc.document_type})
    - Data de vencimento: ${formattedDate}
    - Observação: ${doc.extracted_data?.summary || 'Nenhuma'}

    Regras:
    - Fale diretamente com o cliente pelo nome.
    - Informe o nome do documento e a data exata de vencimento.
    - Peça o envio ou regularização antes do prazo.
    - Não use saudações genéricas como "Prezado" nem placeholders entre colchetes.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
    });

    const message = response.text?.trim();
    if (message) return message;
    console.warn('Gemini retornou uma mensagem vazia; usando texto padrão.');
  } catch (error) {
    console.error('Falha ao gerar lembrete com Gemini; usando texto padrão:', error.message);
  }

  return fallbackMessage;
}
