import api from './api';

export async function getProducts(params = {}) {
  const cleanParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleanParams[key] = value;
    }
  });
  const { data } = await api.get('/products', { params: cleanParams });
  return data.data;
}

export async function getProductById(id) {
  const { data } = await api.get(`/products/${id}`);
  return data.data;
}

export async function createProduct(payload) {
  const { data } = await api.post('/products', payload);
  return data.data;
}

export async function updateProduct(id, payload) {
  const { data } = await api.put(`/products/${id}`, payload);
  return data.data;
}

export async function deleteProduct(id) {
  const { data } = await api.delete(`/products/${id}`);
  return data.data;
}

export async function upsertExtendedWarranty(productId, payload) {
  const { data } = await api.put(`/products/${productId}/extended-warranty`, payload);
  return data.data;
}

export async function removeExtendedWarranty(productId) {
  const { data } = await api.delete(`/products/${productId}/extended-warranty`);
  return data.data;
}
