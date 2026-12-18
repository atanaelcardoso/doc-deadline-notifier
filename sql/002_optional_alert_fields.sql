ALTER TABLE documents
    ALTER COLUMN recipient_name DROP NOT NULL,
    ALTER COLUMN telegram_chat_id DROP NOT NULL,
    ALTER COLUMN due_date DROP NOT NULL;

UPDATE documents
SET due_date = NULL,
    telegram_chat_id = NULL
WHERE document_type IN ('HOLERITE', 'CARTAO_PONTO', 'RELATORIO_FISCAL');

UPDATE documents
SET document_type = 'RELATORIO_FISCAL',
    due_date = NULL,
    telegram_chat_id = NULL,
    recipient_name = NULL
WHERE document_type = 'GUIA_FISCAL'
  AND extracted_data->>'summary' ILIKE '%RELATORIO CONSOLIDADO DE ENCARGOS%';
