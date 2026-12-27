# Leitura da Bíblia Genuss — versão web

Versão de navegador (pensada para iPhone/Safari) do aplicativo Android
**Leitura da Bíblia Genuss**. Mesma conta Google, mesmo Firebase/Firestore e
mesmas regras: programas, marcações (inclusive "lido juntos"),
comentários do dia, registro de leituras completas e convite por
código sincronizam com o Android — marcar aqui aparece lá, e
vice-versa.

## O que tem

- Divisão das leituras na lógica do Renato (v2.64): capítulo fechado é prioridade, capítulo longo divide
  no meio só quando equilibra com o vizinho, capítulo curto agrupa;
  programa já iniciado só muda de amanhã em diante, mesmo término,
  e a migração grava e sincroniza uma vez. Mesmo cálculo do Android.
- Início com banner roxo da marca e os programas: fotos/iniciais de quem participa, TAGs
  (% concluído, dias lidos, faltam, em dia/atrasado, ritmo ≈min/dia),
  leitura de hoje, marcar lido / lido juntos, 💭 comentário do dia e
  botão roxo do JW Library (abre a leitura do dia no aplicativo;
  sem ele, abre o mesmo trecho no jw.org) — também na programação
  completa e na leitura do dia, igual ao Android.
- Leitura do dia com o texto, 📋 copiar para ouvir (nome do programa +
  resumo + capítulos, pausa de 1s entre capítulos, sem números de
  versículo — mesmo formato do Android), A−/A＋.
- Programação completa (com "marcar todos" os atrasados), calendário,
  conquistas em quadradinhos de 3 colunas (mesmo critério do
  Android v2.53: melhor sequência, dias desde a primeira leitura
  registrada, Leitor rápido, Juntos até o fim, banner dourado
  persistente de conquista desbloqueada) e registro de leituras
  completas com calendário e término sugerido um ano depois.
  Ajustes em lista: cada subconfiguração abre tela própria com
  voltar, sem acordeão.
- Ajustes: conta/sincronização, criar/configurar programa (ritmo
  1–5 anos, começar de qualquer livro/capítulo, compartilhado),
  cor/traço/símbolo, gerar código de convite, entrar com código,
  sair do programa / excluir (dono).
- Bíblia Rápida enxuta (botão flutuante): buscar livro/capítulo/
  versículo com sugestões, capítulo inteiro com destaque, copiar.
- Instalável na tela de início do Safari (manifest + ícone Família
  Genuss, o mesmo do Android: Bíblia e calendário sobre cinza
  clarinho, borda cinza escuro e selinho laranja do Genuss). Abre offline depois da primeira preparação (shell em
  cache + dados locais + Bíblia indexada); sincronizar pede internet.

## Texto da Bíblia

O texto da Tradução do Novo Mundo **não** fica neste repositório. Na
primeira vez, o site baixa o EPUB do Drive do Renato pelo link de
leitura já aprovado na Bíblia Rápida, com o andamento do download na
tela, indexa no navegador e guarda no IndexedDB do aparelho. Sem
login do Drive, sem pedir arquivo; se o cache do navegador falhar,
o download acontece do mesmo jeito.

## Limites do navegador no iPhone

Sem widget, sem lembrete e sem notificação do amigo — o Safari não
oferece isso para site. Essas partes continuam só no Android.

## Arquivos

- `index.html` — estrutura e visual
- `logic.js` — lógica pura (porte de BibleSchedule, ProgramTags e
  ListeningText do Android; só tamanhos de capítulo, nenhum texto)
- `app.js` — interface, Firebase (Auth + Firestore) e EPUB/IndexedDB
- `sw.js`, `manifest.webmanifest`, `icon.svg`, `icon-192.png`
- `tests/logic.test.js` — `node tests/logic.test.js`

Publicação: GitHub Pages (branch `main`, raiz), como os outros sites.
