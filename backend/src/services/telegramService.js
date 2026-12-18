export async function sendTelegramMessage(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN não definido no .env');
  }

  let response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });
  } catch (error) {
    const causeCode = error.cause?.code;
    const reason = causeCode ? `${error.message} (${causeCode})` : error.message;
    throw new Error(`Falha de conexão com a API do Telegram: ${reason}`, { cause: error });
  }
  const result = await response.json();

  if (!response.ok || !result.ok) {
    const description = result.description || response.statusText;
    if (description.toLowerCase().includes('chat not found')) {
      throw new Error(
        'Chat não encontrado. Use o Chat ID numérico, não o telefone; o destinatário deve iniciar o bot com /start.'
      );
    }
    throw new Error(`Erro Telegram: ${description}`);
  }
}
