import { PDFParse } from 'pdf-parse';
import { pdf } from 'pdf-to-img';
import Tesseract from 'tesseract.js';

export async function extractWithOCR(fileBuffer, originalName = '') {
  let fullText = '';
  try {
    const parser = new PDFParse({ data: fileBuffer });
    try {
      const parsed = await parser.getText();
      fullText = parsed.text?.trim() || '';
    } finally {
      await parser.destroy();
    }
  } catch {
    fullText = '';
  }

  if (fullText.length < 30) {
    const documentPages = await pdf(fileBuffer, { scale: 2 });
    let ocrText = '';

    for await (const imageBuffer of documentPages) {
      const { data } = await Tesseract.recognize(imageBuffer, 'por');
      ocrText += '\n' + data.text;
    }
    fullText = ocrText.trim();
  }

  const dateMatch = fullText.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  let dueDate = null;
  if (dateMatch) {
    const [, day, month, year] = dateMatch;
    dueDate = `${year}-${month}-${day}`;
  }

  const upper = fullText.toUpperCase();
  let documentType = 'OUTRO';
  if (upper.includes('DAS') || upper.includes('DARF') || upper.includes('GUIA') || upper.includes('VENCIMENTO')) {
    documentType = 'GUIA_FISCAL';
  } else if (upper.includes('CERTIDÃO') || upper.includes('CERTIDAO') || upper.includes('NEGATIVA')) {
    documentType = 'CERTIDAO';
  } else if (upper.includes('CONTRATO') || upper.includes('CLÁUSULA')) {
    documentType = 'CONTRATO';
  } else if (upper.includes('ADMISSÃO') || upper.includes('ASO') || upper.includes('FUNCIONÁRIO')) {
    documentType = 'ADMISSAO';
  }

  return {
    title: originalName.replace(/\.pdf$/i, '') || 'Documento',
    document_type: documentType,
    due_date: dueDate,
    recipient_name: '',
    summary: fullText.slice(0, 140).replace(/\s+/g, ' '),
    raw_text: fullText,
  };
}
