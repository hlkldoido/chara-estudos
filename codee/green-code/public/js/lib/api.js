// Cliente da API do servidor. O navegador nunca fala direto com a IA: tudo passa pelo backend.
export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Sem conexão com o servidor. Ele está rodando? (npm start)', 0, 'offline');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Erro ${res.status}`, res.status, data.code);
  return data;
}

export const api = {
  state: () => request('GET', '/api/state'),
  putLog: (date, log) => request('PUT', `/api/logs/${date}`, log),
  deleteLog: (date) => request('DELETE', `/api/logs/${date}`),
  putGoal: (id, patch) => request('PUT', `/api/goals/${id}`, patch),
  createProject: (p) => request('POST', '/api/projects', p),
  updateProject: (id, p) => request('PUT', `/api/projects/${id}`, p),
  deleteProject: (id) => request('DELETE', `/api/projects/${id}`),
  evaluateProject: (id) => request('POST', `/api/projects/${id}/evaluate`, {}),
  putMeta: (key, value) => request('PUT', `/api/meta/${key}`, { value }),
};
