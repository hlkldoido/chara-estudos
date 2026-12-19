// O "cérebro" da Chara. Todas as falas nascem do CONTEXTO real do painel (registros, sequência,
// metas, projetos) — nada de mensagem solta. É um módulo puro: recebe o contexto e devolve { text, mood }.
//
// Contexto (ctx):
//   { name, gender, today, hour, logs, stats, missed:{run,prevStreak}, goals, projects, studiedToday }
//
// Humores (mood) mudam a expressão do avatar: neutral | smug | happy | blush | angry | sad

// ── utilidades ──────────────────────────────────────────────────────────────
function hash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GENDER_WORDS = {
  m: { prog: 'programador', Menino: 'Menino' },
  f: { prog: 'programadora', Menino: 'Menina' },
  n: { prog: 'programador(a)', Menino: 'Pessoa' },
};

export function fill(template, ctx, extra = {}) {
  const g = GENDER_WORDS[ctx.gender] || GENDER_WORDS.n;
  const vars = { nome: ctx.name || 'você', ...g, ...extra };
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}

const pluralDias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

// Escolhe uma fala evitando as últimas já usadas (a memória guarda as 12 mais recentes).
function choose(pool, mem, rng = Math.random) {
  const recent = new Set(mem.recent || []);
  let options = pool.filter((t) => !recent.has(hash(t)));
  if (!options.length) options = pool;
  const text = options[Math.floor(rng() * options.length)];
  mem.recent = [...(mem.recent || []), hash(text)].slice(-12);
  return text;
}

// ── falas ───────────────────────────────────────────────────────────────────
const L = {
  // Quando NÃO estudou (comentário do dia seguinte)
  missed1: [
    'Ah, então decidiu tirar férias da programação? Que surpresa... incompetente.',
    'Mais um dia sem estudar? Impressionante sua capacidade de procrastinação.',
    'Você realmente acha que vai virar {prog} ficando parado?',
    'Até uma linha de código tem mais iniciativa que você.',
    'Vai continuar enrolando ou finalmente vai aprender alguma coisa?',
    'Ontem não teve nada. Nada! Nem um console.log pra contar história.',
  ],
  missedN: [
    '{n} dias sem abrir o editor. Eu contei, porque alguém aqui precisa contar.',
    '{n} dias sem estudar. Seu código está juntando poeira e eu estou perdendo a paciência.',
    'Já são {n} dias de enrolação. Não é drama, é matemática.',
    '{n} dias! Isso deixou de ser pausa e virou hobby de procrastinar.',
  ],
  missedBroke: [
    'Você tinha {prevStreak} dias seguidos e jogou tudo fora. Que desperdício, droga.',
    'Aquela sequência de {prevStreak} dias estava tão bonita... e você deixou morrer.',
  ],
  missedTail: [
    'Desse jeito você não vai chegar onde quer.',
    'Espero que amanhã você tenha uma desculpa melhor.',
    'Quero ver você provar que consegue.',
    'Hoje ainda dá tempo. Nem que sejam 15 minutinhos.',
  ],
  missedLong: [
    'Eu não desisti de você, tá? Então não ouse desistir de si mesmo. Abre o editor. Agora.',
    'Recomeçar dói menos do que parece. Um exercício pequeno hoje e a sequência volta a existir.',
  ],
  missedToday: [
    'Registrou que não estudou hoje? Pelo menos é honesto. Amanhã eu volto a falar disso.',
    'Hmph. Tá anotado: hoje foi um dia vazio. Amanhã eu cobro com juros.',
  ],

  missedPast: [
    'Anotado: esse dia ficou em branco. Passado é passado... mas o próximo depende de você.',
    'Tá registrado como dia sem estudo. Não vou fingir que isso não me incomoda.',
  ],

  // Quando estudou
  studied: [
    'Hmph! Finalmente fez alguma coisa útil.',
    'Até que você não é tão ruim assim.',
    '{Menino} inteligente... não se acostume com meus elogios.',
    'Um {prog} de verdade está começando a aparecer.',
    'Impressionante. Você realmente conseguiu!',
    'Registrado. E não, eu não fiquei feliz. Só... registrei.',
  ],
  studiedTail: [
    'Você será um grande {prog}!',
    'Continue assim. Não quero ver você desistindo.',
    'Talvez eu tenha subestimado suas habilidades.',
  ],
  firstEver: [
    'Primeiro registro! Hmph... todo mundo começa em algum lugar. Agora não me decepcione.',
    'Então o jogo começou. Primeiro dia anotado. Vou ficar de olho em você.',
  ],
  comeback: [
    'Voltou, é? Depois de {n} dias... tá, eu aceito. Mas não faça isso de novo.',
    'Olha só quem lembrou que o editor existe. Bem-vindo de volta. Não que eu tenha sentido falta.',
  ],
  longSession: [
    '{min} de código de uma vez? Quem é você e o que fez com o procrastinador?',
    '{min}! Tá bom, tá bom, fiquei impressionada. Só um pouquinho. Bebe água.',
  ],
  shortSession: [
    'Só {min}? Tá... é melhor que nada. Mas eu sei que dá pra mais.',
    '{min}. Foi um começo. Amanhã eu espero um pouco mais, combinado?',
  ],
  streak: {
    3: ['3 dias seguidos. Hmph, tá virando hábito. Não estrague.'],
    7: ['Uma semana inteira! Eu... tá, isso foi bom. Não vou repetir.'],
    14: ['14 dias seguidos. Duas semanas. Estou começando a achar que você é sério.'],
    21: ['21 dias! Dizem que é assim que um hábito nasce. Eu não disse nada, hein.'],
    30: ['30 dias sem falhar. Eu retiro o que disse sobre você... só uma parte.'],
    50: ['50 dias. Cinquenta! Quem diria... tá, estou orgulhosa. Esquece que eu falei isso.'],
    100: ['100 dias seguidos. Cem. Você é oficialmente irritante de tão bom. Parabéns.'],
  },
  lang: {
    javascript: ['JavaScript hoje. Lembre: === e não ==, ou eu mesma te corrijo.'],
    python: ['Python, é? Indentação errada e eu vou notar.'],
    html: ['HTML hoje. Estrutura primeiro, enfeite depois. Tags bem fechadas, por favor.'],
    css: ['CSS hoje. Centralizar uma div: o boss final de todo iniciante. Boa sorte.'],
  },

  // Metas
  goalUp: [
    '{lang} subiu para {p}%. Devagar, mas está andando.',
    '+{d} pontos em {lang}. Hmph, continue assim.',
  ],
  goalMilestone: {
    25: '{lang} em 25%. Um quarto do caminho. O pior já passou... mentira, o pior ainda vem.',
    50: '{lang} chegou na metade! Agora não é hora de relaxar, é hora de acelerar.',
    75: '{lang} em 75%. Falta pouco. Não ouse parar agora.',
  },
  goalDone: [
    '{lang} em 100%! ...Tá. Parabéns. Escolhe a próxima meta antes que eu escolha por você.',
  ],
  goalDown: [
    'Diminuiu o progresso de {lang}? Tudo bem, ser honesto consigo mesmo é raro. Mas vai lá recuperar.',
  ],

  // Projetos
  projectAdded: [
    'Projeto novo: "{name}". Ideias são baratas. Quero ver código.',
    '"{name}" adicionado. Agora termina, em vez de só começar mais um.',
  ],
  projectDone: [
    '"{name}" concluído! Um projeto terminado vale mais que dez abandonados. Orgulho... discreto.',
  ],
  projectEval: {
    high: ['Nota {s} para "{name}". Tá bom, hmph, até eu gostei. Leia as sugestões, sempre dá pra melhorar.'],
    mid: ['Nota {s} para "{name}". Dá pra melhorar, e a avaliação mostra como. Leia com calma.'],
    low: ['Nota {s} para "{name}". Não é o fim do mundo: é um mapa do que estudar. Bora corrigir.'],
  },
  evalNoKey: [
    'Sem chave de API eu não consigo avaliar nada. Abre o arquivo .env e cola a ANTHROPIC_API_KEY. Eu espero.',
  ],
  evalFail: ['A avaliação falhou, e não foi culpa minha. Veja o aviso acima e tente de novo.'],

  // Ambiente (comentários espontâneos)
  idleToday: [
    'Já são {h}h e nada registrado hoje. O relógio não vai esperar você.',
    'Hoje ainda não teve estudo. Faltam algumas horas... aproveita.',
  ],
  idleStreak: ['Sua sequência de {n} dias está em jogo hoje. Registra antes de dormir, ou ela morre.'],
  idleGoal: ['{lang} está em {p}%, a meta mais atrasada. Quem sabe hoje?'],
  idleProject: ['"{name}" nunca foi avaliado. Tá com medo da nota?'],
  idleGeneric: [
    'Código não se escreve sozinho. Infelizmente para você.',
    'Pequeno e constante vence grande e esporádico. Anota isso.',
    'Beba água. Sério. Não quero um {prog} desidratado.',
    'Sabia que ler o erro com atenção resolve metade dos bugs? A outra metade é ponto e vírgula.',
  ],
  sections: {
    metas: 'Suas metas. Se a barra não anda, o problema não é a barra.',
    semana: 'A semana. Clique num dia para registrar. Sim, eu vou ler tudo.',
    mes: 'O mês inteiro, sem como esconder os buracos. Verdes são bons. Cinzas... eu conto.',
    stats: 'Os números não mentem. Eu, às vezes, finjo que não me importo.',
    projetos: 'Aqui moram seus projetos. Mande o código que eu... quer dizer, a IA avalia sem dó.',
    chara: 'Ah, veio falar comigo. Pode perguntar. Mas não prometo ser simpática.',
  },
};

// ── saudação (estável durante o dia: usa um sorteio "semeado" pela data) ───
export function greeting(ctx, mem) {
  const rng = mulberry32(hash(ctx.today + (ctx.name || '') + (ctx.studiedToday ? 'S' : 'N') + ctx.missed.run));
  const h = ctx.hour;
  const hello = h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : h >= 18 && h < 23 ? 'Boa noite' : 'Ainda de pé';
  const title = `${hello}, ${ctx.name || 'programador'}.`;
  const seededPick = (pool) => fill(pool[Math.floor(rng() * pool.length)], ctx, ctxVars(ctx));

  const noHistory = !ctx.logs.length;
  const todayLog = ctx.logs.find((l) => l.date === ctx.today);
  let text;
  let mood = 'neutral';

  if (noHistory) {
    text = `Então é você que vai virar ${fill('{prog}', ctx)}? Hmph. Registre seu primeiro dia na semana aí embaixo e eu começo a te cobrar.`;
    mood = 'smug';
  } else if (ctx.studiedToday) {
    text = `${seededPick(L.studied)} ${ctx.stats.currentStreak >= 2 ? `${pluralDias(ctx.stats.currentStreak)} seguidos. ` : ''}${seededPick(L.studiedTail)}`;
    mood = 'blush';
  } else if (todayLog && !todayLog.studied) {
    text = seededPick(L.missedToday);
    mood = 'sad';
  } else if (ctx.missed.run >= 1) {
    const n = ctx.missed.run;
    const head = n === 1 ? seededPick(L.missed1) : seededPick(L.missedN);
    const broke = ctx.missed.prevStreak >= 3 && n <= 2 ? ' ' + seededPick(L.missedBroke) : '';
    const tail = n >= 4 ? seededPick(L.missedLong) : seededPick(L.missedTail);
    text = `${head}${broke} ${tail}`;
    mood = n >= 3 ? 'angry' : 'smug';
  } else {
    // Estudou ontem, hoje ainda não.
    const s = ctx.stats.currentStreak;
    text = s >= 2
      ? `Você está com ${pluralDias(s)} seguidos. Hoje, vai manter a sequência ou vai amarelar?`
      : 'Ontem foi bom. Hoje, vai repetir ou foi sorte de principiante?';
    mood = 'smug';
  }

  const lowest = [...ctx.goals].sort((a, b) => a.progress - b.progress)[0];
  if (lowest && !noHistory && rng() < 0.4 && lowest.progress < 100) {
    text += ` Aliás, ${lowest.name} está em ${lowest.progress}%. Dá uma olhada nisso.`;
  }
  return { title, text, mood };
}

const ctxVars = (ctx) => ({ n: ctx.missed.run, prevStreak: ctx.missed.prevStreak });

// ── reações a eventos ───────────────────────────────────────────────────────
// prev = registro anterior do mesmo dia (ou null); log = novo registro; ctx = contexto DEPOIS da mudança.
export function onLog({ prev, log, before, ctx }, mem) {
  if (!log.studied) {
    const pool = log.date === ctx.today ? L.missedToday : L.missedPast;
    return { text: fill(choose(pool, mem), ctx), mood: 'sad' };
  }

  const parts = [];
  let mood = 'blush';
  const isNewStudy = !prev || !prev.studied;

  if (isNewStudy && before.totalDays === 0) {
    parts.push(choose(L.firstEver, mem));
  } else if (isNewStudy && before.missedRun >= 2) {
    parts.push(fill(choose(L.comeback, mem), ctx, { n: before.missedRun }));
    mood = 'smug';
  } else if (!isNewStudy) {
    parts.push('Atualizou o registro. Conferindo detalhes, hein? Gosto disso.');
  } else {
    parts.push(choose(L.studied, mem));
  }

  const streak = ctx.stats.currentStreak;
  mem.milestones ||= [];
  if (isNewStudy && log.date === ctx.today && L.streak[streak] && !mem.milestones.includes(streak)) {
    parts.push(L.streak[streak][0]);
    mem.milestones.push(streak); // cada marco é comemorado uma vez só
    mood = 'happy';
  } else if (isNewStudy && streak >= 2) {
    parts.push(`${pluralDias(streak)} seguidos.`);
  }

  if (log.minutes >= 120) {
    parts.push(fill(choose(L.longSession, mem), ctx, { min: minutesText(log.minutes) }));
    mood = 'happy';
  } else if (log.minutes < 20) {
    parts.push(fill(choose(L.shortSession, mem), ctx, { min: minutesText(log.minutes) }));
  }

  const langLine = L.lang[log.language];
  if (langLine && parts.length < 3) parts.push(langLine[0]);

  if (parts.length < 3) parts.push(choose(L.studiedTail, mem));
  return { text: parts.map((p) => fill(p, ctx)).join(' '), mood };
}

const minutesText = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`);

export function onLogDeleted(ctx) {
  return { text: fill('Apagou o registro? Sem problema... mas eu me lembro do que vi, {nome}.', ctx), mood: 'smug' };
}

export function onGoal({ goal, from, to, ctx }, mem) {
  const vars = { lang: goal.name, p: to, d: to - from };
  if (to >= 100 && from < 100) return { text: fill(choose(L.goalDone, mem), ctx, vars), mood: 'happy' };
  for (const m of [75, 50, 25]) {
    if (to >= m && from < m) return { text: fill(L.goalMilestone[m], ctx, vars), mood: 'happy' };
  }
  if (to > from) return { text: fill(choose(L.goalUp, mem), ctx, vars), mood: 'blush' };
  if (to < from) return { text: fill(choose(L.goalDown, mem), ctx, vars), mood: 'neutral' };
  return null;
}

export function onProject({ kind, project, score, ctx }, mem) {
  const vars = { name: project?.name || 'projeto', s: score };
  switch (kind) {
    case 'added': return { text: fill(choose(L.projectAdded, mem), ctx, vars), mood: 'smug' };
    case 'done': return { text: fill(choose(L.projectDone, mem), ctx, vars), mood: 'happy' };
    case 'evaluated': {
      const pool = score >= 7.5 ? L.projectEval.high : score >= 5 ? L.projectEval.mid : L.projectEval.low;
      return { text: fill(choose(pool, mem), ctx, { ...vars, s: String(score).replace('.', ',') }), mood: score >= 7.5 ? 'happy' : 'neutral' };
    }
    case 'no-key': return { text: choose(L.evalNoKey, mem), mood: 'angry' };
    case 'eval-fail': return { text: choose(L.evalFail, mem), mood: 'sad' };
    case 'deleted': return { text: fill('"{name}" foi embora. Espero que tenha sido por boas razões e não por preguiça.', ctx, vars), mood: 'neutral' };
    default: return null;
  }
}

export const sectionLine = (id, ctx) => (L.sections[id] ? { text: fill(L.sections[id], ctx), mood: 'neutral' } : null);

// Comentário espontâneo, escolhido pelo que está acontecendo AGORA no painel.
export function ambient(ctx, mem) {
  const options = [];
  if (!ctx.studiedToday && ctx.hour >= 17 && ctx.logs.length) {
    options.push({ pool: L.idleToday, vars: { h: ctx.hour } });
    if (ctx.stats.currentStreak >= 3) options.push({ pool: L.idleStreak, vars: { n: ctx.stats.currentStreak } });
  }
  const lowest = [...ctx.goals].sort((a, b) => a.progress - b.progress)[0];
  if (lowest && lowest.progress < 100) options.push({ pool: L.idleGoal, vars: { lang: lowest.name, p: lowest.progress } });
  const unevaluated = ctx.projects.find((p) => !p.evaluation && p.status !== 'ideia');
  if (unevaluated) options.push({ pool: L.idleProject, vars: { name: unevaluated.name } });
  options.push({ pool: L.idleGeneric, vars: {} });
  const pick = options[Math.floor(Math.random() * options.length)];
  return { text: fill(choose(pick.pool, mem), ctx, pick.vars), mood: 'neutral' };
}

// ── frases-resposta dos botões e do chat ───────────────────────────────────
export function status(ctx) {
  const s = ctx.stats;
  if (!ctx.logs.length) return { text: 'Você não tem nenhum registro ainda. Não há o que avaliar além da sua coragem de começar.', mood: 'smug' };
  const goals = ctx.goals.map((g) => `${g.name} ${g.progress}%`).join(', ');
  const last = ctx.lastStudied ? ctx.lastStudiedLabel : 'nunca';
  const parts = [
    `Sequência atual: ${pluralDias(s.currentStreak)} (recorde: ${pluralDias(s.longestStreak)}).`,
    `Total: ${s.totalDays} ${s.totalDays === 1 ? 'dia estudado' : 'dias estudados'}, último em ${last}.`,
    s.consistency !== null ? `Consistência: ${s.consistency}%.` : '',
    `Metas: ${goals}.`,
    s.consistency !== null && s.consistency >= 70 ? 'Nada mal. Não se acostume.' : 'Dá pra melhorar, e você sabe disso.',
  ];
  return { text: parts.filter(Boolean).join(' '), mood: s.consistency >= 70 ? 'blush' : 'smug' };
}

export function motivate(ctx, mem) {
  const pool = [
    'Você não precisa de motivação, precisa de 25 minutos e um editor aberto. A motivação aparece depois.',
    'Todo {prog} que você admira já viu a tela de erro mais vezes que você. Continue.',
    'Um exercício pequeno hoje vale mais que um plano gigante amanhã.',
    'Travou? Ótimo: é aí que o cérebro aprende. Respire e quebre o problema em pedaços menores.',
    'Eu cobro porque acredito em você. Só não conte pra ninguém que eu disse isso.',
  ];
  return { text: fill(choose(pool, mem), ctx), mood: 'blush' };
}

export function roast(ctx, mem) {
  const pool = [
    'Seu histórico de "vou estudar depois" é mais longo que o seu histórico de commits.',
    'Se procrastinar fosse linguagem de programação, você já estaria sênior.',
    'Seu código tem menos bugs que suas desculpas, e isso é uma pena para os dois.',
    'Você abre o editor só para olhar? Ele não morde, juro.',
    'Tá, vou pegar leve: você é incrível... em encontrar motivo para estudar só amanhã.',
  ];
  return { text: fill(choose(pool, mem), ctx) + ' Agora prove que eu estou errada.', mood: 'smug' };
}

export function focus(ctx) {
  const open = ctx.goals.filter((g) => g.progress < 100).sort((a, b) => a.progress - b.progress);
  if (!open.length) return { text: 'Todas as metas em 100%?! Então crie metas maiores. Projetos de verdade esperam por você.', mood: 'happy' };
  const g = open[0];
  const tip = {
    javascript: 'Que tal um mini-projeto: uma lista de tarefas com localStorage?',
    python: 'Resolva 3 exercícios curtos de lista e dicionário hoje.',
    html: 'Monte uma página inteira só com HTML semântico, sem CSS.',
    css: 'Refaça um layout com Flexbox e depois com Grid. Compare.',
  }[g.key] || 'Escolha um exercício pequeno e termine hoje.';
  return { text: `Seu foco é ${g.name}, parado em ${g.progress}%. ${tip}`, mood: 'neutral' };
}

const DISTRESS = /(me matar|suic[ií]d|n[aã]o quero (mais )?viver|quero morrer|acabar com (tudo|minha vida)|me machucar|automutila)/i;
const GIVE_UP = /(desist|n[aã]o consigo|sou burr|sou in[uú]til|n[aã]o sirvo|odeio programar)/i;
const EXCUSE = /(desculp|cansad|sem tempo|pregui|amanh[aã]|n[aã]o deu|esqueci|depois eu)/i;
const GREET = /^(oi|ol[aá]|e a[ií]|bom dia|boa tarde|boa noite|hey|eae)\b/i;
const THANKS = /(obrigad|valeu|brigad)/i;

// Resposta do campo de texto. É uma conversa por regras (não é IA): ela reconhece intenções simples.
export function reply(text, ctx, mem) {
  const t = text.trim();
  if (!t) return null;

  // Segurança em primeiro lugar: aqui a personagem sai de cena.
  if (DISTRESS.test(t)) {
    return {
      mood: 'sad',
      text: 'Ei. Vou deixar o personagem de lado por um momento. O que você escreveu me preocupa de verdade. Se você está pensando em se machucar, ligue agora para o CVV, no 188 (24 horas, gratuito), ou fale com alguém de confiança. Se houver risco imediato, ligue 192 (SAMU). Você não precisa passar por isso sozinho(a). O código pode esperar.',
    };
  }
  if (GIVE_UP.test(t)) {
    return {
      mood: 'blush',
      text: fill('Ei, {nome}... aprender a programar é frustrante mesmo. Todo mundo trava, inclusive quem você admira. Não é falta de capacidade, é parte do processo. Respira, escolhe um problema pequenininho e resolve só ele hoje. Eu estou aqui. (Não conte que eu disse isso.)', ctx),
    };
  }
  if (EXCUSE.test(t)) {
    return { mood: 'angry', text: fill(choose([
      'Isso me soou como uma desculpa. E olha que eu conheço todas. Quinze minutos. Só isso.',
      'Desculpa? Eu tenho uma lista delas, e a sua não é original. Abre o editor.',
      'Tá bom, "{nome}". Mas amanhã quero um motivo melhor, ou melhor ainda: quero um commit.',
    ], mem), ctx) };
  }
  if (THANKS.test(t)) return { mood: 'blush', text: 'Hmph. Não precisa agradecer. Só estude. É o melhor agradecimento.' };
  if (GREET.test(t)) return { mood: 'smug', text: fill('Oi, {nome}. Veio conversar ou veio estudar? Eu prefiro a segunda.', ctx) };
  if (/(como (eu )?estou|meu progresso|status|resumo)/i.test(t)) return status(ctx);
  if (/(foco|o que (eu )?estudo|estudar o que|por onde)/i.test(t)) return focus(ctx);
  if (/(motiv|anima|for[cç]a)/i.test(t)) return motivate(ctx, mem);
  if (/(sequ[eê]ncia|streak)/i.test(t)) {
    const s = ctx.stats;
    return { mood: 'neutral', text: `Sequência atual: ${pluralDias(s.currentStreak)}. Recorde: ${pluralDias(s.longestStreak)}.${s.currentStreak < s.longestStreak ? ' Dá pra bater o recorde, se você parar de enrolar.' : ''}` };
  }
  return { mood: 'smug', text: choose([
    'Não entendi. Tente: "como estou?", "qual meu foco?" ou "me motiva". Eu sou tsundere, não telepata.',
    'Hm? Fale de estudo, metas, sequência ou projetos. Eu conheço bem esses assuntos.',
  ], mem) };
}

export const INTRO_FIRST_VISIT = {
  text: 'Eu sou a CHARA. Vou acompanhar sua jornada, cobrar sua consistência e... reconhecer suas conquistas, se você merecer. Antes: como devo te chamar?',
  mood: 'smug',
};
