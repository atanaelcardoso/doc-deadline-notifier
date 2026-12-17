import { GoogleGenAI, Type } from '@google/genai';
import '../config/env.js';

let ai;

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY must be configured to use document extraction.');
  }

  ai ??= new GoogleGenAI({ apiKey });
  return ai;
}

export async function extractDocumentInfo(fileBuffer, mimeType) {
  const base64File = fileBuffer.toString('base64');

  const prompt = `
    Analise o documento anexo (pode ser contrato, guia fiscal, certidão ou documento de admissão/DP).
    Extraia o título/identificação do documento, a categoria, a data de vencimento ou validade no formato YYYY-MM-DD,
    e o nome do titular/responsável ou empresa, se houver.
  `;

  const response = await getAI().models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: [
      {
        inlineData: {
          data: base64File,
          mimeType: mimeType,
        },
      },
      prompt,
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Nome claro do documento (ex: DAS Simples Nacional, CND Federal, ASO Admissional)',
          },
          document_type: {
            type: Type.STRING,
            description: 'Categoria: CONTRATO, GUIA_FISCAL, CERTIDAO, ADMISSAO ou OUTRO',
          },
          due_date: {
            type: Type.STRING,
            description: 'Data de vencimento ou expiração no formato YYYY-MM-DD. Retorne null se não encontrar.',
            nullable: true,
          },
          recipient_name: {
            type: Type.STRING,
            description: 'Nome do funcionário, cliente ou empresa vinculada ao documento.',
            nullable: true,
          },
          summary: {
            type: Type.STRING,
            description: 'Resumo curto de 1 linha sobre o que se trata o documento.',
          },
        },
        required: ['title', 'document_type', 'summary'],
      },
    },
  });

  return JSON.parse(response.text);
}
