import { useEffect, useState } from 'react';
import {
  extractPdf,
  getDocuments,
  createDocument,
  markAsDelivered,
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

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notifying, setNotifying] = useState(false);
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
    const file = e.target.files?.[0];
    if (!file) return;

    setExtracting(true);
    setFeedback('Lendo PDF com Gemini...');

    try {
      const extracted = await extractPdf(file);
      setForm((prev) => ({
        ...prev,
        title: extracted.title || '',
        document_type: extracted.document_type || 'OUTRO',
        recipient_name: extracted.recipient_name || '',
        due_date: extracted.due_date || '',
        summary: extracted.summary || '',
      }));
      setFeedback('Dados extraídos! Confira e informe o Chat ID do Telegram.');
    } catch {
      setFeedback('Falha ao extrair dados do PDF. Preencha manualmente.');
    } finally {
      setExtracting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback('');

    try {
      await createDocument({
        title: form.title,
        document_type: form.document_type,
        recipient_name: form.recipient_name,
        telegram_chat_id: form.telegram_chat_id,
        due_date: form.due_date,
        extracted_data: { summary: form.summary },
      });

      setForm(INITIAL_FORM);
      setFeedback('Documento salvo com sucesso!');
      loadDocuments();
    } catch {
      setFeedback('Erro ao salvar documento no banco.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeliver(id) {
    try {
      await markAsDelivered(id);
      loadDocuments();
    } catch {
      setFeedback('Erro ao dar baixa no documento.');
    }
  }

  async function handleCheckDeadlines() {
    setNotifying(true);
    setFeedback('');
    try {
      const res = await triggerDeadlineCheck();
      setFeedback(`Verificação concluída: ${res.checked} alerta(s) processado(s).`);
      loadDocuments();
    } catch {
      setFeedback('Erro ao disparar verificações no Telegram.');
    } finally {
      setNotifying(false);
    }
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  }

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Controle de Vencimento de Documentos</h1>
          <p>Extração inteligente com Gemini + Alertas automáticos no Telegram</p>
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
        <h2>1. Novo Documento (Upload PDF ou Manual)</h2>

        <div className="upload-box">
          <label htmlFor="pdf-upload">
            {extracting ? 'Processando PDF com IA...' : 'Selecionar PDF para leitura automática'}
          </label>
          <input
            id="pdf-upload"
            type="file"
            accept="application/pdf"
            onChange={handleFileUpload}
            disabled={extracting}
          />
        </div>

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
              onChange={(e) => setForm({ ...form, document_type: e.target.value })}
            >
              <option value="GUIA_FISCAL">Guia Fiscal</option>
              <option value="CONTRATO">Contrato</option>
              <option value="CERTIDAO">Certidão</option>
              <option value="ADMISSAO">Admissão / DP</option>
              <option value="OUTRO">Outro</option>
            </select>
          </div>

          <div>
            <label>Responsável / Empresa</label>
            <input
              required
              value={form.recipient_name}
              onChange={(e) => setForm({ ...form, recipient_name: e.target.value })}
              placeholder="Nome do cliente ou colaborador"
            />
          </div>

          <div>
            <label>Telegram Chat ID</label>
            <input
              required
              value={form.telegram_chat_id}
              onChange={(e) => setForm({ ...form, telegram_chat_id: e.target.value })}
              placeholder="Ex: 123456789"
            />
          </div>

          <div>
            <label>Data de Vencimento</label>
            <input
              type="date"
              required
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            />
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
              {saving ? 'Salvando...' : 'Salvar Documento'}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>2. Documentos Monitorados ({documents.length})</h2>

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
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.title}</strong>
                      {doc.extracted_data?.summary && (
                        <small className="summary">{doc.extracted_data.summary}</small>
                      )}
                    </td>
                    <td>{doc.document_type}</td>
                    <td>{doc.recipient_name}</td>
                    <td>{formatDate(doc.due_date)}</td>
                    <td>
                      <span className={`badge ${doc.status.toLowerCase()}`}>
                        {doc.status}
                      </span>
                    </td>
                    <td>
                      {doc.status !== 'DELIVERED' ? (
                        <button
                          className="btn-deliver"
                          onClick={() => handleDeliver(doc.id)}
                        >
                          Marcar Entregue
                        </button>
                      ) : (
                        <span className="done-text">Concluído</span>
                      )}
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
