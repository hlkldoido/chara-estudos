# GREEN CODE

Painel pessoal de estudos de programação: metas, calendário semanal e mensal, estatísticas, projetos avaliados por IA e a **Chara**, que cobra sua consistência (e comemora, disfarçando).

Tudo roda no seu computador. Os dados ficam num banco **SQLite** (`data/greencode.db`).

## Como rodar

Você precisa do **Node.js 22.13 ou mais novo** (https://nodejs.org). Não há nada para instalar com `npm install`: o projeto não usa dependências externas.

```bash
cd green-code
npm start
```

Abra **http://localhost:3000**. Na primeira vez a Chara pergunta como te chamar.

Para parar: `Ctrl + C` no terminal. Seus dados continuam salvos.

## Ligar a avaliação de projetos por IA

O botão **AVALIAR MEU PROJETO** chama a API da Anthropic de verdade, passando pelo servidor. A chave **nunca** vai para o navegador.

1. Crie uma chave em https://console.anthropic.com/
2. Copie o arquivo de exemplo: `cp .env.example .env` (no Windows: `copy .env.example .env`)
3. Abra o `.env` e cole a chave em **`ANTHROPIC_API_KEY=`**
4. Reinicie o servidor (`Ctrl + C`, depois `npm start`)

Sem a chave, o site funciona normalmente. Só a avaliação avisa que a IA não está configurada. Usar a API tem custo por uso, cobrado pela Anthropic.

O arquivo `.env` está no `.gitignore`, então não vai para o GitHub por engano.

## O que tem em cada parte

| Seção | O que faz |
|---|---|
| Saudação | A Chara comenta seu dia (estudou, não estudou, sequência, metas) e mostra seu nível (LV) |
| Nossas metas | JavaScript, Python, HTML e CSS com barra, %, dias estudados, nome editável. Salva sozinho |
| Nossa semana | Segunda a domingo. Clique num dia para registrar linguagem, tempo e anotações |
| Nosso mês | Calendário completo, navegação entre meses, tons de verde por tempo estudado, resumo do mês |
| Nossos números | Dias, sequência atual e maior, horas, projetos concluídos, consistência, linguagem mais estudada, gráficos |
| Meus projetos | Cadastro com código e GitHub, status e avaliação por IA (7 critérios) |
| Fale com a Chara | Conversa por botões e texto. Ela também aparece em balões ao longo da navegação |

### Como a Chara decide o que falar

Nenhuma fala é aleatória solta. Ela lê seus registros: sequência atual, dias parados, último dia estudado, linguagens, metas e projetos. Se você não estudou, ela comenta **no dia seguinte**, logo na saudação do topo. A conversa por texto reconhece intenções simples (desculpas, desânimo, "como estou?"). **Não é uma IA**, é um conjunto de regras. Se alguém escrever algo que indique risco de se machucar, ela sai do personagem e indica o CVV (188) e o SAMU (192).

### Regras de data

- Um dia é uma data `AAAA-MM-DD` no fuso do seu computador. A virada do dia é detectada com a página aberta.
- Dia sem registro **depois** do seu primeiro registro conta como dia sem estudo. Dias **antes** do primeiro registro não contam.
- A sequência atual não quebra enquanto o dia de hoje não acabou: se hoje ainda não tem registro, ela continua a partir de ontem.
- Consistência = dias estudados ÷ dias desde o primeiro registro.

## Estrutura

```
green-code/
├── server/
│   ├── server.js     servidor HTTP (site + API), cabeçalhos de segurança
│   ├── routes.js     rotas da API
│   ├── db.js         SQLite: criação das tabelas
│   ├── validate.js   validação de tudo que chega do navegador
│   ├── ai.js         integração com a API de IA (chave só aqui)
│   └── config.js     lê o .env
├── public/
│   ├── index.html
│   ├── css/          tokens, base, componentes, seções, Chara
│   └── js/
│       ├── app.js, store.js, actions.js
│       ├── lib/      dates, stats, chara (falas), api, criteria   (lógica pura, testada)
│       └── ui/       uma peça por seção, janelas, avatar, gráficos
├── tests/            testes automáticos
├── data/             banco SQLite (criado sozinho)
└── .env.example      modelo de configuração
```

## Testes

```bash
npm test
```

Cobrem datas (inclusive horário de verão), sequências, consistência, XP, as falas da Chara, toda a API com banco em memória e a integração com a IA usando um servidor de IA falso (a chave nunca aparece nas respostas nem nos arquivos do site).

## Backup e dados

Copie o arquivo `data/greencode.db` para guardar tudo (registros, metas, projetos, avaliações). Para recomeçar do zero, pare o servidor e apague esse arquivo.

## Segurança

- O servidor escuta só em `127.0.0.1` (apenas o seu computador) e recusa pedidos com `Host` estranho.
- Escritas exigem `Content-Type: application/json`, o que impede outros sites de enviarem formulários para o seu servidor local.
- O navegador nunca recebe a chave de IA. Todo texto vindo do banco é escapado antes de aparecer na tela.
- Não há login: se você colocar `HOST=0.0.0.0` no `.env`, qualquer pessoa na sua rede acessa seus dados. Não faça isso numa rede que não seja sua.

## A imagem da Chara

A imagem fica em `public/assets/chara.png` (PNG com fundo transparente). Para trocar a arte, basta substituir esse arquivo, sem mexer no código.

- **Mascote flutuante:** a Chara fica sempre na tela. **Arraste** com o mouse ou o dedo; ela lembra onde você a deixou (neste navegador). Com ela focada, as **setas do teclado** também a movem (Shift = passo maior). Um clique simples abre a conversa.
- **Humor:** o desenho é um só, mas o humor muda o movimento: pula quando está feliz, treme quando está irritada, murcha quando está decepcionada, inclina a cabeça quando está convencida.
- **Referências a Undertale:** caixas de diálogo com `*`, coração pixelado e "LV" no lugar de "nível".


---

## Hospedagem no Render + Supabase (PostgreSQL)

Esta versão mantém todo o frontend original (`public/`) sem alterações visuais. O backend agora usa PostgreSQL via `pg`, compatível com o Supabase.

### Desenvolvimento local
1. Instale Node.js 22.13 ou superior.
2. Copie `.env.example` para `.env`.
3. No `.env`, informe `DATABASE_URL` com a URI **Session pooler** do Supabase (não publique esse arquivo).
4. Execute `npm install` e depois `npm start`.
5. Abra `http://localhost:3000`.

### Render
- Root Directory: `codee/green-code` (se o repositório continuar com essa estrutura)
- Build Command: `npm install`
- Start Command: `npm start`
- Instance Type: Free
- Environment Variables:
  - `HOST` = `0.0.0.0`
  - `DATABASE_URL` = URI Session pooler do Supabase (cole diretamente no painel do Render; nunca no GitHub)
  - `ANTHROPIC_API_KEY` = opcional; só é necessária para avaliação de projetos por IA.

Na primeira inicialização, o servidor cria automaticamente as tabelas `goals`, `logs`, `projects` e `meta`, além das quatro metas padrão.

### Observações importantes
- O frontend foi preservado; calendário, metas, projetos, estatísticas e Chara continuam usando as mesmas rotas `/api`.
- O banco é compartilhado por todos que acessarem o mesmo endereço.
- Este projeto ainda não possui autenticação. Qualquer pessoa que descobrir o endereço público poderá visualizar e modificar os mesmos dados. Compartilhe o endereço apenas com pessoas de confiança; antes de publicar amplamente, implemente login/proteção.
- O plano gratuito do Render pode suspender o serviço após inatividade. O banco Supabase mantém os dados independentemente das reinicializações do servidor.
- `npm test` executa os testes de lógica do frontend. A antiga suíte de API foi escrita para SQLite e precisa ser atualizada para rodar contra um banco PostgreSQL de teste.
