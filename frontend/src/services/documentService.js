import api from './api';

// Expects backend multipart field name "file" and type "invoice" or "warranty"
export async function uploadProductDocument(productId, type, file, onUploadProgress) {
  const formData = new FormData();
  formData.append('file', file);

  const { data } = await api.post(`/products/${productId}/documents/${type}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onUploadProgress
      ? (event) => {
          if (event.total) {
            onUploadProgress(Math.min(100, Math.round((event.loaded * 100) / event.total)));
          }
        }
      : undefined,
  });
  return data.data;
}

export async function deleteProductDocument(productId, type) {
  const { data } = await api.delete(`/products/${productId}/documents/${type}`);
  return data.data;
}

export async function fetchDocumentBlob(productId, type, download = false) {
  const suffix = download ? '/download' : '';
  const response = await api.get(`/products/${productId}/documents/${type}${suffix}`, {
    responseType: 'blob',
  });
  return response;
}
