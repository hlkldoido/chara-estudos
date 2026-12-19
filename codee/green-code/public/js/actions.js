// Ações do usuário: falam com o servidor, atualizam o estado e deixam a Chara reagir.
import { api, ApiError } from './lib/api.js';
import * as brain from './lib/chara.js';
import { buildCtx, removeLog, removeProject, setGoal, setLog, setMeta, setProject, state, emit } from './store.js';
import { charaMem, say } from './ui/chara-ui.js';
import { notify } from './ui/dom.js';

const fail = (err) => {
  notify(err instanceof ApiError ? err.message : 'Algo deu errado. Tente de novo.', 'error');
  return false;
};

export async function saveLog(date, payload) {
  try {
    const ctxBefore = buildCtx();
    const prev = state.logs.find((l) => l.date === date) || null;
    const before = {
      totalDays: ctxBefore.stats.totalDays,
      missedRun: date === state.today ? ctxBefore.missed.run : 0,
    };
    const { log } = await api.putLog(date, payload);
    setLog(log);
    notify('Registro salvo');
    say(brain.onLog({ prev, log, before, ctx: buildCtx() }, charaMem()));
    return true;
  } catch (e) {
    return fail(e);
  }
}

export async function deleteLog(date) {
  try {
    await api.deleteLog(date);
    removeLog(date);
    notify('Registro excluído');
    say(brain.onLogDeleted(buildCtx()));
    return true;
  } catch (e) {
    return fail(e);
  }
}

export async function updateGoal(id, patch, from) {
  try {
    const { goal } = await api.putGoal(id, patch);
    setGoal(goal);
    notify('Meta salva');
    if (patch.progress !== undefined && from !== undefined) {
      say(brain.onGoal({ goal, from, to: goal.progress, ctx: buildCtx() }, charaMem()));
    }
    return true;
  } catch (e) {
    return fail(e);
  }
}

export async function saveProject(data, id = null) {
  try {
    const wasDone = id ? state.projects.find((p) => p.id === id)?.status === 'concluido' : false;
    const { project } = id ? await api.updateProject(id, data) : await api.createProject(data);
    setProject(project);
    notify(id ? 'Projeto atualizado' : 'Projeto adicionado');
    const kind = project.status === 'concluido' && !wasDone ? 'done' : id ? null : 'added';
    if (kind) say(brain.onProject({ kind, project, ctx: buildCtx() }, charaMem()));
    return project;
  } catch (e) {
    fail(e);
    return null;
  }
}

export async function deleteProject(id) {
  const project = state.projects.find((p) => p.id === id);
  try {
    await api.deleteProject(id);
    removeProject(id);
    notify('Projeto excluído');
    say(brain.onProject({ kind: 'deleted', project, ctx: buildCtx() }, charaMem()));
    return true;
  } catch (e) {
    return fail(e);
  }
}

export async function evaluateProject(id) {
  try {
    const { project } = await api.evaluateProject(id);
    setProject(project);
    say(brain.onProject({ kind: 'evaluated', project, score: project.evaluation?.nota_geral ?? 0, ctx: buildCtx() }, charaMem()));
    return { ok: true };
  } catch (e) {
    const noKey = e instanceof ApiError && e.code === 'ai_not_configured';
    say(brain.onProject({ kind: noKey ? 'no-key' : 'eval-fail', ctx: buildCtx() }, charaMem()));
    return { ok: false, message: e instanceof ApiError ? e.message : 'Algo deu errado. Tente de novo.', noKey };
  }
}

export async function saveProfile(profile) {
  try {
    await setMeta('profile', profile);
    emit();
    return true;
  } catch (e) {
    return fail(e);
  }
}
