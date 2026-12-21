import { useEffect, useState } from 'react';
import {
  extractPdf,
  getDocuments,
  createDocument,
  createDocuments,
  updateDocument,
  deleteDocument,
  markAsDelivered,
  sendDocumentAlert,
  triggerDeadlineCheck,
} from './src/services/api';
import './app.css';

const INITIAL_FORM = {
  title: '',
  document_type: 'GUIA_FISCAL',
  recipient_name: '',
  telegram_chat_id: '',
  due_date: '',
  summary: '',
};

const DOCUMENT_TYPES_WITHOUT_REMINDERS = new Set([
  'HOLERITE',
  'CARTAO_PONTO',
  'RELATORIO_FISCAL',
]);

function isReminderType(documentType) {
  return !DOCUMENT_TYPES_WITHOUT_REMINDERS.has(documentType);
}

function getExtractionSummary(extracted) {
  const summary = extracted.summary || '';
  const companyName = extracted.company_name || '';
  if (!companyName || summary.toLocaleLowerCase().includes(companyName.toLocaleLowerCase())) {
    return summary;
  }
  return `Empresa: ${companyName}${summary ? ` | ${summary}` : ''}`;
}

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [editingId, setEditingId] = useState(null);
  const [batchDocuments, setBatchDocuments] = useState([]);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingBatch, setSavingBatch] = useState(false);
  const [notifying, setNotifying] = useState(false);
  const [sendingAlertId, setSendingAlertId] = useState(null);
  const [feedback, setFeedback] = useState('');

  async function loadDocuments() {
    try {
      const data = await getDocuments();
      setDocuments(data);
    } catch {
      setFeedback('Erro ao carregar documentos do servidor.');
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  async function handleFileUpload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setExtracting(true);
    if (files.length === 1 && batchDocuments.length === 0) {
      setFeedback('Lendo PDF...');
    } else {
      setFeedback(`Lendo ${files.length} PDFs...`);
    }

    if (files.length === 1) {
      try {
        const extracted = await extractPdf(files[0]);
        setEditingId(null);
        setForm({
          ...INITIAL_FORM,
          title: extracted.title || '',
          document_type: extracted.document_type || 'OUTRO',
          recipient_name: extracted.recipient_name || '',
          due_date: extracted.due_date || '',
          summary: getExtractionSummary(extracted),
        });
        const messages = [];
        if (!extracted.recipient_name && !extracted.company_name) {
          messages.push('Não foi possível identificar responsável/empresa; confira e preencha manualmente.');
        }
        if (!isReminderType(extracted.document_type)) {
          messages.push('Este tipo de documento não recebe alertas de vencimento.');
        } else if (!extracted.due_date) {
          messages.push('Sem vencimento identificado, nenhum alerta será enviado.');
        } else {
          messages.push('Confira as informações e informe o Chat ID do Telegram.');
        }
        setFeedback(messages.join(' '));
      } catch {
        setFeedback('Falha ao extrair dados do PDF. Preencha manualmente.');
      } finally {
        setExtracting(false);
      }
      return;
    }

    const extractedDocuments = [];
    const failures = [];
    for (const [index, file] of files.entries()) {
      setFeedback(`Lendo PDF ${index + 1} de ${files.length}: ${file.name}`);
      try {
        const extracted = await extractPdf(file);
        extractedDocuments.push({
          draftId: `${Date.now()}-${index}`,
          title: extracted.title || file.name.replace(/\.pdf$/i, ''),
          document_type: extracted.document_type || 'OUTRO',
          recipient_name: extracted.recipient_name || '',
          telegram_chat_id: '',
          due_date: extracted.due_date || '',
          summary: getExtractionSummary(extracted),
        });
      } catch {
        failures.push(file.name);
      }
    }

    setBatchDocuments((previous) => [...previous, ...extractedDocuments]);
    if (failures.length > 0) {
      setFeedback(
        `${extractedDocuments.length} PDF(s) lido(s). Falha ao ler: ${failures.join(', ')}.`
      );
    } else {
      setFeedback(`${extractedDocuments.length} PDFs lidos. Confira os dados e salve o lote.`);
    }
    setExtracting(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback('');

    try {
      const payload = {
        title: form.title,
        document_type: form.document_type,
        recipient_name: form.recipient_name,
        telegram_chat_id: form.telegram_chat_id,
        due_date: form.due_date,
        extracted_data: { summary: form.summary },
      };
      if (editingId === null) {
        await createDocument(payload);
        setFeedback('Documento salvo com sucesso!');
      } else {
        await updateDocument(editingId, payload);
        setEditingId(null);
        setFeedback('Documento atualizado com sucesso!');
      }

      setForm(INITIAL_FORM);
      await loadDocuments();
    } catch {
      setFeedback(
        editingId === null
          ? 'Erro ao salvar documento no banco.'
          : 'Erro ao atualizar documento.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleBatchSubmit(e) {
    e.preventDefault();
    setSavingBatch(true);
    setFeedback('');

    try {
      await createDocuments(
        batchDocuments.map((document) => ({
          title: document.title,
          document_type: document.document_type,
          recipient_name: document.recipient_name,
          telegram_chat_id: document.telegram_chat_id,
          due_date: document.due_date,
          extracted_data: { summary: document.summary },
        }))
      );
      setBatchDocuments([]);
      setFeedback(`${batchDocuments.length} documento(s) salvo(s) com sucesso.`);
      await loadDocuments();
    } catch (error) {
      setFeedback(error.response?.data?.error || 'Erro ao salvar os PDFs em lote.');
    } finally {
      setSavingBatch(false);
    }
  }

  function updateBatchDocument(draftId, field, value) {
    setBatchDocuments((previous) =>
      previous.map((document) =>
        document.draftId === draftId
          ? {
              ...document,
              [field]: value,
              ...(field === 'document_type' && !isReminderType(value)
                ? { due_date: '', telegram_chat_id: '' }
                : {}),
            }
          : document
      )
    );
  }

  function updateFormDocumentType(documentType) {
    setForm((previous) => ({
      ...previous,
      document_type: documentType,
      ...(!isReminderType(documentType)
        ? { due_date: '', telegram_chat_id: '' }
        : {}),
    }));
  }

  function handleEdit(doc) {
    setEditingId(doc.id);
    setForm({
      title: doc.title,
      document_type: doc.document_type,
      recipient_name: doc.recipient_name,
      telegram_chat_id: doc.telegram_chat_id,
      due_date: doc.due_date?.slice(0, 10) || '',
      summary: doc.extracted_data?.summary || '',
    });
    setFeedback('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(doc) {
    if (!window.confirm(`Excluir o documento "${doc.title}"? Esta ação não pode ser desfeita.`)) {
      return;
    }

    try {
      await deleteDocument(doc.id);
      setDocuments((previous) => previous.filter((item) => item.id !== doc.id));
      setFeedback('Documento excluído com sucesso.');
      if (editingId === doc.id) {
        setEditingId(null);
        setForm(INITIAL_FORM);
      }
    } catch {
      setFeedback('Erro ao excluir documento.');
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setFeedback('');
  }

  async function handleDeliver(id) {
    try {
      await markAsDelivered(id);
      loadDocuments();
    } catch {
      setFeedback('Erro ao dar baixa no documento.');
    }
  }

  async function handleSendAlert(doc) {
    setSendingAlertId(doc.id);
    setFeedback('');
    try {
      const updatedDocument = await sendDocumentAlert(doc.id);
      setDocuments((previous) =>
        previous.map((item) => (item.id === doc.id ? updatedDocument : item))
      );
      setFeedback(`Alerta enviado para "${doc.title}".`);
    } catch (error) {
      setFeedback(
        error.response?.data?.error || `Falha ao enviar alerta para "${doc.title}".`
      );
    } finally {
      setSendingAlertId(null);
    }
  }

  async function handleCheckDeadlines() {
    setNotifying(true);
    setFeedback('');
    try {
      const res = await triggerDeadlineCheck();
      const sent = res.details.filter((result) => result.sent).length;
      const failed = res.details.filter((result) => !result.sent);

      if (res.checked === 0) {
        setFeedback('Nenhum documento com vencimento entre hoje e os próximos 3 dias precisa de alerta.');
      } else if (failed.length > 0) {
        const errors = failed
          .map((result) => `${result.title}: ${result.error}`)
          .join(' | ');
        setFeedback(`${sent} alerta(s) enviado(s); ${failed.length} falha(s). ${errors}`);
      } else {
        setFeedback(`${sent} alerta(s) enviado(s) com sucesso.`);
      }

      loadDocuments();
    } catch {
      setFeedback('Erro ao disparar verificações no Telegram.');
    } finally {
      setNotifying(false);
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'Sem vencimento';
    return new Date(dateStr).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  }

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Controle de Documentos Notificando</h1>
          <p>Extração de PDFs + alertas de vencimento no Telegram</p>
        </div>
        <button
          className="btn-secondary"
          onClick={handleCheckDeadlines}
          disabled={notifying}
        >
          {notifying ? 'Enviando alertas...' : 'Disparar Alertas Agora'}
        </button>
      </header>

      {feedback && <div className="alert">{feedback}</div>}

      <section className="card">
        <h2>{editingId === null ? '1. Novo Documento (Upload PDF ou Manual)' : 'Editar Documento'}</h2>

        <div className="upload-box">
          <label htmlFor="pdf-upload">
            {extracting ? 'Lendo PDF(s)...' : 'Selecionar um ou mais PDFs para leitura automática'}
          </label>
          <input
            id="pdf-upload"
            type="file"
            accept="application/pdf"
            multiple
            onChange={handleFileUpload}
            disabled={extracting}
          />
        </div>

        {batchDocuments.length > 0 && (
          <form onSubmit={handleBatchSubmit} className="batch-form">
            <h3>PDFs extraídos ({batchDocuments.length})</h3>
            <p className="field-hint">
              Confira os dados. O Chat ID só é necessário para documentos com vencimento e alertas.
            </p>
            {batchDocuments.map((document, index) => (
              <fieldset className="batch-item" key={document.draftId} disabled={savingBatch}>
                <legend>PDF {index + 1}</legend>
                <button
                  type="button"
                  className="btn-delete batch-remove"
                  onClick={() =>
                    setBatchDocuments((previous) =>
                      previous.filter((item) => item.draftId !== document.draftId)
                    )
                  }
                >
                  Remover
                </button>
                <div className="form-grid">
                  <div>
                    <label>Título</label>
                    <input
                      required
                      value={document.title}
                      onChange={(event) =>
                        updateBatchDocument(document.draftId, 'title', event.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label>Categoria</label>
                    <select
                      value={document.document_type}
                      onChange={(event) =>
                        updateBatchDocument(document.draftId, 'document_type', event.target.value)
                      }
                    >
                      <option value="GUIA_FISCAL">Guia Fiscal</option>
                      <option value="CONTRATO">Contrato</option>
                      <option value="CERTIDAO">Certidão</option>
                      <option value="ADMISSAO">Admissão / DP</option>
                      <option value="HOLERITE">Holerite</option>
                      <option value="CARTAO_PONTO">Cartão de ponto</option>
                      <option value="RELATORIO_FISCAL">Relatório fiscal</option>
                      <option value="OUTRO">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label>Responsável / Empresa</label>
                    <input
                      required={
                        isReminderType(document.document_type) && Boolean(document.due_date)
                      }
                      value={document.recipient_name}
                      onChange={(event) =>
                        updateBatchDocument(document.draftId, 'recipient_name', event.target.value)
                      }
                    />
                  </div>
                  <div>
                    <label>Chat ID do Telegram</label>
                    <input
                      required={isReminderType(document.document_type) && Boolean(document.due_date)}
                      disabled={!isReminderType(document.document_type)}
                      value={document.telegram_chat_id}
                      onChange={(event) =>
                        updateBatchDocument(document.draftId, 'telegram_chat_id', event.target.value)
                      }
                      placeholder={
                        isReminderType(document.document_type)
                          ? 'ID da conversa, não telefone'
                          : 'Não necessário para este tipo'
                      }
                    />
                  </div>
                  <div>
                    <label>Data de vencimento</label>
                    <input
                      type="date"
                      disabled={!isReminderType(document.document_type)}
                      value={document.due_date}
                      onChange={(event) =>
                        updateBatchDocument(document.draftId, 'due_date', event.target.value)
                      }
                    />
                    <small className="field-hint">
                      {isReminderType(document.document_type)
                        ? 'Sem data, o documento não receberá alertas.'
                        : 'Este tipo de documento não recebe alertas de vencimento.'}
                    </small>
                  </div>
                  <div>
                    <label>Resumo / Observação</label>
                    <input
                      value={document.summary}
                      onChange={(event) =>
                        updateBatchDocument(document.draftId, 'summary', event.target.value)
                      }
                    />
                  </div>
                </div>
              </fieldset>
            ))}
            <button type="submit" className="btn-primary" disabled={savingBatch}>
              {savingBatch ? 'Salvando lote...' : `Salvar ${batchDocuments.length} documento(s)`}
            </button>
          </form>
        )}

        {(batchDocuments.length === 0 || editingId !== null) && (
          <form onSubmit={handleSubmit} className="form-grid">
          <div>
            <label>Título do Documento</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ex: DAS Simples Nacional"
            />
          </div>

          <div>
            <label>Categoria</label>
            <select
              value={form.document_type}
              onChange={(e) => updateFormDocumentType(e.target.value)}
            >
              <option value="GUIA_FISCAL">Guia Fiscal</option>
              <option value="CONTRATO">Contrato</option>
              <option value="CERTIDAO">Certidão</option>
              <option value="ADMISSAO">Admissão / DP</option>
              <option value="HOLERITE">Holerite</option>
              <option value="CARTAO_PONTO">Cartão de ponto</option>
              <option value="RELATORIO_FISCAL">Relatório fiscal</option>
              <option value="OUTRO">Outro</option>
            </select>
          </div>

          <div>
            <label>Responsável / Empresa</label>
            <input
              required={isReminderType(form.document_type) && Boolean(form.due_date)}
              value={form.recipient_name}
              onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
              placeholder="Nome do cliente ou colaborador"
            />
          </div>

          <div>
            <label htmlFor="telegram-chat-id">ID da conversa do Telegram (não telefone)</label>
            <input
              id="telegram-chat-id"
              required={isReminderType(form.document_type) && Boolean(form.due_date)}
              disabled={!isReminderType(form.document_type)}
              value={form.telegram_chat_id}
              onChange={(e) => setForm({ ...form, telegram_chat_id: e.target.value })}
              placeholder={
                isReminderType(form.document_type)
                  ? 'ID numérico da conversa'
                  : 'Não necessário para este tipo'
              }
            />
          </div>

          <div>
            <label>Data de Vencimento</label>
            <input
              type="date"
              disabled={!isReminderType(form.document_type)}
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            />
            <small className="field-hint">
              {isReminderType(form.document_type)
                ? 'Sem data, o documento não receberá alertas.'
                : 'Este tipo de documento não recebe alertas de vencimento.'}
            </small>
          </div>

          <div>
            <label>Resumo / Observação</label>
            <input
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Resumo extraído ou nota interna"
            />
          </div>

          <div className="full-width">
            <button type="submit" className="btn-primary" disabled={saving || extracting}>
              {saving
                ? 'Salvando...'
                : editingId === null
                  ? 'Salvar Documento'
                  : 'Salvar Alterações'}
            </button>
            {editingId !== null && (
              <button type="button" className="btn-cancel" onClick={cancelEdit}>
                Cancelar edição
              </button>
            )}
          </div>
          </form>
        )}
      </section>

      <section className="card">
        <h2>2. Documentos Monitorados ({documents.length})</h2>
        <p className="field-hint">
          Salvar um documento não envia alerta. A verificação considera apenas vencimentos entre
          hoje e os próximos 3 dias; holerites, cartões de ponto e relatórios fiscais não recebem alertas.
        </p>

        {documents.length === 0 ? (
          <p className="empty">Nenhum documento cadastrado ainda.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Tipo</th>
                  <th>Responsável</th>
                  <th>Vencimento</th>
                  <th>Status</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr
                    key={doc.id}
                    className={doc.id === editingId ? 'editing-row' : undefined}
                  >
                    <td>
                      <strong>{doc.title}</strong>
                      {doc.extracted_data?.summary && (
                        <small className="summary">{doc.extracted_data.summary}</small>
                      )}
                    </td>
                    <td>{doc.document_type}</td>
                    <td>{doc.recipient_name || '-'}</td>
                    <td>{formatDate(doc.due_date)}</td>
                    <td>
                      <span className={`badge ${doc.status.toLowerCase()}`}>
                        {doc.status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className={`btn-edit${doc.id === editingId ? ' is-editing' : ''}`}
                          onClick={() => handleEdit(doc)}
                          aria-pressed={doc.id === editingId}
                        >
                          {doc.id === editingId ? 'Editando' : 'Editar'}
                        </button>
                        {doc.status !== 'DELIVERED' ? (
                          <>
                            <button
                              className="btn-deliver"
                              onClick={() => handleDeliver(doc.id)}
                            >
                              Marcar Entregue
                            </button>
                            <button
                              className="btn-send-alert"
                              onClick={() => handleSendAlert(doc)}
                              disabled={
                                sendingAlertId !== null ||
                                !doc.due_date ||
                                !doc.telegram_chat_id ||
                                !isReminderType(doc.document_type)
                              }
                              title={
                                !isReminderType(doc.document_type)
                                  ? 'Este tipo de documento não recebe alertas.'
                                  : !doc.due_date
                                    ? 'Defina uma data de vencimento para enviar o alerta.'
                                    : !doc.telegram_chat_id
                                      ? 'Defina o Chat ID do Telegram para enviar o alerta.'
                                      : 'Envia o alerta deste documento agora.'
                              }
                            >
                              {sendingAlertId === doc.id ? 'Enviando...' : 'Enviar alerta'}
                            </button>
                          </>
                        ) : (
                          <span className="done-text">Concluído</span>
                        )}
                        <button className="btn-delete" onClick={() => handleDelete(doc)}>
                          Excluir
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
