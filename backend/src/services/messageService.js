export const DOCUMENT_TYPES_WITHOUT_REMINDERS = Object.freeze([
  'HOLERITE',
  'CARTAO_PONTO',
  'RELATORIO_FISCAL',
]);

const documentTypesWithoutReminders = new Set(DOCUMENT_TYPES_WITHOUT_REMINDERS);

export function shouldSendReminder(document) {
  const documentType = document.document_type?.trim().toUpperCase();
  return Boolean(document.due_date) && !documentTypesWithoutReminders.has(documentType);
}

export function createDeadlineReminderMessage(document) {
  if (!shouldSendReminder(document)) {
    throw new Error('O documento não possui um vencimento que gere alerta.');
  }
  if (!document.title?.trim()) {
    throw new Error('O título do documento é obrigatório para gerar o alerta.');
  }

  const formattedDate = new Date(document.due_date).toLocaleDateString('pt-BR', {
    timeZone: 'UTC',
  });
  const recipient = document.recipient_name?.trim();
  const title = document.title.trim().replace(/\s+/g, ' ');

  return `${recipient ? `Olá, ${recipient}!` : 'Olá!'}\n\n` +
    `O prazo informado para o documento "${title}" é ${formattedDate}. ` +
    'Confira se é necessário tomar alguma providência antes dessa data.';
}
