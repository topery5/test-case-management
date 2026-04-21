import api from './client';

export const authApi = {
  login: (data) => api.post('/auth/login', data).then(r => r.data),
  register: (data) => api.post('/auth/register', data).then(r => r.data),
  me: () => api.get('/auth/me').then(r => r.data),
  updateMe: (data) => api.put('/auth/me', data).then(r => r.data),
  logout: (refreshToken) => api.post('/auth/logout', { refreshToken }),
  listApiTokens: () => api.get('/auth/api-tokens').then(r => r.data),
  createApiToken: (name) => api.post('/auth/api-tokens', { name }).then(r => r.data),
  deleteApiToken: (id) => api.delete(`/auth/api-tokens/${id}`),
};

export const projectsApi = {
  list: () => api.get('/projects').then(r => r.data),
  create: (data) => api.post('/projects', data).then(r => r.data),
  get: (id) => api.get(`/projects/${id}`).then(r => r.data),
  update: (id, data) => api.put(`/projects/${id}`, data).then(r => r.data),
  delete: (id) => api.delete(`/projects/${id}`),
  listMembers: (id) => api.get(`/projects/${id}/members`).then(r => r.data),
  addMember: (id, data) => api.post(`/projects/${id}/members`, data).then(r => r.data),
  updateMember: (id, userId, data) => api.put(`/projects/${id}/members/${userId}`, data).then(r => r.data),
  removeMember: (id, userId) => api.delete(`/projects/${id}/members/${userId}`),
  upload: (projectId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/projects/${projectId}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }).then(r => r.data);
  }
};

export const suitesApi = {
  list: (projectId) => api.get(`/projects/${projectId}/suites`).then(r => r.data),
  create: (projectId, data) => api.post(`/projects/${projectId}/suites`, data).then(r => r.data),
  update: (projectId, id, data) => api.put(`/projects/${projectId}/suites/${id}`, data).then(r => r.data),
  delete: (projectId, id) => api.delete(`/projects/${projectId}/suites/${id}`),
};

export const testCasesApi = {
  list: (projectId, params) => api.get(`/projects/${projectId}/cases`, { params }).then(r => r.data),
  create: (projectId, data) => api.post(`/projects/${projectId}/cases`, data).then(r => r.data),
  get: (projectId, id) => api.get(`/projects/${projectId}/cases/${id}`).then(r => r.data),
  update: (projectId, id, data) => api.put(`/projects/${projectId}/cases/${id}`, data).then(r => r.data),
  delete: (projectId, id) => api.delete(`/projects/${projectId}/cases/${id}`),
  clone: (projectId, id) => api.post(`/projects/${projectId}/cases/${id}/clone`).then(r => r.data),
  history: (projectId, id) => api.get(`/projects/${projectId}/cases/${id}/history`).then(r => r.data),
  export: (projectId) => api.get(`/projects/${projectId}/cases/export`, { responseType: 'blob' }).then(r => r.data),
  reindex: (projectId) => api.post(`/projects/${projectId}/cases/reindex`).then(r => r.data),
};

export const plansApi = {
  list: (projectId) => api.get(`/projects/${projectId}/plans`).then(r => r.data),
  create: (projectId, data) => api.post(`/projects/${projectId}/plans`, data).then(r => r.data),
  get: (projectId, id) => api.get(`/projects/${projectId}/plans/${id}`).then(r => r.data),
  update: (projectId, id, data) => api.put(`/projects/${projectId}/plans/${id}`, data).then(r => r.data),
  delete: (projectId, id) => api.delete(`/projects/${projectId}/plans/${id}`),
  addCases: (projectId, id, caseIds) => api.post(`/projects/${projectId}/plans/${id}/cases`, { caseIds }).then(r => r.data),
  removeCases: (projectId, id, caseIds) => api.delete(`/projects/${projectId}/plans/${id}/cases`, { data: { caseIds } }),
};

export const executionsApi = {
  list: (projectId) => api.get(`/projects/${projectId}/executions`).then(r => r.data),
  create: (projectId, data) => api.post(`/projects/${projectId}/executions`, data).then(r => r.data),
  get: (projectId, id) => api.get(`/projects/${projectId}/executions/${id}`).then(r => r.data),
  update: (projectId, id, data) => api.put(`/projects/${projectId}/executions/${id}`, data).then(r => r.data),
  delete: (projectId, id) => api.delete(`/projects/${projectId}/executions/${id}`),
  listCases: (projectId, id) => api.get(`/projects/${projectId}/executions/${id}/cases`).then(r => r.data),
  updateCase: (projectId, execId, runCaseId, data) => api.put(`/projects/${projectId}/executions/${execId}/cases/${runCaseId}`, data).then(r => r.data),
  linkDefect: (projectId, execId, runCaseId, data) => api.post(`/projects/${projectId}/executions/${execId}/cases/${runCaseId}/defects`, data).then(r => r.data),
  getReport: (projectId, id) => api.get(`/projects/${projectId}/executions/${id}/report`).then(r => r.data),
};

export const dashboardApi = {
  getDashboard: (projectId) => api.get(`/projects/${projectId}/dashboard`).then(r => r.data),
  getTrends: (projectId, days) => api.get(`/projects/${projectId}/reports/trends`, { params: { days } }).then(r => r.data),
  getCoverage: (projectId) => api.get(`/projects/${projectId}/reports/coverage`).then(r => r.data),
};

export const jiraApi = {
  connect: (data) => api.post('/integrations/jira/connect', data).then(r => r.data),
  disconnect: (projectId) => api.delete(`/integrations/jira/disconnect/${projectId}`),
  searchIssues: (projectId, query) => api.get('/integrations/jira/issues', { params: { projectId, query } }).then(r => r.data),
  createIssue: (data) => api.post('/integrations/jira/issues', data).then(r => r.data),
  syncProject: (projectId) => api.get(`/integrations/jira/sync/${projectId}`).then(r => r.data),
  syncPlan: (projectId, planId) => api.post(`/integrations/jira/sync-plan/${projectId}/${planId}`).then(r => r.data),
  syncCase: (projectId, caseId) => api.post(`/integrations/jira/sync-case/${projectId}/${caseId}`).then(r => r.data),
  syncAllCases: (projectId) => api.post(`/integrations/jira/sync-all-cases/${projectId}`).then(r => r.data),
  syncExecution: (projectId, execId) => api.post(`/integrations/jira/sync-execution/${projectId}/${execId}`).then(r => r.data),
};

export const adminApi = {
  listUsers: (params) => api.get('/admin/users', { params }).then(r => r.data),
  createUser: (data) => api.post('/admin/users', data).then(r => r.data),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data).then(r => r.data),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  getStats: () => api.get('/admin/stats').then(r => r.data),
  getAuditLogs: (params) => api.get('/admin/audit-logs', { params }).then(r => r.data),
};
