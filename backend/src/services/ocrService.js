import { PDFParse } from 'pdf-parse';
import Tesseract from 'tesseract.js';

function normalizeText(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
}

function getDocumentType(text) {
  const normalized = normalizeText(text);

  if (/\bHOLERITE\b|\bDEMONSTRATIVO DE PAGAMENTO\b/.test(normalized)) {
    return 'HOLERITE';
  }
  if (/\bCARTAO DE PONTO\b/.test(normalized)) {
    return 'CARTAO_PONTO';
  }
  if (/\bRELATORIO CONSOLIDADO DE ENCARGOS\b/.test(normalized)) {
    return 'RELATORIO_FISCAL';
  }
  if (/\bCERTIDAO\b|\bNEGATIVA\b/.test(normalized)) {
    return 'CERTIDAO';
  }
  if (/\bCONTRATO\b|\bCLAUSULA\b/.test(normalized)) {
    return 'CONTRATO';
  }
  if (/\bFICHA DE ADMISSAO\b|\bADMISSAO\b|\bASO\b/.test(normalized)) {
    return 'ADMISSAO';
  }
  if (/\bDARF\b|\bGUIA\s+(?:DAS|FGTS|FISCAL)\b/.test(normalized)) {
    return 'GUIA_FISCAL';
  }
  return 'OUTRO';
}

function getDueDate(text) {
  const normalized = normalizeText(text);
  const dueDatePattern =
    /\b(?:DATA\s+DE\s+)?(?:VENCIMENTO|VENCE(?:\s+EM)?|VALIDADE(?:\s+ATE)?|VALIDO\s+ATE|EXPIRACAO(?:\s+EM)?|EXPIRA(?:\s+EM)?)\s*[:\-]?\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}-\d{2}-\d{2})/gu;

  for (const match of normalized.matchAll(dueDatePattern)) {
    const value = match[1];
    let year;
    let month;
    let day;

    if (value.includes('-') && value.indexOf('-') === 4) {
      [year, month, day] = value.split('-');
    } else {
      [day, month, year] = value.split(/[./-]/);
    }

    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (
      date.getUTCFullYear() === Number(year) &&
      date.getUTCMonth() === Number(month) - 1 &&
      date.getUTCDate() === Number(day)
    ) {
      return date.toISOString().slice(0, 10);
    }
  }

  return null;
}

function getRecipientName(text, documentType) {
  if (documentType === 'RELATORIO_FISCAL') return getCompanyName(text);

  const patterns = [
    /(?:funcion[aá]ri[oa]|candidat[oa]|titular)\s*:?\s*([^\n|]+)/iu,
    ...(documentType === 'CARTAO_PONTO'
      ? [/(?:colaborador[ao]?)\s*:?\s*([^\n|]+)/iu]
      : []),
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;

    const name = match[1]
      .split(/\s+(?:CPF|CPE|CNPJ|CARGO|IN[IÍ]CIO|COMPET[EÊ]NCIA)\b/i)[0]
      .replace(/^[\s:;,.-]+|[\s:;,.-]+$/g, '')
      .replace(/\s+/g, ' ');
    if (name) return name;
  }

  return getCompanyName(text);
}

function getCompanyName(text) {
  const match = text.match(
    /^\s*(?:empresa|empregador|raz[aã]o\s+social)\s*:?\s*(.+?)(?=\s+(?:CNPJ|CPF)\b|[|;\n]|$)/imu
  );
  if (!match) return '';

  return match[1]
    .replace(/([A-Z])(?=LTDA\b)/gi, '$1 ')
    .replace(/^[\s:;,.-]+|[\s:;,.-]+$/g, '')
    .replace(/\s+/g, ' ');
}

async function recognizeImage(image) {
  const { data } = await Tesseract.recognize(Buffer.from(image), 'por', {
    tessedit_pageseg_mode: '6',
    preserve_interword_spaces: '1',
  });
  return data.text.trim();
}

export async function extractWithOCR(fileBuffer, originalName = '') {
  const parser = new PDFParse({ data: fileBuffer });
  let fullText;

  try {
    const parsedText = await parser.getText();
    const nativeText = parsedText.text?.trim() || '';
    const ocrPages = [];

    if (nativeText.length < 30) {
      const screenshots = await parser.getScreenshot({
        scale: 4,
        imageDataUrl: false,
      });
      for (const page of screenshots.pages) {
        const text = await recognizeImage(page.data);
        if (text) ocrPages.push(text);
      }
    } else {
      const embeddedImages = await parser.getImage();
      for (const page of embeddedImages.pages) {
        for (const image of page.images || []) {
          if (image.data) {
            const text = await recognizeImage(image.data);
            if (text) ocrPages.push(text);
          }
        }
      }
    }

    fullText = [nativeText, ...ocrPages].filter(Boolean).join('\n');
  } finally {
    await parser.destroy();
  }

  const documentType = getDocumentType(fullText);
  const companyName = getCompanyName(fullText);

  return {
    title: originalName.replace(/\.pdf$/i, '') || 'Documento',
    document_type: documentType,
    due_date: getDueDate(fullText),
    recipient_name: getRecipientName(fullText, documentType),
    company_name: companyName,
    summary: fullText.slice(0, 140).replace(/\s+/g, ' '),
    raw_text: fullText,
  };
}
