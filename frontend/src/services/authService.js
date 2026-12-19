import api from './api';

export async function registerUser({ name, email, password }) {
  const { data } = await api.post('/auth/register', { name, email, password });
  return data.data;
}

export async function loginUser({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password });
  return data.data;
}

export async function fetchProfile() {
  const { data } = await api.get('/auth/profile');
  return data.data;
}

export async function updateProfile({ name, email }) {
  const { data } = await api.put('/auth/profile', { name, email });
  return data.data;
}

export async function changePassword({ currentPassword, newPassword }) {
  const { data } = await api.put('/auth/change-password', { currentPassword, newPassword });
  return data.data;
}
