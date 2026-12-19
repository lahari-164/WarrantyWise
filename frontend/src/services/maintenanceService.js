import api from './api';

export async function getMaintenanceRecords(params = {}) {
  const cleanParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleanParams[key] = value;
    }
  });
  const { data } = await api.get('/maintenance', { params: cleanParams });
  return data.data;
}

export async function getMaintenanceByProduct(productId) {
  return getMaintenanceRecords({ productId, sort: 'date_desc' });
}

export async function getMaintenanceById(id) {
  const { data } = await api.get(`/maintenance/${id}`);
  return data.data;
}

export async function createMaintenance(payload) {
  const { data } = await api.post('/maintenance', payload);
  return data.data;
}

export async function updateMaintenance(id, payload) {
  const { data } = await api.put(`/maintenance/${id}`, payload);
  return data.data;
}

export async function deleteMaintenance(id) {
  const { data } = await api.delete(`/maintenance/${id}`);
  return data.data;
}
