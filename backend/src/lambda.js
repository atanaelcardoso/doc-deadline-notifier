import { runDeadlineCheck } from './check/checkDeVencimento.js';

export const handler = async (event) => {
  console.log('[LAMBDA] Iniciando verificação diária de vencimentos...', JSON.stringify(event));

  try {
    const results = await runDeadlineCheck();
    const failures = results.filter((result) => !result.sent);

    return {
      statusCode: failures.length > 0 ? 500 : 200,
      body: JSON.stringify({
        message:
          failures.length > 0
            ? 'A verificação terminou com falhas no envio de alertas.'
            : 'Verificação de vencimentos concluída com sucesso.',
        processed: results.length,
        failed: failures.length,
        details: results,
      }),
    };
  } catch (error) {
    console.error('[LAMBDA] Erro fatal na execução:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        message: 'Falha ao executar verificação de vencimentos.',
        error: error.message,
      }),
    };
  }
};
