import axios from 'axios';

const defaultUrl = import.meta.env.DEV
  ? 'http://localhost:3001/api/documents'
  : 'https://onrender.com';

const rawBaseUrl = (import.meta.env.VITE_API_URL || defaultUrl).replace(/\/+$/, '');
const baseURL = rawBaseUrl.endsWith('/api/documents')
  ? rawBaseUrl
  : `${rawBaseUrl}/api/documents`;

const api = axios.create({
  baseURL,
});

export async function extractPdf(file) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post('/extract', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function getDocuments() {
  const { data } = await api.get('/');
  return data;
}

export async function createDocument(payload) {
  const { data } = await api.post('/', payload);
  return data;
}

export async function createDocuments(documents) {
  const { data } = await api.post('/batch', { documents });
  return data;
}

export async function updateDocument(id, payload) {
  const { data } = await api.patch(`/${id}`, payload);
  return data;
}

export async function deleteDocument(id) {
  await api.delete(`/${id}`);
}

export async function markAsDelivered(id) {
  const { data } = await api.patch(`/${id}/deliver`);
  return data;
}

export async function sendDocumentAlert(id) {
  const { data } = await api.post(`/${id}/send-alert`);
  return data;
}

export async function triggerDeadlineCheck() {
  const { data } = await api.post('/check-deadlines');
  return data;
}
