export async function sendTelegramAlert(chatId, doc) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const formattedDate = new Date(doc.due_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' });

  const message = `⚠️ *Aviso de Vencimento de Documento*\n\n` +
    `📄 *Documento:* ${doc.title}\n` +
    `📂 *Tipo:* ${doc.document_type}\n` +
    `👤 *Responsável:* ${doc.recipient_name}\n` +
    `📅 *Vencimento:* ${formattedDate}\n\n` +
    `Por favor, providencie o envio ou a baixa no sistema.`;

  const response = await fetch(`https://telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      parse_mode: 'Markdown',
    }),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`Erro Telegram: ${errorData.description}`);
  }
}
