"use strict";
/* Leitura da Bíblia Genuss — versão web (iPhone/navegador).
   Mesma conta Google, mesmo Firebase/Firestore e mesmas regras do
   aplicativo Android: programas, marcações, comentários e registro
   sincronizam entre os aparelhos. O texto da Bíblia NÃO fica neste
   site: na primeira vez ele baixa o EPUB do Drive do Renato pela API do Drive
   com o token da conta logada (mesma rota da Bíblia Rápida), indexa e guarda no navegador
   (IndexedDB). Sem widget/lembrete/notificação do amigo: o navegador
   do iPhone não oferece isso para site. */
const LB = window.LB;
const firebaseConfig = {
      apiKey: "AIzaSyCWrA3axgkVdb4W0oH_7BubIvM9P5zgUeY",
      authDomain: "jogo-abc-e1d09.firebaseapp.com",
      projectId: "jogo-abc-e1d09",
      storageBucket: "jogo-abc-e1d09.firebasestorage.app",
      messagingSenderId: "833694130926",
      appId: "1:833694130926:web:f6bf540fd2e8e7345a89ff",
      measurementId: "G-QGWTPPQ2Q6"
    };
const SHARED_EPUB_ID = "17wP6GIlBRCMBLheHgKmwN17-cNbNZYtu";
/* Mesma rota comprovada da Bíblia Rápida: API do Drive com o token
   da conta Google logada (o fetch direto do link falha por CORS). */
const GOOGLE_OAUTH_CLIENT_ID = "833694130926-org4agvtgpdrnkarah9o37dt46bkalpb.apps.googleusercontent.com";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const PALETTE = [0xFF2563EB, 0xFF7C3AED, 0xFF059669, 0xFFF59E0B, 0xFFDB2777, 0xFF0891B2, 0xFFEA580C, 0xFF4F46E5];
const PALETTE_NAMES = ["Azul", "Roxo", "Verde", "Dourado", "Rosa", "Turquesa", "Laranja", "Índigo"];
const STROKES = ["Pontilhado", "Linha completa", "Onda", "Preenchido"];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>\"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cssColor = argb => "#" + (argb >>> 0).toString(16).padStart(8, "0").slice(2);
function blend(argb, whiteRatio) {
  const r = (argb >> 16) & 255, g = (argb >> 8) & 255, b = argb & 255;
  const m = c => Math.round(c + (255 - c) * whiteRatio);
  return "rgb(" + m(r) + "," + m(g) + "," + m(b) + ")";
}
let toastTimer = null;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 3400);
}
let syncbarTimer = null;
function syncbar(msg, cls) {
  const b = $("#syncbar");
  if (!msg) { b.classList.add("hidden"); return; }
  b.textContent = msg; b.className = cls || "";
  clearTimeout(syncbarTimer);
  if (cls === "ok") syncbarTimer = setTimeout(() => b.classList.add("hidden"), 2200);
}

/* ---------- estado local (cache por conta) ---------- */
let user = null;              // {uid,name,email,photo}
let state = null;             // cache da conta atual
let screen = "home";          // home|calendar|achievements|settings|reading|schedule|quick
let readingCtx = null;        // {cloudId,date,origin}
let scheduleCtx = null;       // {cloudId}
let calMonth = null;          // "yyyy-mm"
let calDay = LB.todayLocal();
let settingsSub = null;   // subconfiguração aberta (null = lista dos Ajustes)
let settingsProgram = null; // programa aberto nos Ajustes (null = lista de programas)
let expandedReading = -1;    // leitura com detalhes abertos na linha do tempo
let bible = null;             // {books:[{chapters:[[versos]]}]}
let bibleState = "idle";      // idle|loading|ready|error
let bibleProgress = "";
let bibleBarPct = 4;        // largura da barra de preparação (%)
const commentDrafts = {};
const editingComments = new Set(); // tela limpa: edição só ao tocar em Editar

function emptyState() {
  return { programs: [], marks: {}, comments: {}, userDoc: null,
    watermarks: {}, pending: [], pendingLeave: [], lastSync: 0, settings: {}, fontSize: 18,
    opSeq: 0, achSeen: null, achPending: [], achAutoRegistered: [],
    achDates: {} };
}
function stateKey(uid) { return "lb-web-state-" + uid; }
function loadState(uid) {
  let loaded;
  try { loaded = Object.assign(emptyState(), JSON.parse(localStorage.getItem(stateKey(uid)) || "null") || {}); }
  catch (e) { loaded = emptyState(); }
  /* Fila antiga sem versão: numera agora para a versão de cada
     operação ser única nesta conta (ver queueOp/dropOps). */
  if (!Array.isArray(loaded.pending)) loaded.pending = [];
  /* Fila gravada pela versão antiga pode trazer tentativa de
     convidado migrando programa alheio: descarta antes de qualquer
     envio e desfaz o efeito local, pra não sobrescrever o dono
     nem entrar em loop de recusa. */
  const foreign = loaded.pending.filter(op => LB.isForeignProgramOp(op, uid));
  if (foreign.length) {
    loaded.pending = loaded.pending.filter(op => !LB.isForeignProgramOp(op, uid));
    if (Array.isArray(loaded.programs)) {
      for (const op of foreign) {
        if (!op.prev) continue;
        const i = loaded.programs.findIndex(p => p.cloudId === op.cloudId);
        if (i >= 0) loaded.programs[i] = op.prev;
      }
    }
  }
  let seq = Number(loaded.opSeq) || 0;
  for (const op of loaded.pending) {
    if (!Number.isFinite(op.v)) op.v = ++seq;
    else if (op.v > seq) seq = op.v;
  }
  loaded.opSeq = seq;
  return loaded;
}
/* Trava de geração por conta: cada troca de conta (entrar, sair ou
   trocar de uid) aumenta authGen. Sincronização e envio da fila
   capturam um contexto {uid, gen, user, state} ao começar e só
   aplicam resultado/enviam enquanto ele continuar sendo o atual;
   se a conta trocou no meio, o trabalho velho para sem tocar no
   estado nem na fila da conta nova. */
let authGen = 0;
function currentCtx() {
  return user && state ? { uid: user.uid, gen: authGen, user: Object.assign({}, user), state } : null;
}
function isCurrentCtx(ctx) {
  return !!ctx && !!user && user.uid === ctx.uid && authGen === ctx.gen && state === ctx.state;
}
function saveStateFor(ctx) {
  if (!ctx || !ctx.state) return;
  try { localStorage.setItem(stateKey(ctx.uid), JSON.stringify(ctx.state)); } catch (e) {}
}
function saveState() {
  const ctx = currentCtx();
  if (ctx) saveStateFor(ctx);
}
const snap = o => o == null ? o : JSON.parse(JSON.stringify(o));
const programById = cloudId => state.programs.find(p => p.cloudId === cloudId) || null;
let migratingSegments = false;
/* Migração que a nuvem recusou de vez nesta abertura
   (cloudId + segmentos antigos): não tenta de novo a cada
   redesenho — era isso que fazia aviso e gasto de cota em loop.
   Na próxima abertura tenta uma vez outra vez. */
const migrationRefused = new Set();
function segmentsOf(p) {
  const parsed = LB.parseSegments(p.segments);
  if (!parsed) {
    return LB.initialFrom(p.startDate || LB.todayLocal(), p.startChapter || 0, p.years || 1);
  }
  /* Lógica do Renato (v2.64): programa já iniciado ganha segmento
     novo de amanhã em diante, sem mexer no lido nem no término.
     Só o dono aplica e grava essa migração, uma vez; convidado vê
     a divisão atual, igual à do dono, até o segmento novo chegar
     pela sincronização — sem gravar no programa alheio, sem loop
     de recusa e sem sobrescrever edição do dono. */
  const isOwner = !!(user && p.ownerUid === user.uid);
  if (isOwner && migrationRefused.has(p.cloudId + "|" + p.segments)) return parsed;
  const { segments, applyMigration } =
    LB.segmentsForProgram(parsed, LB.todayLocal(), isOwner);
  if (applyMigration && !migratingSegments && user && state) {
    migratingSegments = true;
    try {
      const prev = snap(p);
      p.segments = LB.serializeSegments(segments);
      pushProgramMigration(p, prev);
    } finally {
      migratingSegments = false;
    }
  }
  return segments;
}
function marksOf(cloudId) {
  if (!state.marks[cloudId]) state.marks[cloudId] = {};
  return state.marks[cloudId]; // uid|"together" -> [datas]
}
const markSet = (cloudId, kind) => new Set(marksOf(cloudId)[kind] || []);
function allMarks(p) {
  const set = markSet(p.cloudId, user.uid);
  for (const d of marksOf(p.cloudId).together || []) set.add(d);
  return set;
}
function commentsOf(cloudId, date) {
  return (state.comments[cloudId] || []).filter(c => c.date === date && !c.deleted)
    .sort((a, b) => (a.authorUid === user.uid ? -1 : 1) - (b.authorUid === user.uid ? -1 : 1));
}
function memberName(p, uid) {
  if (uid === user.uid) return user.name || "Você";
  const n = (p.memberNames || {})[uid];
  return n && n !== "__leave__" ? n : "outra pessoa";
}
function otherReaders(p, date) {
  const names = [];
  for (const uid of Object.keys(marksOf(p.cloudId))) {
    if (uid === user.uid || uid === "together") continue;
    if ((marksOf(p.cloudId)[uid] || []).includes(date)) names.push(memberName(p, uid));
  }
  return names;
}
function programColor(p) {
  const s = state.settings[LB.localIdFor(p.cloudId, p.ownerUid, user.uid)];
  return s && Number.isFinite(s.color) ? s.color : 0xFF7C3AED;
}
function programStroke(p) {
  const s = state.settings[LB.localIdFor(p.cloudId, p.ownerUid, user.uid)];
  return s && Number.isFinite(s.stroke) ? s.stroke : (p.shared ? 1 : 0);
}

/* ---------- Firebase ---------- */
const hasFirebase = typeof firebase !== "undefined" && !!firebase.auth;
if (hasFirebase) firebase.initializeApp(firebaseConfig);
const auth = hasFirebase ? firebase.auth() : null;
const db = hasFirebase ? firebase.firestore() : null;
if (auth) auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

async function signIn() {
  if (!auth) { toast("Sem internet para entrar agora."); return; }
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.addScope(DRIVE_SCOPE);
  try {
    const res = await auth.signInWithPopup(provider);
    if (res.credential && res.credential.accessToken)
      setDriveToken(res.credential.accessToken, 3600, res.user && res.user.email);
  } catch (e) {
    /* Safari/iPhone às vezes bloqueia a janelinha: vai por redirecionamento. */
    if (e && (e.code === "auth/popup-blocked" || e.code === "auth/popup-closed-by-user"
        || e.code === "auth/cancelled-popup-request" || e.code === "auth/operation-not-supported-in-this-environment")) {
      try { await auth.signInWithRedirect(provider); return; } catch (e2) {}
    }
    toast("Não consegui entrar: " + friendlyError(e));
  }
}
function friendlyError(e) {
  const code = (e && e.code) || "";
  if (code.includes("resource-exhausted") || String(e && e.message).includes("429"))
    return "limite temporário do servidor de sincronização — suas mudanças ficam guardadas aqui e sobem sozinhas depois";
  if (code.includes("permission-denied")) return "sem permissão na nuvem para esta conta";
  if (code.includes("unavailable") || code.includes("network")) return "sem internet agora";
  return (e && e.message) || "erro inesperado";
}
const isQuota = e => String((e && e.code) || "").includes("resource-exhausted");

/* ---------- sincronização ----------
   Mesmas coleções/campos do Android. Busca incremental de
   marks/comments por updatedAt (marca d'água), como a v2.16/2.17,
   para não gastar a cota. Escrita imediata; sem internet, a mudança
   fica na fila local e sobe na próxima sincronização. */
let syncing = false, syncAgain = false, backoffUntil = 0, backoffLevel = 0;
async function syncNow(manual) {
  const ctx = currentCtx();
  if (!ctx || !db) return;
  if (syncing) { syncAgain = true; return; }
  if (Date.now() < backoffUntil && !manual) return;
  syncing = true;
  try {
    await flushPending(ctx);
    if (!isCurrentCtx(ctx)) return;
    const snap = await db.collection("leituraBibliaPrograms")
      .where("memberUids", "array-contains", ctx.uid).get();
    /* Conta trocou durante a busca: descarta o resultado inteiro,
       sem aplicar nada no estado da conta nova. */
    if (!isCurrentCtx(ctx)) return;
    const remote = [];
    snap.forEach(doc => remote.push(Object.assign({ cloudId: doc.id }, doc.data())));
    const remoteIds = new Set(remote.map(p => p.cloudId));
    ctx.state.pendingLeave = ctx.state.pendingLeave.filter(id => remoteIds.has(id));
    const hidden = new Set(ctx.state.pendingLeave);
    const visible = remote.filter(p => !hidden.has(p.cloudId));
    /* dono conclui saída de quem pediu (__leave__), como no Android */
    for (const p of visible) {
      if (!isCurrentCtx(ctx)) return;
      await processLeaveRequests(p, ctx);
    }
    if (!isCurrentCtx(ctx)) return;
    const knownIds = new Set(ctx.state.programs.map(p => p.cloudId));
    /* Programa criado aqui ainda esperando subir não some da tela
       só porque a nuvem ainda não o conhece. */
    const pendingProgOps = new Map(ctx.state.pending
      .filter(o => o.kind === "program").map(o => [o.cloudId, o]));
    const pendingProgIds = new Set(pendingProgOps.keys());
    /* Edição ainda na fila fica por cima da foto da nuvem. */
    for (let i = 0; i < visible.length; i++) {
      const op = pendingProgOps.get(visible[i].cloudId);
      if (op && op.fields) visible[i] = Object.assign({}, visible[i], op.fields);
    }
    const localOnly = ctx.state.programs.filter(p =>
      pendingProgIds.has(p.cloudId) && !remoteIds.has(p.cloudId));
    ctx.state.programs = visible.concat(localOnly).sort((a, b) =>
      (a.ownerUid === ctx.uid ? 0 : 1) - (b.ownerUid === ctx.uid ? 0 : 1)
      || String(a.name).localeCompare(String(b.name)));
    for (const p of ctx.state.programs) {
      if (!isCurrentCtx(ctx)) return;
      if (localOnly.includes(p)) continue;
      await ensureOwnMember(p, ctx);
      if (!isCurrentCtx(ctx)) return;
      await fetchSub(p, "marks", knownIds.has(p.cloudId), ctx);
      if (!isCurrentCtx(ctx)) return;
      await fetchSub(p, "comments", knownIds.has(p.cloudId), ctx);
    }
    if (!isCurrentCtx(ctx)) return;
    const userDoc = await db.collection("leituraBibliaUsers").doc(ctx.uid).get();
    if (!isCurrentCtx(ctx)) return;
    if (userDoc.exists) applyUserDoc(userDoc.data(), ctx);
    ctx.state.lastSync = Date.now();
    backoffLevel = 0; backoffUntil = 0;
    saveStateFor(ctx);
    if (manual && isCurrentCtx(ctx)) syncbar("Sincronizado ✓", "ok");
  } catch (e) {
    if (!isCurrentCtx(ctx)) return;
    if (isQuota(e)) {
      backoffLevel = Math.min(backoffLevel + 1, 6);
      const delay = [2, 5, 10, 20, 40, 60][backoffLevel - 1] * 60000;
      backoffUntil = Date.now() + delay;
      syncbar("Limite temporário do servidor — sobe sozinho em ~" + Math.round(delay / 60000) + " min", "err");
    } else if (manual) syncbar("Sincronização: " + friendlyError(e), "err");
  } finally {
    syncing = false;
    render();
    if (syncAgain) { syncAgain = false; syncNow(false); }
  }
}
async function fetchSub(p, sub, incremental, ctx) {
  const key = p.cloudId + ":" + sub;
  const startedAt = Date.now();
  let query = db.collection("leituraBibliaPrograms").doc(p.cloudId).collection(sub);
  const wm = ctx.state.watermarks[key] || 0;
  if (incremental && wm > 0) query = query.where("updatedAt", ">", wm - 120000);
  const snap = await query.get();
  if (!isCurrentCtx(ctx)) return;
  /* Ação local ainda na fila manda mais que a foto velha da nuvem:
     marcar/desmarcar durante a sincronização não é desfeito pela
     busca que começou antes. */
  const pendingIds = new Set(ctx.state.pending.map(o => o.id));
  snap.forEach(doc => {
    const d = doc.data();
    if (sub === "marks") {
      if (pendingIds.has("mark:" + p.cloudId + ":" + d.date + ":" + d.uid)) return;
      if (!ctx.state.marks[p.cloudId]) ctx.state.marks[p.cloudId] = {};
      const set = new Set(ctx.state.marks[p.cloudId][d.uid] || []);
      if (d.read) set.add(d.date); else set.delete(d.date);
      ctx.state.marks[p.cloudId][d.uid] = Array.from(set).sort();
    } else {
      if (d.authorUid === ctx.uid
          && pendingIds.has("comment:" + p.cloudId + ":" + d.date)) return;
      const list = ctx.state.comments[p.cloudId] || (ctx.state.comments[p.cloudId] = []);
      const i = list.findIndex(c => c.date === d.date && c.authorUid === d.authorUid);
      const entry = { date: d.date, authorUid: d.authorUid, authorName: d.authorName || "",
        reference: d.reference || "", text: d.text || "", verseText: d.verseText || "",
        deleted: !!d.deleted, updatedAt: d.updatedAt || 0 };
      if (i >= 0) { if ((list[i].updatedAt || 0) <= entry.updatedAt) list[i] = entry; }
      else list.push(entry);
    }
  });
  ctx.state.watermarks[key] = startedAt;
}
function applySettingsJson(st, settingsJson) {
  try {
    const settings = JSON.parse(settingsJson || "{}");
    for (const [id, one] of Object.entries(settings)) {
      if (id === "readingFontSize") { st.fontSize = Number(one) || 18; continue; }
      if (one && typeof one === "object") st.settings[id] = { color: one.color, stroke: one.stroke };
    }
  } catch (e) {}
}
function applyUserDoc(d, ctx) {
  const st = ctx.state;
  const remoteUpdated = d.updatedAt || 0;
  if (st.userDoc && (st.userDoc.updatedAt || 0) > remoteUpdated) return;
  st.userDoc = { completedReadings: LB.stripSeededCompletedReadings(d.completedReadings || ""),
    settingsJson: d.settingsJson || "{}", updatedAt: remoteUpdated };
  applySettingsJson(st, st.userDoc.settingsJson);
}
async function ensureOwnMember(p, ctx) {
  const name = ctx.user.name || "";
  const photo = ctx.user.photo || "";
  const curName = (p.memberNames || {})[ctx.uid] || "";
  const curPhoto = (p.memberPhotos || {})[ctx.uid] || "";
  if (curName === name && curPhoto === photo) return;
  if (!isCurrentCtx(ctx)) return;
  const update = { updatedAt: Date.now(), updatedBy: ctx.uid };
  if (curName !== name) update["memberNames." + ctx.uid] = name;
  if (curPhoto !== photo) update["memberPhotos." + ctx.uid] = photo;
  try {
    await db.collection("leituraBibliaPrograms").doc(p.cloudId).update(update);
    if (!isCurrentCtx(ctx)) return;
    p.memberNames = Object.assign({}, p.memberNames, { [ctx.uid]: name });
    p.memberPhotos = Object.assign({}, p.memberPhotos, { [ctx.uid]: photo });
  } catch (e) { /* nome/foto são enfeite importante, não travam nada */ }
}
async function processLeaveRequests(p, ctx) {
  if (p.ownerUid !== ctx.uid) return;
  const leaving = Object.entries(p.memberNames || {})
    .filter(([, n]) => n === "__leave__").map(([uid]) => uid)
    .filter(uid => uid !== ctx.uid);
  if (!leaving.length) return;
  if (!isCurrentCtx(ctx)) return;
  const memberUids = (p.memberUids || []).filter(u => !leaving.includes(u));
  const memberNames = Object.assign({}, p.memberNames);
  const memberPhotos = Object.assign({}, p.memberPhotos);
  leaving.forEach(u => { delete memberNames[u]; delete memberPhotos[u]; });
  try {
    await db.collection("leituraBibliaPrograms").doc(p.cloudId).update({
      memberUids, memberNames, memberPhotos, updatedAt: Date.now(), updatedBy: ctx.uid });
    if (!isCurrentCtx(ctx)) return;
    p.memberUids = memberUids; p.memberNames = memberNames; p.memberPhotos = memberPhotos;
  } catch (e) {}
}
/* fila offline: operações de escrita guardadas no aparelho.
   Cada operação ganha uma versão (v) crescente da conta. Ação nova
   no mesmo dia substitui a antiga na fila, mas o envio em andamento
   guarda a versão que mandou: ao confirmar, só sai da fila aquela
   versão — a ação mais nova, feita durante o envio, fica e sobe
   em seguida. Sem isso, marcar e desmarcar rápido perdia a
   última ação. */
function queueOp(op, ctx) {
  ctx = ctx || currentCtx();
  if (!ctx) return null;
  op.v = (ctx.state.opSeq = (Number(ctx.state.opSeq) || 0) + 1);
  ctx.state.pending = ctx.state.pending.filter(o => o.id !== op.id);
  ctx.state.pending.push(op);
  saveStateFor(ctx);
  return op;
}
function newerPendingOp(ctx, op) {
  return ctx.state.pending.find(o => o.id === op.id && o.v !== op.v) || null;
}
let flushing = false, flushAgain = false;
async function flushPending(ctx) {
  if (flushing) { flushAgain = true; return; }
  ctx = ctx || currentCtx();
  /* Fila de outra conta nunca sobe nesta: se a conta trocou, o
     envio velho para e a fila espera a conta dela voltar. */
  if (!ctx || !isCurrentCtx(ctx) || !ctx.state.pending.length) return;
  flushing = true;
  let failed = false;
  try {
    /* Lotes de até 400: "marcar todos" 100 dias = 100 escritas em
       1 lote, não a fila inteira reenviada a cada dia. Se um lote
       for recusado, cai para um a um só para isolar a operação
       ruim — ela é desfeita aqui, com aviso, e o resto anda. */
    const ops = LB.orderOps(ctx.state.pending);
    for (const chunk0 of LB.chunkOps(ops, 400)) {
      if (!isCurrentCtx(ctx)) return;
      /* Operação já substituída por ação mais nova não é enviada:
         sai só a versão velha, a nova fica para o próximo envio. */
      const chunk = [];
      for (const op of chunk0) {
        if (newerPendingOp(ctx, op)) dropOps([op], ctx);
        else chunk.push(op);
      }
      if (!chunk.length) continue;
      try {
        const batch = db.batch();
        for (const op of chunk) applyOpToBatch(batch, op, ctx);
        await batch.commit();
        dropOps(chunk, ctx);
      } catch (e) {
        if (!isCurrentCtx(ctx)) return;
        if (LB.isTransientSyncError(e) || isQuota(e)) throw e;
        for (const op of chunk) {
          if (!isCurrentCtx(ctx)) return;
          if (newerPendingOp(ctx, op)) { dropOps([op], ctx); continue; }
          try { await applyOp(op, ctx); dropOps([op], ctx); }
          catch (e2) {
            if (!isCurrentCtx(ctx)) return;
            if (LB.isPermanentSyncError(e2)) { dropOps([op], ctx); onOpDropped(op, ctx); }
            else throw e2;
          }
        }
      }
    }
  } catch (e) {
    failed = true;
    throw e;
  } finally {
    flushing = false;
    /* Ação feita durante o envio (versão mais nova na fila) sobe
       agora; se a conta trocou, quem sobe é a fila da conta atual. */
    const cur = currentCtx();
    if (flushAgain || (!failed && cur && cur.state.pending.length
        && (!isCurrentCtx(ctx) || ctx.state.pending.length))) {
      flushAgain = false;
      flushPending().catch(() => {});
    }
  }
}
function dropOps(ops, ctx) {
  /* Só apaga a versão exata que foi enviada/recusada. */
  const sent = new Map(ops.map(o => [o.id, o.v]));
  ctx.state.pending = ctx.state.pending.filter(o =>
    !(sent.has(o.id) && sent.get(o.id) === o.v));
  saveStateFor(ctx);
}
function onOpDropped(op, ctx) {
  /* Operação que a nuvem nunca vai aceitar (sem permissão,
     programa excluído, edição de quem não é dono): desfaz o
     efeito local para a tela não ficar diferente dos outros
     aparelhos, avisa em português simples e não trava o resto. */
  const st = ctx.state;
  const newer = newerPendingOp(ctx, op);
  if (newer) {
    /* Já há ação mais nova no mesmo lugar: ela manda. Só passa
       para ela o "antes" desta, para um eventual desfazer dela
       voltar ao estado que a nuvem realmente tem. */
    if ("prev" in op) newer.prev = op.prev;
    saveStateFor(ctx);
    return;
  }
  let msg = "A nuvem não aceitou uma mudança (sem permissão), então desfiz ela aqui.";
  if (op.kind === "mark") {
    const prev = typeof op.prev === "boolean" ? op.prev : !op.read;
    if (!st.marks[op.cloudId]) st.marks[op.cloudId] = {};
    const set = new Set(st.marks[op.cloudId][op.markUid] || []);
    if (prev) set.add(op.date); else set.delete(op.date);
    st.marks[op.cloudId][op.markUid] = Array.from(set).sort();
    msg = "A nuvem não aceitou essa marcação (sem permissão), então desfiz ela aqui.";
  } else if (op.kind === "comment") {
    const list = st.comments[op.cloudId] || (st.comments[op.cloudId] = []);
    const i = list.findIndex(c => c.date === op.date && c.authorUid === ctx.uid);
    if (op.prev) { if (i >= 0) list[i] = snap(op.prev); else list.push(snap(op.prev)); }
    else if (i >= 0) list.splice(i, 1);
    msg = "A nuvem não aceitou esse comentário (sem permissão), então desfiz ele aqui.";
  } else if (op.kind === "program" && op.migration) {
    /* Recusa definitiva da migração: volta só a divisão antiga
       (sem desfazer outra edição que tenha chegado depois), marca
       pra não tentar de novo nesta abertura e avisa uma vez. */
    if (op.prev) migrationRefused.add(op.cloudId + "|" + op.prev.segments);
    const i = st.programs.findIndex(x => x.cloudId === op.cloudId);
    if (i >= 0 && op.prev && op.fields
        && st.programs[i].segments === op.fields.segments)
      st.programs[i].segments = op.prev.segments;
    msg = "A nuvem não aceitou guardar a nova divisão deste programa, então ela continua como estava. Tento de novo na próxima abertura.";
  } else if (op.kind === "program") {
    if (op.prev === null) {
      /* Criação recusada: o programa não existe na nuvem. */
      st.programs = st.programs.filter(x => x.cloudId !== op.cloudId);
      delete st.marks[op.cloudId]; delete st.comments[op.cloudId];
      st.pending = st.pending.filter(o => o.cloudId !== op.cloudId);
    } else if (op.prev) {
      const i = st.programs.findIndex(x => x.cloudId === op.cloudId);
      if (i >= 0) st.programs[i] = snap(op.prev); else st.programs.push(snap(op.prev));
    } else if (isCurrentCtx(ctx)) {
      /* Fila antiga sem "antes": a próxima sincronização traz a
         versão da nuvem por cima da edição recusada. */
      syncNow(false);
    }
    msg = "A nuvem não aceitou essa mudança no programa (sem permissão), então desfiz ela aqui.";
  } else if (op.kind === "leave") {
    st.pendingLeave = st.pendingLeave.filter(id => id !== op.cloudId);
    if (op.prev && !st.programs.some(x => x.cloudId === op.cloudId))
      st.programs.push(snap(op.prev));
    else if (!op.prev && isCurrentCtx(ctx)) syncNow(false);
    msg = "A nuvem não aceitou sua saída do programa, então ele voltou para a sua lista.";
  } else if (op.kind === "user") {
    if (op.prev) {
      st.userDoc = snap(op.prev.userDoc);
      st.settings = snap(op.prev.settings) || {};
      st.fontSize = op.prev.fontSize || 18;
    } else {
      if (st.userDoc) st.userDoc.updatedAt = 0;
      if (isCurrentCtx(ctx)) syncNow(false);
    }
    msg = "A nuvem não aceitou essa mudança nas suas configurações (sem permissão), então desfiz ela aqui.";
  }
  saveStateFor(ctx);
  if (isCurrentCtx(ctx)) { toast(msg); syncbar(msg, "err"); render(); }
}
function opTarget(op, ctx) {
  const now = Date.now();
  if (op.kind === "mark") return [db.collection("leituraBibliaPrograms").doc(op.cloudId)
    .collection("marks").doc(op.date + "_" + op.markUid),
    { date: op.date, uid: op.markUid, read: op.read, updatedAt: now, updatedBy: ctx.uid }];
  if (op.kind === "comment") return [db.collection("leituraBibliaPrograms").doc(op.cloudId)
    .collection("comments").doc(op.date + "_" + ctx.uid),
    { date: op.date, authorUid: ctx.uid, authorName: ctx.user.name || "",
      reference: op.reference || "", text: op.text || "",
      verseText: op.verseText || "", deleted: !!op.deleted,
      updatedAt: now, updatedBy: ctx.uid }];
  if (op.kind === "program") return [db.collection("leituraBibliaPrograms").doc(op.cloudId),
    Object.assign({}, op.fields, { updatedAt: now, updatedBy: ctx.uid })];
  if (op.kind === "leave") return [db.collection("leituraBibliaPrograms").doc(op.cloudId),
    { ["memberNames." + ctx.uid]: "__leave__", updatedAt: now, updatedBy: ctx.uid }];
  return [db.collection("leituraBibliaUsers").doc(ctx.uid),
    Object.assign({}, op.fields, { updatedAt: now, updatedBy: ctx.uid })];
}
function applyOpToBatch(batch, op, ctx) {
  const [ref, fields] = opTarget(op, ctx);
  if (op.kind === "leave") batch.update(ref, fields);
  else batch.set(ref, fields, { merge: true });
}
async function applyOp(op, ctx) {
  const [ref, fields] = opTarget(op, ctx);
  if (op.kind === "leave") await ref.update(fields);
  else await ref.set(fields, { merge: true });
}
async function writeOps(ops) {
  const ctx = currentCtx();
  if (!ctx) return;
  for (const op of ops) queueOp(op, ctx);
  try { await flushPending(ctx); }
  catch (e) { if (isQuota(e) && isCurrentCtx(ctx)) syncNow(false); }
}
async function writeOp(op) {
  const ctx = currentCtx();
  if (!ctx) return;
  queueOp(op, ctx);
  try { await flushPending(ctx); }
  catch (e) { if (isQuota(e) && isCurrentCtx(ctx)) syncNow(false); }
}
/* Foto do "antes" para desfazer se a nuvem recusar a operação. */
function userPrev() {
  return { userDoc: snap(state.userDoc), settings: snap(state.settings),
    fontSize: state.fontSize };
}
function pushUserDoc(prev) {
  const settings = {};
  for (const [id, one] of Object.entries(state.settings)) settings[id] = one;
  settings.readingFontSize = state.fontSize;
  const fields = { name: user.name || "", email: user.email || "",
    completedReadings: (state.userDoc && state.userDoc.completedReadings) || "",
    settingsJson: JSON.stringify(settings) };
  state.userDoc = Object.assign({}, state.userDoc, fields, { updatedAt: Date.now() });
  saveState();
  writeOp({ id: "user", kind: "user", fields, prev: prev || userPrev() });
}
function pushProgram(p, prev) {
  const fields = { ownerUid: p.ownerUid, shared: !!p.shared,
    sharedSymbol: LB.normalizeSharedSymbol(p.sharedSymbol), name: p.name,
    years: p.years, startChapter: p.startChapter, startDate: p.startDate, segments: p.segments };
  saveState();
  writeOp({ id: "prog:" + p.cloudId, kind: "program", cloudId: p.cloudId, fields, prev });
}
/* Migração da divisão grava só "segments": nome, ritmo e o resto
   que o dono tenha mudado em outro aparelho não voltam pra cópia
   velha deste. Se já havia edição do programa esperando na fila,
   ela vai junto (e o "antes" dela é que vale pra desfazer). */
function pushProgramMigration(p, prev) {
  const ctx = currentCtx();
  if (!ctx) return;
  const pending = ctx.state.pending.find(o =>
    o.id === "prog:" + p.cloudId && o.kind === "program");
  const fields = Object.assign({}, pending && pending.fields,
    { segments: p.segments });
  saveState();
  writeOp({ id: "prog:" + p.cloudId, kind: "program", cloudId: p.cloudId, fields,
    prev: pending && "prev" in pending ? pending.prev : prev,
    migration: !pending });
}

/* ---------- ações ---------- */
function toggleMark(p, date, together) {
  const kind = together ? "together" : user.uid;
  const set = markSet(p.cloudId, kind);
  const nowRead = !set.has(date);
  if (nowRead) set.add(date); else set.delete(date);
  marksOf(p.cloudId)[kind] = Array.from(set).sort();
  /* desmarcar a própria leitura remove também o "lido juntos",
     como no Android; marcar a própria preserva o juntos alheio */
  let togetherRemoved = false;
  if (!together && !nowRead && markSet(p.cloudId, "together").has(date)) {
    const t = markSet(p.cloudId, "together"); t.delete(date);
    marksOf(p.cloudId).together = Array.from(t).sort();
    togetherRemoved = true;
  }
  saveState(); render();
  writeOp({ id: "mark:" + p.cloudId + ":" + date + ":" + kind, kind: "mark",
    cloudId: p.cloudId, date, markUid: kind, read: nowRead, prev: !nowRead });
  if (togetherRemoved) writeOp({ id: "mark:" + p.cloudId + ":" + date + ":together",
    kind: "mark", cloudId: p.cloudId, date, markUid: "together", read: false, prev: true });
}
function saveComment(p, date, text, reference, verseText) {
  const list = state.comments[p.cloudId] || (state.comments[p.cloudId] = []);
  const i = list.findIndex(c => c.date === date && c.authorUid === user.uid);
  const prev = i >= 0 ? snap(list[i]) : null;
  const entry = { date, authorUid: user.uid, authorName: user.name || "",
    reference: reference || "", text: text || "",
    verseText: text ? (verseText || "") : "", deleted: !text, updatedAt: Date.now() };
  if (i >= 0) list[i] = entry; else list.push(entry);
  delete commentDrafts[p.cloudId + "|" + date];
  editingComments.delete(p.cloudId + "|" + date);
  saveState(); render();
  writeOp({ id: "comment:" + p.cloudId + ":" + date, kind: "comment", cloudId: p.cloudId,
    date, text: entry.text, reference: entry.reference,
    verseText: entry.verseText, deleted: entry.deleted, prev });
  toast(text ? "Comentário guardado 💭" : "Comentário excluído.");
}
async function createProgram({ name, years, startChapter, startDate, shared }) {
  const ctx = currentCtx();
  const prevUser = userPrev();
  const localId = "p" + Date.now();
  const cloudId = user.uid + "_" + localId;
  const segments = LB.serializeSegments(LB.initialFrom(startDate, startChapter, years));
  const p = { cloudId, ownerUid: user.uid, shared: !!shared, sharedSymbol: "💜",
    name, years, startChapter, startDate, segments,
    memberUids: [user.uid], memberNames: { [user.uid]: user.name || "" },
    memberPhotos: { [user.uid]: user.photo || "" }, inviteCode: "", joinCodeAttempt: "" };
  state.programs.push(p);
  state.settings[localId] = { color: PALETTE[(state.programs.length - 1) % PALETTE.length], stroke: shared ? 1 : 0 };
  saveState(); render();
  try {
    const { cloudId: _omit, ...fields } = p;
    await db.collection("leituraBibliaPrograms").doc(cloudId)
      .set(Object.assign({}, fields, { updatedAt: Date.now(), updatedBy: ctx.uid }));
    if (!isCurrentCtx(ctx)) return;
    pushUserDoc(prevUser);
    toast("Programa “" + name + "” criado.");
  } catch (e) {
    const { cloudId: _o, ...rest } = p;
    /* Na fila da conta que criou, mesmo se a conta trocou no meio. */
    queueOp({ id: "prog:" + cloudId, kind: "program", cloudId, fields: rest, prev: null }, ctx);
    if (isCurrentCtx(ctx)) toast("Programa criado aqui; sobe quando houver internet.");
  }
}
async function generateInvite(p) {
  const code = LB.newInviteCode();
  const batch = db.batch();
  batch.update(db.collection("leituraBibliaPrograms").doc(p.cloudId),
    { inviteCode: code, joinCodeAttempt: "", updatedAt: Date.now(), updatedBy: user.uid });
  batch.set(db.collection("leituraBibliaInvites").doc(code),
    { programId: p.cloudId, ownerUid: user.uid, updatedAt: Date.now() });
  await batch.commit();
  p.inviteCode = code; saveState();
  return code;
}
async function joinWithCode(typed) {
  const ctx = currentCtx();
  const code = LB.normalizeInviteCode(typed);
  if (!LB.isPlausibleInviteCode(code)) throw new Error("código inválido — confira e digite de novo");
  const invite = await db.collection("leituraBibliaInvites").doc(code).get();
  if (!invite.exists) throw new Error("código não encontrado — confira e tente de novo");
  const cloudId = invite.data().programId;
  ctx.state.pendingLeave = ctx.state.pendingLeave.filter(id => id !== cloudId);
  try {
    await db.collection("leituraBibliaPrograms").doc(cloudId).update({
      joinCodeAttempt: code,
      ["memberNames." + ctx.uid]: ctx.user.name || "",
      memberUids: firebase.firestore.FieldValue.arrayUnion(ctx.uid),
      updatedAt: Date.now(), updatedBy: ctx.uid });
  } catch (e) {
    const mine = await db.collection("leituraBibliaPrograms")
      .where("memberUids", "array-contains", ctx.uid).get();
    let already = false;
    mine.forEach(d => { if (d.id === cloudId) already = true; });
    if (!already) throw e;
  }
  if (!isCurrentCtx(ctx)) return "programa compartilhado";
  await syncNow(false);
  const p = programById(cloudId);
  return p ? p.name : "programa compartilhado";
}
async function deleteProgram(p) {
  const ctx = currentCtx();
  /* dono exclui para todos: apaga o que as regras deixam (marcações
     dele e "together", comentários dele, convite) e o programa */
  for (const sub of ["marks", "comments"]) {
    const snap = await db.collection("leituraBibliaPrograms").doc(p.cloudId).collection(sub).get();
    const refs = [];
    snap.forEach(doc => {
      const d = doc.data();
      const mine = sub === "marks" ? (d.uid === ctx.uid || d.uid === "together") : d.authorUid === ctx.uid;
      if (mine) refs.push(doc.ref);
    });
    /* lotes de 400: programa de 2 anos tem centenas de marcações e
       um lote só acima de 500 falhava inteiro */
    for (const chunk of LB.chunkOps(refs, 400)) {
      const batch = db.batch();
      chunk.forEach(ref => batch.delete(ref));
      await batch.commit();
    }
  }
  ctx.state.pending = ctx.state.pending.filter(o => o.cloudId !== p.cloudId);
  if (p.inviteCode) {
    try { await db.collection("leituraBibliaInvites").doc(p.inviteCode).delete(); } catch (e) {}
  }
  await db.collection("leituraBibliaPrograms").doc(p.cloudId).delete();
  ctx.state.programs = ctx.state.programs.filter(x => x.cloudId !== p.cloudId);
  delete ctx.state.marks[p.cloudId]; delete ctx.state.comments[p.cloudId];
  saveStateFor(ctx);
  if (isCurrentCtx(ctx)) render();
}
async function leaveProgram(p) {
  const ctx = currentCtx();
  const prev = snap(p);
  if (!state.pendingLeave.includes(p.cloudId)) state.pendingLeave.push(p.cloudId);
  state.programs = state.programs.filter(x => x.cloudId !== p.cloudId);
  saveState(); render();
  /* na fila: sem internet a saída não se perde, sobe na próxima
     sincronização e o dono conclui a remoção */
  queueOp({ id: "leave:" + p.cloudId, kind: "leave", cloudId: p.cloudId, prev }, ctx);
  try { await flushPending(ctx); }
  catch (e) { toast("Saída registrada aqui; confirma quando houver internet."); }
}

/* ---------- texto da Bíblia (EPUB do Drive, indexado no navegador) ---------- */
function idbOpen() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open("leitura-biblia-web", 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
async function idbGet(key) {
  const dbi = await idbOpen();
  return new Promise((res, rej) => {
    const rq = dbi.transaction("kv").objectStore("kv").get(key);
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  });
}
async function idbSet(key, val) {
  const dbi = await idbOpen();
  return new Promise((res, rej) => {
    const tx = dbi.transaction("kv", "readwrite");
    tx.objectStore("kv").put(val, key);
    tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
  });
}
async function unzipEntries(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Arquivo EPUB inválido.");
  const count = dv.getUint16(eocd + 10, true);
  let off = dv.getUint32(eocd + 16, true);
  const entries = new Map(), dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true);
    const compSize = dv.getUint32(off + 20, true);
    const nameLen = dv.getUint16(off + 28, true);
    const extraLen = dv.getUint16(off + 30, true);
    const commentLen = dv.getUint16(off + 32, true);
    const localOff = dv.getUint32(off + 42, true);
    entries.set(dec.decode(u8.subarray(off + 46, off + 46 + nameLen)), { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  async function readText(name) {
    const e = entries.get(name); if (!e) return null;
    const start = e.localOff + 30 + dv.getUint16(e.localOff + 26, true) + dv.getUint16(e.localOff + 28, true);
    const comp = u8.subarray(start, start + e.compSize);
    if (e.method === 0) return dec.decode(comp);
    if (typeof DecompressionStream === "undefined")
      throw new Error("Este navegador não suporta descompactar o EPUB. Atualize o Safari e tente de novo.");
    const stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return await new Response(stream).text();
  }
  return { entries, readText };
}
function cleanVerse(html) {
  let x = html.replace(/<aside[\s\S]*?<\/aside>/g, " ");
  x = x.replace(/<a[^>]*epub:type="noteref"[^>]*>[\s\S]*?<\/a>/g, "");
  x = x.replace(/<[^>]+>/g, " ");
  const ta = document.createElement("textarea"); ta.innerHTML = x; x = ta.value;
  x = x.replace(/\s+/g, " ").trim();
  x = x.replace(/^[>\s]*\d+\s+/, "");
  x = x.replace(/\s\*(?=\s|$)/g, "");
  return x.trim();
}
function extractVerses(xhtml, chapter) {
  const re = new RegExp('id="chapter' + chapter + '_verse(\\d+)"', "g");
  const marks = []; let m;
  while ((m = re.exec(xhtml))) marks.push({ v: +m[1], at: m.index });
  const out = [];
  for (let i = 0; i < marks.length; i++) {
    const from = xhtml.lastIndexOf("<", marks[i].at);
    const to = i + 1 < marks.length ? xhtml.lastIndexOf("<", marks[i + 1].at) : xhtml.length;
    out[marks[i].v - 1] = cleanVerse(xhtml.slice(from, to));
  }
  return out;
}
async function parseEpub(buf, onProgress) {
  const zip = await unzipEntries(buf);
  const books = [];
  for (let b = 1; b <= 66; b++) {
    if (onProgress) onProgress(b, 66, LB.BOOKS[b - 1]);
    const chapters = [];
    const navName = "OEBPS/biblechapternav" + b + ".xhtml";
    if (zip.entries.has(navName)) {
      const nav = await zip.readText(navName);
      const links = [...nav.matchAll(/href="([^"#]+)"[^>]*>(\d+)<\/a>/g)]
        .map(m => ({ file: m[1], ch: +m[2] })).sort((a, c) => a.ch - c.ch);
      for (const l of links) chapters[l.ch - 1] = extractVerses(await zip.readText("OEBPS/" + l.file) || "", l.ch);
    } else {
      const vnav = await zip.readText("OEBPS/bibleversenav" + b + "_1.xhtml");
      const m = vnav && vnav.match(/href="([^"#]+)#chapter1_verse1"/);
      if (!m) throw new Error("Não encontrei o livro " + LB.BOOKS[b - 1] + " no EPUB.");
      chapters[0] = extractVerses(await zip.readText("OEBPS/" + m[1]) || "", 1);
    }
    books.push({ chapters });
    if (b % 6 === 0) await new Promise(r => setTimeout(r, 0));
  }
  const totalCh = books.reduce((s, b) => s + b.chapters.length, 0);
  const totalVs = books.reduce((s, b) => s + b.chapters.reduce((t, c) => t + (c ? c.filter(Boolean).length : 0), 0), 0);
  if (totalCh < 1100 || totalVs < 30000) throw new Error("O EPUB não parece ser a Bíblia completa.");
  return { books, totalCh, totalVs };
}
function bibleProgressUi(text, pct) {
  bibleProgress = text;
  if (Number.isFinite(pct)) bibleBarPct = Math.max(2, Math.min(100, Math.round(pct)));
  const el = $("#bible-progress");
  if (el) { el.textContent = bibleProgress;
    const bar = $("#bible-bar"); if (bar) bar.style.width = bibleBarPct + "%"; }
}

/* ---------- token do Drive (renovação silenciosa, padrão Bíblia Rápida) ---------- */
let driveAccessToken = "", driveTokenExp = 0, driveTokenEmail = "";
let gisTokenClient = null, gisLoadPromise = null, driveTokenPromise = null;
let driveLastFailAt = 0;
function setDriveToken(tok, expiresInSec, email) {
  if (!tok) return;
  driveAccessToken = tok;
  driveTokenEmail = (email || (user && user.email) || "").toLowerCase();
  const secs = Math.min(55 * 60, Math.max(60, (Number(expiresInSec) || 3600) - 300));
  driveTokenExp = Date.now() + secs * 1000;
  driveLastFailAt = 0;
  try { localStorage.setItem("lb-web-drive-token", JSON.stringify(
    { t: tok, exp: driveTokenExp, email: driveTokenEmail })); } catch (e) {}
}
function storedDriveToken() {
  if (driveAccessToken && Date.now() < driveTokenExp
      && driveTokenEmail === ((user && user.email) || "").toLowerCase())
    return driveAccessToken;
  try {
    const s = JSON.parse(localStorage.getItem("lb-web-drive-token") || "null");
    if (s && s.t && Date.now() < s.exp
        && s.email === ((user && user.email) || "").toLowerCase()) {
      driveAccessToken = s.t; driveTokenExp = s.exp; driveTokenEmail = s.email;
      return s.t;
    }
  } catch (e) {}
  return "";
}
function loadGis() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve(true);
  if (gisLoadPromise) return gisLoadPromise;
  gisLoadPromise = new Promise(resolve => {
    const t = setTimeout(() => { gisLoadPromise = null; resolve(false); }, 8000);
    const sc = document.createElement("script");
    sc.src = "https://accounts.google.com/gsi/client"; sc.async = true; sc.defer = true;
    sc.onload = () => { clearTimeout(t);
      resolve(!!(window.google && google.accounts && google.accounts.oauth2)); };
    sc.onerror = () => { clearTimeout(t); gisLoadPromise = null; resolve(false); };
    document.head.appendChild(sc);
  });
  return gisLoadPromise;
}
async function requestDriveToken(interactive) {
  const existing = storedDriveToken();
  if (existing) return existing;
  if (driveTokenPromise) return driveTokenPromise;
  if (!interactive && Date.now() - driveLastFailAt < 10 * 60 * 1000) return "";
  const email = ((user && user.email) || "").toLowerCase();
  if (!email) return "";
  driveTokenPromise = (async () => {
    try {
      if (!(await loadGis())) throw new Error("gis indisponível");
      const resp = await new Promise(resolve => {
        let settled = false;
        const finish = v => { if (!settled) { settled = true; resolve(v); } };
        const timer = setTimeout(() => finish(null), interactive ? 120000 : 10000);
        try {
          if (!gisTokenClient) gisTokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_OAUTH_CLIENT_ID, scope: DRIVE_SCOPE,
            callback: () => {}, error_callback: () => {} });
          gisTokenClient.callback = r => { clearTimeout(timer);
            finish(r && r.access_token && !r.error ? r : null); };
          gisTokenClient.error_callback = () => { clearTimeout(timer); finish(null); };
          gisTokenClient.requestAccessToken({ prompt: "", login_hint: email });
        } catch (e) { clearTimeout(timer); finish(null); }
      });
      if (!resp) throw new Error("sem autorização do Drive");
      if (!user || (user.email || "").toLowerCase() !== email) return "";
      if (resp.scope && !resp.scope.split(/\s+/).includes(DRIVE_SCOPE))
        throw new Error("token sem o escopo do Drive");
      const aboutRes = await fetch(
        "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)",
        { headers: { Authorization: "Bearer " + resp.access_token } });
      if (!aboutRes.ok) throw new Error("não consegui conferir o dono do token");
      const about = await aboutRes.json();
      if (((about.user && about.user.emailAddress) || "").toLowerCase() !== email)
        throw new Error("token é de outra conta");
      setDriveToken(resp.access_token, resp.expires_in, email);
      return resp.access_token;
    } catch (e) {
      driveLastFailAt = Date.now();
      return "";
    } finally { driveTokenPromise = null; }
  })();
  return driveTokenPromise;
}
async function downloadEpub() {
  /* API do Drive com token (files.get alt=media), igual à Bíblia
     Rápida. O arquivo é acessível por link, então qualquer conta
     logada baixa sem aprovação por e-mail. Lê em pedaços para
     mostrar o andamento de verdade. */
  const url = "https://www.googleapis.com/drive/v3/files/" + SHARED_EPUB_ID
    + "?alt=media&supportsAllDrives=true";
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 180000) : null;
    try {
      const token = await requestDriveToken(attempt > 0);
      if (!token) throw new Error("preciso da permissão de leitura do Drive — toque em Tentar de novo e autorize");
      const res = await fetch(url, Object.assign(
        { headers: { Authorization: "Bearer " + token } },
        ctrl ? { signal: ctrl.signal } : {}));
      if (res.status === 401) { driveAccessToken = ""; driveTokenExp = 0;
        try { localStorage.removeItem("lb-web-drive-token"); } catch (e) {} }
      if (!res.ok) throw new Error("o Drive respondeu " + res.status);
      const total = Number(res.headers.get("content-length")) || 0;
      let buf;
      if (res.body && res.body.getReader) {
        const reader = res.body.getReader();
        const chunks = []; let received = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); received += value.byteLength;
          const mb = (received / 1048576).toFixed(1).replace(".", ",");
          if (total) bibleProgressUi("Baixando a Bíblia do Drive… " + mb + " de "
            + (total / 1048576).toFixed(1).replace(".", ",") + " MB ("
            + Math.round(received * 100 / total) + "%)", received * 100 / total * 0.7);
          else bibleProgressUi("Baixando a Bíblia do Drive… " + mb + " MB", 20);
        }
        buf = new Uint8Array(received);
        let at = 0;
        for (const c of chunks) { buf.set(c, at); at += c.byteLength; }
        buf = buf.buffer;
      } else {
        buf = await res.arrayBuffer();
      }
      const head = new Uint8Array(buf.slice(0, 2));
      if (buf.byteLength < 1000000 || head[0] !== 0x50 || head[1] !== 0x4b)
        throw new Error("o Drive não entregou o arquivo da Bíblia");
      return buf;
    } catch (e) {
      lastError = e && e.name === "AbortError"
        ? new Error("o download demorou demais") : e;
      if (attempt === 0) bibleProgressUi("Tentando baixar a Bíblia de novo…", 6);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastError || new Error("download falhou");
}
async function ensureBible() {
  if (bible || bibleState === "loading") return bible;
  bibleState = "loading";
  try {
    /* Cache do navegador é só atalho: se ele falhar (Safari em modo
       privado, por exemplo), baixa do Drive do mesmo jeito. */
    let cached = null;
    try { cached = await idbGet("bible-v1"); } catch (e) {}
    if (cached && cached.books) { bible = cached; bibleState = "ready"; render(); return bible; }
    bibleProgressUi("Baixando a Bíblia do Drive…", 4);
    render();
    const buf = await downloadEpub();
    bible = await parseEpub(buf, (b, total, name) => {
      bibleProgressUi("Preparando " + name + " (" + b + "/" + total + ")…",
        70 + b * 30 / total);
    });
    /* Guardar é o que permite abrir offline depois; se não der para
       guardar, a Bíblia desta abertura continua valendo. */
    try { await idbSet("bible-v1", bible); } catch (e) {}
    bibleState = "ready";
    bibleProgressUi("", 100);
  } catch (e) {
    bibleState = "error";
    bibleProgress = "Não consegui preparar o texto da Bíblia: " + friendlyError(e)
      + ". Confira a internet e toque em tentar de novo.";
  }
  render();
  return bible;
}
function chapterVerses(global) {
  if (!bible) return [];
  const book = LB.bookIndexOf(global), ch = LB.chapterOf(global);
  return (bible.books[book] && bible.books[book].chapters[ch - 1]) || [];
}

/* ---------- interface ---------- */
const NAV = [["home", "🏠", "Início"], ["calendar", "🗓️", "Calendário"],
  ["achievements", "🏅", "Conquistas"], ["settings", "⚙️", "Ajustes"]];
function header(title, sub, banner) {
  return `<header class="top${banner ? " banner" : ""}"><img src="icon.svg" alt="">
    <div class="grow"><h1>${esc(title)}</h1><div class="sub">${esc(sub || "")}</div></div></header>`;
}
/* Ação da inicial com nome embaixo (v2.36): círculo + rótulo,
   a fileira inteira tocável. */
function actionHtml(action, p, date, icon, label, circleCls, circleStyle, aria) {
  return `<button class="action" data-action="${action}" data-id="${esc(p.cloudId)}" data-date="${date}" aria-label="${esc(aria)}">
    <span class="circle ${circleCls || ""}"${circleStyle ? ` style="${circleStyle}"` : ""}>${icon}</span>
    <span class="action-label">${esc(label)}</span></button>`;
}
const JW_ICON = `<svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff" d="M24 15.5C20.5 12.8 15.8 12.2 11.5 13.4v19.2c4.3-1.2 9-.6 12.5 2.1z"/><path fill="#fff" d="M24 15.5c3.5-2.7 8.2-3.3 12.5-2.1v19.2c-4.3-1.2-9-.6-12.5 2.1z"/><path stroke="#5B3A8E" stroke-width="1.6" d="M24 15.5v19.2"/></svg>`;
function avatarsHtml(p) {
  const members = (p.memberUids || []).filter(u => (p.memberNames || {})[u] !== "__leave__")
    .sort((a, b) => (a === p.ownerUid ? -1 : 0) - (b === p.ownerUid ? -1 : 0));
  const shown = members.slice(0, 4);
  const color = cssColor(programColor(p));
  let html = `<span class="avatars" data-action="members" data-id="${esc(p.cloudId)}" role="button" aria-label="Quem está no programa">`;
  for (const uid of shown) {
    const photo = (p.memberPhotos || {})[uid];
    const name = memberName(p, uid);
    html += photo
      ? `<img class="avatar" src="${esc(photo)}" alt="${esc(name)}" onerror="this.outerHTML='<span class=avatar style=background:${color}>${esc(name[0] || "?")}</span>'">`
      : `<span class="avatar" style="background:${color}">${esc((name[0] || "?").toUpperCase())}</span>`;
  }
  if (members.length > 4) html += `<span class="avatar" style="background:${color}">+${members.length - 4}</span>`;
  return html + "</span>";
}
function programStats(p) {
  const segs = segmentsOf(p);
  const total = LB.totalDaysOf(segs);
  const marks = allMarks(p);
  const today = LB.todayLocal();
  let done = 0, overdue = 0;
  for (let i = 0; i < total; i++) {
    const d = LB.addDays(LB.startDateOf(segs), i);
    if (marks.has(d)) done++;
    else if (d < today) overdue++;
  }
  const percent = total ? Math.round(done * 100 / total) : 0;
  return { segs, total, done, overdue, percent, today };
}

function jwButtonHtml(p, date, small, segs) {
  const range = LB.verseRangeFor(segs || segmentsOf(p), date);
  if (!range) return "";
  return `<button class="circle jw${small ? " small" : ""}" data-action="jw" data-id="${esc(p.cloudId)}" data-date="${date}" aria-label="Abrir esta leitura no JW Library" title="Abrir no JW Library"><svg width="${small ? 26 : 30}" height="${small ? 26 : 30}" viewBox="0 0 48 48" aria-hidden="true"><path fill="#fff" d="M24 15.5C20.5 12.8 15.8 12.2 11.5 13.4v19.2c4.3-1.2 9-.6 12.5 2.1z"/><path fill="#fff" d="M24 15.5c3.5-2.7 8.2-3.3 12.5-2.1v19.2c-4.3-1.2-9-.6-12.5 2.1z"/><path stroke="#5B3A8E" stroke-width="1.6" d="M24 15.5v19.2"/></svg></button>`;
}
function openInJwLibrary(p, date) {
  const range = LB.verseRangeFor(segmentsOf(p), date);
  const deep = LB.jwDeepLink(range), web = LB.jwWebLink(range);
  if (!deep) { toast("Nada para abrir neste dia."); return; }
  /* Tenta o aplicativo; se a página continuar visível, abre o mesmo
     trecho no jw.org (reserva igual à do Android). */
  let left = false;
  const onVis = () => { if (document.hidden) left = true; };
  document.addEventListener("visibilitychange", onVis);
  setTimeout(() => {
    document.removeEventListener("visibilitychange", onVis);
    if (!left && !document.hidden) {
      toast("Abrindo o trecho no jw.org…");
      window.open(web, "_blank");
    }
  }, 1800);
  window.location.href = deep;
}

function programCard(p) {
  const { segs, total, done, overdue, percent, today } = programStats(p);
  const color = programColor(p), colorCss = cssColor(color);
  const tags = LB.programTags(percent, done, total, overdue, LB.paceFor(segs, today));
  /* Leitura da frente (v2.59, ideia do Renato): com atraso, a
     atrasada mais antiga vem na frente; concluindo, a próxima
     assume até chegar na do dia. Sem atraso, a do dia. */
  const frontInfo = LB.frontReading(LB.startDateOf(segs),
    LB.endDateOf(segs), today, allMarks(p));
  const front = frontInfo.date, frontOverdue = frontInfo.isOverdue;
  const inRange = front >= LB.startDateOf(segs) && front <= LB.endDateOf(segs);
  const mine = markSet(p.cloudId, user.uid).has(front);
  const together = markSet(p.cloudId, "together").has(front);
  const readers = otherReaders(p, front);
  const todayComment = commentsOf(p.cloudId, front).length > 0;
  const scope = LB.startOffsetOf(segs) > 0
    ? "De " + LB.chapterName(LB.rangeFor(segs, LB.startDateOf(segs))[0]) + " até Apocalipse"
    : "Bíblia inteira";
  return `<section class="card">
    <div class="prog-head">
      <span class="prog-name grow">${esc(p.name)}</span>${avatarsHtml(p)}
      ${p.ownerUid === user.uid ? `<button class="circle small" data-action="rename" data-id="${esc(p.cloudId)}" aria-label="Renomear">✎</button>` : ""}
    </div>
    <div class="sub">${esc(scope)}${p.shared ? " · " + esc(LB.normalizeSharedSymbol(p.sharedSymbol)) : ""}</div>
    <div class="progress"><i style="width:${percent}%;background:${colorCss}"></i></div>
    <div class="tags">${tags.map((t, i) => i === 0
      ? `<span class="tag" style="background:${colorCss};border-color:${colorCss};color:#fff">${esc(t)}</span>`
      : t === "Em dia ✓"
      ? `<span class="tag" style="background:#e6f4ea;border-color:#8fd0ae;color:#047857">${esc(t)}</span>`
      : `<span class="tag" style="background:${blend(color, .88)};border-color:${blend(color, .55)}">${esc(t)}</span>`).join("")}</div>
    <div class="today-row">
      <div class="grow">
        <div class="today-line">${frontOverdue
          ? `⏳ Atrasada (${fmtBR(front).slice(0, 5)}):`
          : "Hoje:"} <span class="ref">${esc(LB.readingTitleWrap(LB.readingFor(segs, front)))}</span>
          ${inRange ? `<span class="muted small">· ≈${LB.minutesFor(segs, front)} min</span>` : ""}</div>
        ${frontOverdue ? `<button class="today-peek" data-action="read" data-id="${esc(p.cloudId)}" data-date="${today}" aria-label="Abrir a leitura de hoje na Bíblia interna">${frontInfo.overdue > 1 ? `Faltam ${frontInfo.overdue} atrasadas · ` : ""}Hoje: ${esc(LB.readingFor(segs, today))} ›</button>` : ""}
        ${readers.length ? `<div class="readers">${esc(LB.readersLabel(readers, !frontOverdue))}</div>` : ""}
      </div>
      ${p.shared && inRange ? `<button class="mark-circle together-done" style="background:${together ? colorCss : "transparent"};border-color:${colorCss};color:${together ? "#fff" : colorCss}" data-action="mark-together" data-id="${esc(p.cloudId)}" data-date="${front}" aria-label="${esc(LB.togetherLabel(p.sharedSymbol, true))}">${together ? "✓" : esc(LB.normalizeSharedSymbol(p.sharedSymbol))}</button>` : ""}
      ${inRange ? `<button class="mark-circle ${mine ? "done" : ""}" data-action="mark" data-id="${esc(p.cloudId)}" data-date="${front}" aria-label="Marcar como lido">${mine ? "✓" : ""}</button>` : ""}
    </div>
    <div class="actions">
      ${inRange ? actionHtml("jw", p, front, JW_ICON, "JW Library", "jw", `border-color:${colorCss};box-shadow:0 0 0 2px ${colorCss}`, "Abrir esta leitura no JW Library") : ""}
      ${actionHtml("read", p, front, "📕", "Bíblia interna", "", "", "Ler esta leitura na Bíblia interna")}
      ${actionHtml("schedule", p, today, "📅", "Calendário", "", "", "Ver programação completa")}
      ${actionHtml("comment", p, front, "💭", "Reflexão", todayComment ? "" : "faded", "", "Comentário do dia")}
      ${inRange ? actionHtml("copy", p, front, "📋", "Copiar", "", "", "Copiar leitura para ouvir, sem os números dos versículos") : ""}
    </div>
  </section>`;
}
function homeHtml() {
  let html = header("Leitura da Bíblia Genuss", user ? "Olá, " + (user.name || "").split(" ")[0] + " 👋" : "", true);
  if (!state.programs.length) {
    html += `<section class="card empty"><div class="big">📖</div>
      <p class="bold">Nenhum programa ainda</p>
      <p class="muted">Crie o seu primeiro programa ou entre com um código de convite.</p>
      <div class="row" style="justify-content:center;flex-wrap:wrap">
        <button class="btn" data-action="new-program">＋ Novo programa</button>
        <button class="btn sec" data-action="join">Entrar com código</button>
      </div></section>`;
  } else {
    html += state.programs.map(programCard).join("");
    html += `<div class="row">
      <button class="btn sec small" data-action="new-program">＋ Novo programa</button>
      <button class="btn sec small" data-action="join">Entrar com código</button></div>`;
  }
  html += bibleGateHtml();
  html += `<button class="fab" data-action="quick" aria-label="Bíblia Rápida">
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-1.5-1.6-3.8-2.4-7-2.4v14.4c3.2 0 5.5.8 7 2.4 1.5-1.6 3.8-2.4 7-2.4V3.6c-3.2 0-5.5.8-7 2.4z"/><path d="M12 6v14.4"/></svg></button>`;
  return html;
}
function bibleGateHtml() {
  if (bibleState === "ready") return "";
  if (bibleState === "error") return `<section class="card empty"><div class="big">📖</div>
    <p>${esc(bibleProgress)}</p><button class="btn" data-action="bible-retry">Tentar de novo</button></section>`;
  return `<section class="card empty"><div class="big">📖</div>
    <p class="bold">Preparando a Bíblia neste aparelho</p>
    <p class="muted" id="bible-progress">${esc(bibleProgress || "Só na primeira vez; depois fica guardada aqui.")}</p>
    <div class="bar"><i id="bible-bar" style="width:${bibleBarPct}%"></i></div></section>`;
}
/* Versículos da reflexão: guardados na íntegra; comentário antigo,
   que só tinha a referência, resolve o texto na Bíblia do aparelho. */
function resolveReflectionVerses(reference) {
  if (!bible) return [];
  const out = [];
  for (const [chapter, verse] of LB.parseReflectionReference(reference)) {
    const text = String(chapterVerses(chapter)[verse - 1] || "").trim();
    if (text) out.push({ chapter, verse, text });
  }
  return LB.sortReflectionVerses(out);
}
function versesForComment(c) {
  const stored = LB.parseStoredReflectionVerses(c.verseText || "");
  return stored.length ? stored : resolveReflectionVerses(c.reference || "");
}
/* Quadrado aprovado: referência, versículos na íntegra com número em
   destaque, linha, reflexão — quebra de linha, sem rolar pro lado. */
function reflectionBoxHtml(reference, verses, heading, reflection) {
  const ref = (reference || "").trim() || LB.reflectionReference(verses || []);
  let html = `<div class="reflection-box">`;
  if (ref) html += `<div class="ref">📖 ${esc(ref)}</div>`;
  for (const v of LB.sortReflectionVerses(verses || [])) {
    html += `<p class="verse-line"><b>${v.verse}</b>&nbsp;&nbsp;${esc(v.text)}</p>`;
  }
  if (reflection && reflection.trim()) {
    html += `<hr><div class="heading">${esc(heading || "💭 Minha reflexão")}</div>`
      + `<div class="reflection">${esc(reflection.trim())}</div>`;
  }
  return html + "</div>";
}
function readingHtml() {
  const p = programById(readingCtx.cloudId);
  if (!p) { screen = "home"; return homeHtml(); }
  const date = readingCtx.date, today = LB.todayLocal();
  const segs = segmentsOf(p);
  const range = LB.verseRangeFor(segs, date);
  const mine = markSet(p.cloudId, user.uid).has(date);
  const together = markSet(p.cloudId, "together").has(date);
  const readers = otherReaders(p, date);
  const draft = commentDrafts[p.cloudId + "|" + date] || {};
  const myComment = commentsOf(p.cloudId, date).find(c => c.authorUid === user.uid);
  const selectedVerses = draft.verseText !== undefined
    ? LB.parseStoredReflectionVerses(draft.verseText)
    : myComment ? versesForComment(myComment) : [];
  const selectedKeys = new Set(selectedVerses.map(v => v.chapter + ":" + v.verse));
  let html = header(p.name, fmtBR(date) + (date === today ? " · hoje" : ""));
  html += `<div class="read-tools">
    <button class="circle" data-action="copy" data-id="${esc(p.cloudId)}" data-date="${date}" aria-label="Copiar leitura para ouvir, sem os números dos versículos">📋</button>
    ${jwButtonHtml(p, date, false)}
    <span class="grow"></span>
    <button class="circle" data-action="font-minus" aria-label="Diminuir a letra">A−</button>
    <button class="circle" data-action="font-plus" aria-label="Aumentar a letra">A＋</button>
  </div>
  <div class="today-line"><span class="ref">${esc(LB.readingFor(segs, date))}</span>
    <span class="muted small">· ≈${LB.minutesFor(segs, date)} min</span></div>
  ${readers.length ? `<div class="readers">${esc(LB.readersLabel(readers, date === today))}</div>` : ""}`;
  if (!bible) html += bibleGateHtml();
  else if (range) {
    for (let ch = range[0]; ch <= range[2]; ch++) {
      const verses = chapterVerses(ch);
      const from = ch === range[0] ? range[1] : 1;
      const to = ch === range[2] ? range[3] : verses.length;
      html += `<article class="chapter" style="font-size:${state.fontSize}px"><h3>${esc(LB.chapterName(ch))}</h3>`;
      for (let v = from; v <= to && v <= verses.length; v++) {
        const text = String(verses[v - 1] || "").trim();
        if (!text) continue;
        const attached = selectedKeys.has(ch + ":" + v);
        html += `<p class="verse${attached ? " hl" : ""}" data-action="verse-toggle"`
          + ` data-id="${esc(p.cloudId)}" data-date="${date}" data-chapter="${ch}"`
          + ` data-verse="${v}" title="Toque para anexar à reflexão">`
          + `<span class="vnum">${v}</span>${esc(text)}</p>`;
      }
      html += "</article>";
    }
  }
  html += `<section class="card"><div class="row">
      <span class="grow bold">${mine ? "✓ Lido" : "Marcar como lido"}</span>
      ${p.shared ? `<button class="mark-circle together-done" style="background:${together ? cssColor(programColor(p)) : "transparent"};border-color:${cssColor(programColor(p))};color:${together ? "#fff" : cssColor(programColor(p))}" data-action="mark-together" data-id="${esc(p.cloudId)}" data-date="${date}" aria-label="${esc(LB.togetherLabel(p.sharedSymbol, true))}">${together ? "✓" : esc(LB.normalizeSharedSymbol(p.sharedSymbol))}</button>` : ""}
      <button class="mark-circle ${mine ? "done" : ""}" data-action="mark" data-id="${esc(p.cloudId)}" data-date="${date}" aria-label="Marcar como lido">${mine ? "✓" : ""}</button>
    </div></section>`;
  html += `<section class="card" id="comment-card"><p class="bold" style="margin-top:0">O que achei interessante hoje 💭</p>`;
  for (const c of commentsOf(p.cloudId, date)) {
    if (c.authorUid === user.uid) continue;
    const who = c.authorName || memberName(p, c.authorUid);
    html += `<div class="who bold" style="margin-top:10px">💭 ${esc(who)}</div>`
      + reflectionBoxHtml(c.reference, versesForComment(c),
          "💭 Reflexão de " + who, c.text);
  }
  const commentKey = p.cloudId + "|" + date;
  const editingComment = !myComment || editingComments.has(commentKey)
    || draft.text !== undefined || draft.verseText !== undefined;
  if (myComment && !editingComment) {
    // Tela limpa: só o quadrado e o Editar discreto
    html += reflectionBoxHtml(myComment.reference, versesForComment(myComment),
        "💭 Minha reflexão", myComment.text);
    html += `<div class="row" style="justify-content:flex-end">
      <button class="btn sec small" data-action="comment-edit" data-id="${esc(p.cloudId)}" data-date="${date}">✏️ Editar</button>
    </div>`;
  } else {
    if (selectedVerses.length) {
      html += reflectionBoxHtml(LB.reflectionReference(selectedVerses),
        selectedVerses, "", "");
    } else if (myComment && myComment.reference) {
      html += reflectionBoxHtml(myComment.reference, [], "", "");
    }
    html += `<textarea class="note" id="comment-text" placeholder="Escreva o seu comentário…">${esc(draft.text ?? (myComment ? myComment.text : ""))}</textarea>
    <div class="row" style="margin-top:10px;flex-wrap:wrap">
      <input class="field grow" id="comment-ref" placeholder="Referência (opcional)" value="${esc(draft.reference ?? (selectedVerses.length ? LB.reflectionReference(selectedVerses) : (myComment ? myComment.reference : "")))}">
      <button class="btn small" data-action="comment-save" data-id="${esc(p.cloudId)}" data-date="${date}">${myComment ? "Salvar" : "Guardar"}</button>
      ${myComment ? `<button class="btn sec small" data-action="comment-cancel" data-id="${esc(p.cloudId)}" data-date="${date}">Cancelar</button>
      <button class="btn danger small" data-action="comment-delete" data-id="${esc(p.cloudId)}" data-date="${date}">Excluir</button>` : ""}
    </div>`;
  }
  html += `</section>`;
  return html;
}
function fmtBR(date) {
  const [y, m, d] = date.split("-");
  return d + "/" + m + "/" + y;
}
const MONTHS = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function scheduleHtml() {
  const p = programById(scheduleCtx.cloudId);
  if (!p) { screen = "home"; return homeHtml(); }
  /* Conjuntos prontos uma vez só: montar centenas de linhas
     recalculando marcações/comentários/segmentos por linha travava
     o clique no celular e parecia que nada acontecia. */
  const segs = segmentsOf(p), today = LB.todayLocal();
  const total = LB.totalDaysOf(segs);
  const start = LB.startDateOf(segs);
  const mineSet = markSet(p.cloudId, user.uid);
  const togetherSet = markSet(p.cloudId, "together");
  const commentDates = new Set((state.comments[p.cloudId] || [])
    .filter(c => !c.deleted).map(c => c.date));
  const colorCss = cssColor(programColor(p));
  const symbol = LB.normalizeSharedSymbol(p.sharedSymbol);
  const overdue = [];
  for (let i = 0; i < total; i++) {
    const d = LB.addDays(start, i);
    if (d < today && !mineSet.has(d) && !togetherSet.has(d)) overdue.push(d);
  }
  let html = header(p.name, "Programação completa");
  if (overdue.length) html += `<section class="card"><div class="row">
    <span class="grow bold">⏳ ${overdue.length} ${overdue.length === 1 ? "dia atrasado" : "dias atrasados"}</span>
    <button class="btn sec small" data-action="mark-all-overdue" data-id="${esc(p.cloudId)}">Marcar todos</button></div></section>`;
  let lastMonth = "";
  html += `<section class="card" style="padding:8px">`;
  for (let i = 0; i < total; i++) {
    const d = LB.addDays(start, i);
    const month = d.slice(0, 7);
    if (month !== lastMonth) {
      lastMonth = month;
      html += `<div class="month-head">${MONTHS[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}</div>`;
    }
    const mine = mineSet.has(d);
    const together = togetherSet.has(d);
    const isOverdue = d < today && !mine && !together;
    const hasComment = commentDates.has(d);
    html += `<div class="sched-row ${d === today ? "today" : ""} ${isOverdue ? "overdue" : ""}" ${d === today ? 'id="sched-today"' : ""}>
      <button class="mark-circle ${mine ? "done" : ""}" style="width:38px;height:38px;font-size:17px" data-action="mark" data-id="${esc(p.cloudId)}" data-date="${d}" aria-label="Marcar ${fmtBR(d)} como lido">${mine ? "✓" : ""}</button>
      <button class="sched-open" data-action="read" data-id="${esc(p.cloudId)}" data-date="${d}" aria-label="Abrir a leitura de ${fmtBR(d)}">
        <span class="date">${fmtBR(d).slice(0, 5)}${d === today ? " · hoje" : ""}</span>
        <span class="ref">${esc(LB.readingFor(segs, d))}${hasComment ? " 💭" : ""}</span>
      </button>
      ${p.shared ? `<button class="mark-circle together-done" style="width:38px;height:38px;font-size:16px;background:${together ? colorCss : "transparent"};border:2px solid ${colorCss};color:${together ? "#fff" : colorCss}" data-action="mark-together" data-id="${esc(p.cloudId)}" data-date="${d}" aria-label="${esc(LB.togetherLabel(p.sharedSymbol, true))} ${fmtBR(d)}">${together ? "✓" : esc(symbol)}</button>` : ""}
      <button class="circle small" data-action="read" data-id="${esc(p.cloudId)}" data-date="${d}" aria-label="Abrir leitura">📖</button>
      ${jwButtonHtml(p, d, true, segs)}
    </div>`;
  }
  html += "</section>";
  return html;
}
function calendarHtml() {
  if (!calMonth) calMonth = LB.todayLocal().slice(0, 7);
  const [y, m] = calMonth.split("-").map(Number);
  const first = calMonth + "-01";
  const startDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const today = LB.todayLocal();
  let html = header("Calendário", "Toque num dia para ver e marcar");
  html += `<section class="card"><div class="row">
    <button class="circle small" data-action="cal-prev" aria-label="Mês anterior">‹</button>
    <span class="grow bold" style="text-align:center">${MONTHS[m - 1]} de ${y}</span>
    <button class="circle small" data-action="cal-next" aria-label="Próximo mês">›</button></div>
    <div class="cal-grid" style="margin-top:12px">
    ${["dom","seg","ter","qua","qui","sex","sáb"].map(d => `<div class="cal-wd">${d}</div>`).join("")}`;
  for (let i = 0; i < startDow; i++) html += "<div></div>";
  for (let day = 1; day <= daysInMonth; day++) {
    const date = calMonth + "-" + String(day).padStart(2, "0");
    let dots = "", comment = false;
    for (const p of state.programs) {
      const done = allMarks(p).has(date);
      const together = markSet(p.cloudId, "together").has(date);
      if (done) dots += `<span class="dot" style="background:${together ? "#9333ea" : cssColor(programColor(p))}"></span>`;
      if (commentsOf(p.cloudId, date).length) comment = true;
    }
    html += `<button class="cal-day ${date === today ? "today" : ""} ${date > today ? "future" : ""}" data-action="cal-day" data-date="${date}">
      ${comment ? '<span class="cmt">💭</span>' : ""}${day}<span class="marks">${dots}</span></button>`;
  }
  html += "</div></section>";
  html += `<h2 class="sec">${fmtBR(calDay)}${calDay === today ? " · hoje" : ""}</h2>`;
  if (!state.programs.length) html += `<section class="card muted">Nenhum programa ainda.</section>`;
  for (const p of state.programs) {
    const segs = segmentsOf(p);
    const inRange = calDay >= LB.startDateOf(segs) && calDay <= LB.endDateOf(segs);
    const mine = markSet(p.cloudId, user.uid).has(calDay);
    const together = markSet(p.cloudId, "together").has(calDay);
    const readers = otherReaders(p, calDay);
    const colorCss = cssColor(programColor(p));
    html += `<section class="card day-card" style="border-left-color:${colorCss}">
      <span class="prog-pill" style="background:${colorCss}26;color:${colorCss}">${p.shared ? esc(LB.normalizeSharedSymbol(p.sharedSymbol)) + " " : "● "}${esc(p.name.toUpperCase())}</span>
      ${together ? `<span class="muted small bold"> ${esc(LB.normalizeSharedSymbol(p.sharedSymbol))} ${esc(LB.togetherLabel(p.sharedSymbol, false))}</span>` : mine ? `<span class="muted small bold"> ✓ lido</span>` : ""}
      <div class="row" style="margin-top:8px">
      <span class="grow"><span class="bold" style="font-size:17px">${inRange ? esc(LB.readingFor(segs, calDay)) : ""}</span><br>
      ${readers.length ? `<span class="readers">${esc(LB.readersLabel(readers, calDay === today))}</span>` : ""}</span>
      ${inRange ? `<button class="circle small" data-action="read" data-id="${esc(p.cloudId)}" data-date="${calDay}" aria-label="Abrir leitura">📖</button>
      ${p.shared ? `<button class="mark-circle" style="width:40px;height:40px;background:${together ? cssColor(programColor(p)) : "transparent"};border-color:${cssColor(programColor(p))};color:${together ? "#fff" : cssColor(programColor(p))}" data-action="mark-together" data-id="${esc(p.cloudId)}" data-date="${calDay}">${together ? "✓" : esc(LB.normalizeSharedSymbol(p.sharedSymbol))}</button>` : ""}
      <button class="mark-circle ${mine ? "done" : ""}" style="width:40px;height:40px" data-action="mark" data-id="${esc(p.cloudId)}" data-date="${calDay}">${mine ? "✓" : ""}</button>` : ""}
    </div></section>`;
  }
  return html;
}
function completedReadings() {
  const raw = (state.userDoc && state.userDoc.completedReadings) || "";
  return raw.split("\n").filter(Boolean).map(line => {
    const p = line.split("|");
    return { title: p[0] || "Leitura completa", start: p[1] || "", end: p[2] || "" };
  });
}
function saveCompletedReadings(list, skipRender) {
  const prev = userPrev();
  state.userDoc = Object.assign({}, state.userDoc, {
    completedReadings: list.map(r => [r.title, r.start, r.end].join("|")).join("\n") });
  pushUserDoc(prev); if (!skipRender) render();
}
function achievementStats() {
  const union = new Set();
  let markedSum = 0;
  for (const p of state.programs) {
    const marks = allMarks(p);
    markedSum += marks.size;
    for (const d of marks) union.add(d);
  }
  const firstMarks = state.programs.length
    ? allMarks(state.programs[0]) : new Set();
  let sharedCompleted = false;
  for (const p of state.programs) {
    if (!p.shared || (p.startChapter || 0) !== 0) continue;
    const segs = segmentsOf(p), total = LB.totalDaysOf(segs);
    const marks = allMarks(p);
    let done = 0;
    for (let i = 0; i < total; i++) {
      if (marks.has(LB.addDays(LB.startDateOf(segs), i))) done++;
    }
    if (total > 0 && done >= total) sharedCompleted = true;
  }
  return LB.achievementsCompute({ markDays: union, markedDaysSum: markedSum,
    firstProgramMarkDays: firstMarks, readings: completedReadings(),
    sharedProgramCompleted: sharedCompleted, today: LB.todayLocal() });
}
let checkingAchievements = false;
function checkAchievements() {
  if (checkingAchievements || !user || !state) return;
  checkingAchievements = true;
  try {
    /* Programa terminado registra a leitura completa sozinho,
       sem duplicar registro manual equivalente; uma vez por
       programa/período, mesmo se excluir depois. */
    const readings = completedReadings();
    if (!Array.isArray(state.achAutoRegistered)) state.achAutoRegistered = [];
    let readingsChanged = false;
    for (const p of state.programs) {
      if ((p.startChapter || 0) !== 0) continue;
      const segs = segmentsOf(p), total = LB.totalDaysOf(segs);
      const start = LB.startDateOf(segs), end = LB.endDateOf(segs);
      const marks = allMarks(p);
      let done = 0;
      for (let i = 0; i < total; i++) {
        if (marks.has(LB.addDays(start, i))) done++;
      }
      if (total <= 0 || done < total) continue;
      const key = p.cloudId + "@" + start + "@" + end;
      if (state.achAutoRegistered.includes(key)) continue;
      state.achAutoRegistered.push(key);
      if (LB.readingAlreadyRegistered(readings, start, end)) continue;
      readings.push({ title: "Leitura completa nº " + (readings.length + 1),
        start: LB.formatReadingDate(start), end: LB.formatReadingDate(end) });
      readingsChanged = true;
    }
    if (readingsChanged) saveCompletedReadings(readings, true);
    const stats = achievementStats();
    if (!Array.isArray(state.achPending)) state.achPending = [];
    if (!Array.isArray(state.achSeen)) {
      const seen = [...stats.legacyUnlockedIds];
      const fresh = LB.newlyUnlocked(stats.items, new Set(seen),
        state.achPending);
      state.achPending.push(...fresh);
      state.achSeen = seen.concat(fresh);
      saveState();
    } else {
      const fresh = LB.newlyUnlocked(stats.items,
        new Set(state.achSeen), state.achPending);
      if (fresh.length) {
        /* Data do desbloqueio pro certificado (v2.60): só daqui
           pra frente; conquista antiga sem registro mostra "—",
           sem inventar data. */
        if (!state.achDates || typeof state.achDates !== "object")
          state.achDates = {};
        for (const id of fresh)
          if (!state.achDates[id]) state.achDates[id] = LB.todayLocal();
        state.achPending.push(...fresh);
        state.achSeen.push(...fresh);
        saveState();
      }
    }
  } catch (e) { /* conquista nunca derruba a tela */ }
  checkingAchievements = false;
}
/* Caixa da conquista estilo certificado (v2.60, Ideia 3 aprovada
   pelo Renato em 26/12/2026): cartão creme no claro e escuro
   elegante no escuro, borda dourada dupla, medalha, título,
   frase de parabéns e três números — progresso real, data da
   conquista (quando registrada) e porcentagem. Apagada:
   certificado cinza com o que falta. Só aparência da caixa. */
function achievementCertificateHtml(a) {
  /* Data da conquista (v2.62): calculada dos dados quando der
     (com "≈" e "data calculada" se veio de período registrado/
     estimativa), senão a registrada pelo banner; valendo a mais
     antiga das duas. */
  const recorded = a.unlocked && state.achDates ? state.achDates[a.id] : null;
  const calculated = a.unlocked ? a.unlockDate : null;
  let shown = recorded, shownEstimated = false;
  if (calculated && (!recorded || calculated <= recorded)) {
    shown = calculated;
    shownEstimated = !!a.unlockDateEstimated;
  }
  const date = shown
    ? (shownEstimated ? "≈ " : "") + LB.formatReadingDate(shown) : "—";
  const dateLabel = shownEstimated ? "data calculada" : "data da conquista";
  const num = (value, label) => `<div class="cert-num">
      <span class="cert-num-v">${esc(value)}</span>
      <span class="cert-num-l">${esc(label)}</span></div>`;
  return `<div class="cert ${a.unlocked ? "" : "locked"}">
    <div class="cert-inner">
      <p class="cert-caps">Certificado de leitura</p>
      <div class="cert-medal">${a.unlocked ? "🏅" : "⚪"}</div>
      <h3 class="cert-title">${esc(a.title)}</h3>
      <p class="cert-desc">${esc(a.desc)}</p>
      <p class="cert-phrase">${a.unlocked
        ? "Parabéns! Conquista desbloqueada ✓" : esc(a.missingText)}</p>
      <div class="cert-nums">
        ${num(a.progressCurrent + " de " + a.progressTarget, a.progressUnit)}
        ${num(date, dateLabel)}
        ${num(a.progressPercent + "%", "do critério")}
      </div>
    </div></div>
    <div class="dlg-actions"><button class="btn small"
      data-action="dlg-close">Fechar</button></div>`;
}
function achievementBannerHtml() {
  if (!state || !Array.isArray(state.achPending)
      || !state.achPending.length) return "";
  const stats = achievementStats();
  const item = stats.items.find(i => i.id === state.achPending[0]);
  if (!item) return "";
  return `<div class="ach-banner" role="status">
    <div class="ach-banner-top"><span>Conquista desbloqueada!</span>
      ${state.achPending.length > 1
        ? `<span>1 de ${state.achPending.length}</span>` : ""}
      <button class="ach-banner-x" data-action="ach-close"
        aria-label="Fechar aviso de conquista">✕</button></div>
    <div class="ach-banner-main"><span class="ach-banner-medal">🏅</span>
      <span class="grow"><span class="bold">${esc(item.title)}</span><br>
      <span class="small">${esc(item.desc)}</span></span>
      <button class="btn small ach-banner-see"
        data-action="ach-see">Ver conquistas</button></div></div>`;
}
function achievementsHtml() {
  const stats = achievementStats();
  const readings = completedReadings();
  let html = header("Conquistas", "Sua história de leitura, celebrada 🏅");
  html += `<section class="card"><p class="bold" style="font-size:17px;margin:0">📚 Bíblia lida por completo: ${stats.completed} ${stats.completed === 1 ? "vez" : "vezes"}</p>
    <p class="muted" style="margin:6px 0 0">Dias de leitura: ${stats.totalDays} · Sequência atual: ${stats.currentStreak} dias</p>
    ${stats.bestStreak > stats.currentStreak
      ? `<p class="muted small" style="margin:4px 0 0">Melhor sequência: ${stats.bestStreak} dias</p>` : ""}
    ${stats.firstReadingDate
      ? `<p class="muted small" style="margin:4px 0 0">Contando desde a primeira leitura registrada, em ${esc(LB.formatReadingDate(stats.firstReadingDate))}.</p>` : ""}
    </section>`;
  let section = null;
  for (const a of stats.items) {
    if (a.section !== section) {
      if (section !== null) html += `</div>`;
      section = a.section;
      html += `<h2 class="sec">${esc(section)}</h2><div class="ach-grid">`;
    }
    const pending = Array.isArray(state.achPending)
      && state.achPending.includes(a.id);
    html += `<button class="ach-tile ${a.unlocked ? "" : "locked"} ${pending ? "fresh" : ""}"
        data-action="ach-tile" data-id="${esc(a.id)}">
      <span class="medal">${a.unlocked ? "🏅" : "⚪"}</span>
      <span class="ach-name">${esc(a.title)}</span>
      <span class="ach-short">${esc(a.shortDesc)}</span></button>`;
  }
  if (section !== null) html += `</div>`;
  /* Registro em linha do tempo (prévia aprovada): cabeçalho com
     resumo continua; mais antigas em cima descendo pras mais
     novas, número em círculo sobre a linha, cartão com borda na
     cor do tema. Fechado mostra ano que terminou + selinho de
     dias; tocar abre os detalhes no próprio cartão. Cores de
     acordo com o tema (--purple/--deep/--soft no CSS). */
  let firstYear = 0, totalDuration = 0, dated = 0;
  for (const r of readings) {
    const startIso = LB.parseReadingDate(r.start);
    if (startIso) {
      const y = Number(startIso.slice(0, 4));
      if (!firstYear || y < firstYear) firstYear = y;
    }
    const days = LB.readingDurationDays(r.start, r.end);
    if (days > 0) { totalDuration += days; dated++; }
  }
  let average = "—";
  if (dated > 0) {
    const avg = Math.round(totalDuration / dated);
    average = (avg >= 330 && avg <= 400) ? "~1 ano" : avg + " dias";
  }
  html += `<section class="card"><div class="reg-head">
    <p class="bold" style="margin:0;font-size:16px">📜 Leituras completas</p>
    <p class="sub" style="margin:4px 0 0">Cada vez que você terminou a Bíblia, com início e fim. As leituras antigas contam nas conquistas.</p>
    <div class="reg-stats">
      <div class="reg-stat"><b>${readings.length}</b><small>${readings.length === 1 ? "leitura" : "leituras"}</small></div>
      <div class="reg-stat"><b>${firstYear || "—"}</b><small>desde</small></div>
      <div class="reg-stat"><b>${average}</b><small>cada uma</small></div>
    </div></div><div class="reg-tl">`;
  const order = readings.map((r, k) => k).sort((a, b) => {
    const ea = LB.parseReadingDate(readings[a].end);
    const eb = LB.parseReadingDate(readings[b].end);
    if (!ea && !eb) return a - b;
    if (!ea) return 1;
    if (!eb) return -1;
    if (ea !== eb) return ea < eb ? -1 : 1;
    const sa = LB.parseReadingDate(readings[a].start) || "";
    const sb = LB.parseReadingDate(readings[b].start) || "";
    return sa === sb ? a - b : (sa < sb ? -1 : 1);
  });
  for (const k of order) {
    const r = readings[k];
    const m = String(r.title || "").match(/nº\s*(\d+)/);
    const number = m ? m[1] : String(k + 1);
    const days = LB.readingDurationDays(r.start, r.end);
    const endIso = LB.parseReadingDate(r.end);
    const endYear = endIso ? endIso.slice(0, 4) : "";
    const expanded = expandedReading === k;
    html += `<div class="reg-item">
      <span class="reg-num">${number}</span>
      <button class="reg-main" data-action="reading-toggle" data-index="${k}"
        aria-expanded="${expanded}"
        aria-label="${expanded ? "Fechar" : "Abrir"} detalhes da leitura nº ${number}">
        <span><span class="reg-year">${endYear || "—"}</span><br>
        <span class="reg-sub">Leitura nº ${number}${endYear ? " · terminou em " + endYear : ""}</span></span>
        ${days > 0 ? `<span class="reg-dur">${days} ${days === 1 ? "dia" : "dias"}</span>` : ""}
        <span class="reg-chev">${expanded ? "⌄" : "›"}</span>
      </button>
      ${expanded ? `<div class="reg-detail">
        <button class="reg-trash" data-action="reading-delete" data-index="${k}"
          aria-label="Excluir leitura nº ${number}">🗑 Excluir</button>
        <b>Detalhes</b>
        <small>Início: ${esc(r.start || "?")}</small>
        <small>Término: ${esc(r.end || "?")}</small>
        ${days > 0 ? `<small>Duração: ${days} ${days === 1 ? "dia" : "dias"} · ${esc(LB.readingDurationApprox(days))}</small>` : ""}
      </div>` : ""}
    </div>`;
  }
  html += `<div class="reg-item" style="border:none;background:transparent;padding:0;margin-bottom:0">
      <span class="reg-num" style="background:transparent;color:var(--purple);border:2px dashed var(--purple)">＋</span>
      <button class="reg-item reg-new" data-action="reading-new" style="margin-bottom:0">
        ＋ Nova leitura<small>início → término · 1 ano sugerido</small>
      </button></div></div>`;
  html += `</section>`;
  return html;
}
const SETTINGS_SUBS = [
  ["conta", "👤 Conta e sincronização"],
  ["programas", "📚 Programas de Leitura"],
  ["sobre", "ℹ️ Sobre"],
];
function settingsSubtitle(id) {
  if (id === "conta") return "Conectado · sincronização e código de convite";
  if (id === "programas") return state.programs.length
    ? state.programs.length + " programa(s) · cor, traço e opções"
    : "Nenhum programa ainda";
  return "Versão web para iPhone e navegador";
}
function programProgressPercent(p) {
  const segs = segmentsOf(p), total = LB.totalDaysOf(segs);
  if (!total) return 0;
  const marks = allMarks(p), start = LB.startDateOf(segs);
  let done = 0;
  for (let i = 0; i < total; i++) if (marks.has(LB.addDays(start, i))) done++;
  return Math.min(100, Math.round(done * 100 / total));
}
function programDaysLeft(p) {
  const segs = segmentsOf(p), total = LB.totalDaysOf(segs);
  if (!total) return 0;
  const marks = allMarks(p), start = LB.startDateOf(segs);
  let done = 0;
  for (let i = 0; i < total; i++) if (marks.has(LB.addDays(start, i))) done++;
  return Math.max(0, total - done);
}
function programTypeLabel(p) {
  const base = (p.startChapter || 0) > 0 ? "A partir de um livro" : "Bíblia inteira";
  return p.shared ? base + " · lido juntos " + LB.normalizeSharedSymbol(p.sharedSymbol) : base;
}
function settingsHtml() {
  const last = state.lastSync ? new Date(state.lastSync).toLocaleString("pt-BR") : "ainda não";
  const account = `<div class="row">${user.photo ? `<img class="avatar" style="margin:0;width:44px;height:44px" src="${esc(user.photo)}" alt="">` : ""}
    <span class="grow"><span class="bold">${esc(user.name || "")}</span><br><span class="muted small">${esc(user.email || "")}</span></span></div>
    <p class="muted small">Última sincronização: ${esc(last)}${state.pending.length ? " · " + state.pending.length + " mudança(s) esperando envio" : ""}</p>
    <div class="row" style="flex-wrap:wrap">
      <button class="btn sec small" data-action="sync">Sincronizar agora</button>
      <button class="btn sec small" data-action="join">Entrar com código</button>
      <button class="btn danger small" data-action="signout">Sair da conta</button></div>`;
  /* Programas separados nos Ajustes: lista com cor/nome/tipo/
     progresso; tocar abre tela só daquele programa. */
  const openProgram = settingsProgram
    ? state.programs.find(p => p.cloudId === settingsProgram) : null;
  if (settingsProgram && !openProgram) settingsProgram = null;
  let programs;
  if (!openProgram) {
    programs = state.programs.length ? "" :
      `<p class="muted">Nenhum programa ainda. Crie o primeiro ou entre com código de convite.</p>`;
    for (const p of state.programs) {
      const color = programColor(p);
      programs += `<button class="group-head" data-action="settings-program" data-id="${esc(p.cloudId)}"
        style="border-top:1px solid var(--line);padding:12px 0">
        <span style="width:38px;height:38px;border-radius:50%;background:${cssColor(color)};
          display:inline-grid;place-items:center;color:#fff;font-size:17px;flex:none">${p.shared ? esc(LB.normalizeSharedSymbol(p.sharedSymbol)) : "📖"}</span>
        <span class="grow" style="text-align:left;margin-left:12px"><span class="t">${esc(p.name)}</span><br>
        <span class="s">${esc(programTypeLabel(p))} · ${programProgressPercent(p)}%</span></span>
        <span style="font-size:26px;color:${cssColor(color)}">›</span></button>`;
    }
    programs += `<button class="group-head" data-action="new-program"
      style="border-top:1px solid var(--line);padding:12px 0">
      <span style="width:38px;height:38px;border-radius:50%;background:var(--soft,#eee);
        display:inline-grid;place-items:center;font-size:20px;flex:none">＋</span>
      <span class="grow" style="text-align:left;margin-left:12px"><span class="t">Novo programa de leitura</span><br>
      <span class="s">Bíblia inteira ou a partir de um livro</span></span>
      <span style="font-size:26px" class="muted">›</span></button>`;
  } else {
    const p = openProgram, color = programColor(p), stroke = programStroke(p);
    const owner = p.ownerUid === user.uid;
    const pct = programProgressPercent(p), left = programDaysLeft(p);
    /* Tela do programa harmoniosa: nome/tipo só no cabeçalho na
       cor do programa, com progresso, % e dias que faltam e a
       engrenagem dentro dele; cada assunto em cartão próprio;
       excluir discreto no fim. */
    programs = `<div class="prog-hero" style="background:linear-gradient(135deg,${cssColor(color)},${cssColor(color)})">
        <div class="row"><span class="grow bold" style="font-size:19px">${p.shared ? esc(LB.normalizeSharedSymbol(p.sharedSymbol)) + " " : ""}${esc(p.name)}</span>
        ${owner ? `<button class="prog-icon" data-action="config" data-id="${esc(p.cloudId)}" aria-label="Configurar programa">⚙️</button>` : ""}</div>
        <div class="small" style="opacity:.92">${esc(programTypeLabel(p))}${owner ? "" : " · criado por " + esc(memberName(p, p.ownerUid))}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="small bold">${pct}% concluído${left === 0 ? " · programa concluído ✓" : " · faltam " + left + (left === 1 ? " dia" : " dias")}</div></div>
      <section class="card"><label class="flabel" style="margin-top:0">Cor do programa</label><div class="swatches">
        ${PALETTE.map((c, i) => `<button class="swatch ${c === color ? "sel" : ""}" style="background:${cssColor(c)}" data-action="color" data-id="${esc(p.cloudId)}" data-color="${c}" aria-label="${PALETTE_NAMES[i]}">${c === color ? "✓" : ""}</button>`).join("")}
      </div></section>
      <section class="card"><label class="flabel" style="margin-top:0">Traço no calendário</label><div class="row">
        ${STROKES.map((st, i) => `<button class="stroke-opt ${i === stroke ? "sel" : ""}" data-action="stroke" data-id="${esc(p.cloudId)}" data-stroke="${i}" aria-label="${st}">${["⠿", "━", "〰", "⬤"][i]}</button>`).join("")}
      </div></section>
      ${p.shared && owner ? `<section class="card"><label class="flabel" style="margin-top:0">Símbolo do compartilhado</label><div class="row">
        ${LB.SHARED_SYMBOLS.map(sym => `<button class="circle ${LB.normalizeSharedSymbol(p.sharedSymbol) === sym ? "on" : ""}" style="${LB.normalizeSharedSymbol(p.sharedSymbol) === sym ? "background:" + cssColor(color) : ""}" data-action="symbol" data-id="${esc(p.cloudId)}" data-symbol="${sym}">${sym}</button>`).join("")}
      </div>
      <div style="margin-top:14px"><button class="btn sec small" data-action="invite" data-id="${esc(p.cloudId)}">Gerar código de convite</button></div></section>` : ""}
      ${owner ? `<button class="delete-quiet" data-action="delete-program" data-id="${esc(p.cloudId)}">Excluir programa</button>`
              : `<button class="delete-quiet" data-action="leave-program" data-id="${esc(p.cloudId)}">Sair deste programa</button>`}`;
  }
  const about = `<p class="muted">Mesmos programas e marcações do aplicativo Android, sincronizando pela sua conta Google.
     O texto da Bíblia fica guardado neste aparelho depois da primeira preparação.
     Widget, lembrete e aviso do amigo são só do aplicativo Android.</p>
     <button class="btn sec small" data-action="bible-redownload">Baixar a Bíblia de novo</button>`;
  const bodies = { conta: account, programas: programs, sobre: about };
  /* Ajustes em lista + sub-tela (pedido do Renato): tocar numa
     subconfiguração abre uma tela só dela, com voltar pra lista;
     nada de expandir acordeão na mesma tela. */
  if (settingsSub && bodies[settingsSub]) {
    const title = SETTINGS_SUBS.find(([id]) => id === settingsSub)[1];
    const inProgram = settingsSub === "programas" && settingsProgram;
    return `<div style="margin:4px 0 10px"><button class="btn sec small"
        data-action="settings-back">← ${inProgram ? "Programas" : "Ajustes"}</button></div>`
      + (inProgram ? "" : header(title, settingsSubtitle(settingsSub)))
      + (inProgram ? bodies[settingsSub]
                   : `<section class="card">${bodies[settingsSub]}</section>`);
  }
  settingsSub = null; settingsProgram = null;
  let html = header("Ajustes", "Conta e programas ⚙️");
  for (const [id, title] of SETTINGS_SUBS) {
    html += `<section class="card" style="padding:6px 16px">
      <button class="group-head" data-action="settings-sub" data-id="${id}">
      <span class="grow"><span class="t">${esc(title)}</span><br>
      <span class="s">${esc(settingsSubtitle(id))}</span></span>
      <span style="font-size:26px" class="muted">›</span></button></section>`;
  }
  return html;
}
/* Bíblia Rápida enxuta: buscar livro/capítulo/versículo */
let quick = { stage: "book", book: -1, chapter: 0, verse: 0, verseEnd: 0, query: "" };
function quickSuggestions(q) {
  const nq = LB.normalizeText(q).replace(/\s+/g, "");
  if (!nq) return [];
  return LB.BOOKS.map((name, i) => ({ name, i }))
    .filter(b => LB.normalizeText(b.name).replace(/\s+/g, "").startsWith(nq)
      || LB.normalizeText(LB.ABBR[b.i]).replace(/[.\s]/g, "").startsWith(nq));
}
function quickHtml() {
  let html = header("Bíblia Rápida", "Ache o versículo rapidinho 🔍");
  if (!bible) return html + bibleGateHtml();
  const ref = quick.book >= 0
    ? LB.BOOKS[quick.book] + (quick.chapter ? " " + quick.chapter : "") + (quick.verse ? ":" + quick.verse : "")
    : "";
  html += `<div class="searchbox"><div class="refline">${esc(ref || "Digite o livro…")}</div>
    <div class="searchrow"><span style="font-size:22px">🔍</span>
    <input id="q" placeholder="Livro, capítulo, versículo" value="${esc(quick.query)}" autocomplete="off"></div>
    <div class="suggs" id="suggs"></div></div>`;
  if (quick.stage === "book") {
    html += `<h2 class="sec">Escrituras Hebraicas</h2><div class="bookgrid">`
      + LB.BOOKS.slice(0, 39).map((n, i) => `<button data-action="quick-book" data-book="${i}">${esc(LB.ABBR[i])}<small>${esc(n)}</small></button>`).join("") + "</div>";
    html += `<h2 class="sec">Escrituras Gregas</h2><div class="bookgrid">`
      + LB.BOOKS.slice(39).map((n, i) => `<button data-action="quick-book" data-book="${i + 39}">${esc(LB.ABBR[i + 39])}<small>${esc(n)}</small></button>`).join("") + "</div>";
  } else if (quick.stage === "chapter") {
    html += `<h2 class="sec">Capítulo</h2><div class="numgrid">`
      + Array.from({ length: LB.CHAPTERS[quick.book] }, (_, i) =>
        `<button data-action="quick-chapter" data-chapter="${i + 1}">${i + 1}</button>`).join("") + "</div>";
  } else if (quick.stage === "verse") {
    const global = LB.globalChapter(quick.book, quick.chapter);
    const verses = chapterVerses(global);
    const first = verses.findIndex(v => String(v || "").trim()) + 1 || 1;
    html += `<h2 class="sec">Versículo</h2><div class="numgrid">`
      + Array.from({ length: verses.length - first + 1 }, (_, i) =>
        `<button data-action="quick-verse" data-verse="${first + i}">${first + i}</button>`).join("") + "</div>";
  } else if (quick.stage === "read") {
    const global = LB.globalChapter(quick.book, quick.chapter);
    const verses = chapterVerses(global);
    html += `<div class="read-tools">
      <button class="circle" data-action="quick-prev" aria-label="Capítulo anterior">‹</button>
      <span class="grow bold" style="text-align:center">${esc(LB.chapterName(global))}</span>
      <button class="circle" data-action="quick-copy" aria-label="Copiar referência e texto">📋</button>
      <button class="circle" data-action="quick-next" aria-label="Próximo capítulo">›</button></div>
      <article class="chapter" style="font-size:${state.fontSize}px">`;
    verses.forEach((text, i) => {
      const v = i + 1;
      if (!String(text || "").trim()) return;
      const hl = quick.verse && v >= quick.verse && v <= (quick.verseEnd || quick.verse);
      html += `<p class="verse ${hl ? "hl" : ""}" ${v === quick.verse ? 'id="quick-target"' : ""}><span class="vnum">${v}</span>${esc(text)}</p>`;
    });
    html += "</article>";
  }
  return html;
}
function loginHtml() {
  return header("Leitura da Bíblia Genuss", "Sua leitura, em qualquer aparelho 📖", true)
    + `<section class="card empty"><div class="big">📖</div>
    <p class="bold">Entre com a sua conta Google</p>
    <p class="muted">Os mesmos programas, marcações e comentários do aplicativo Android aparecem aqui.</p>
    <button class="btn wide" data-action="signin">Entrar com o Google</button></section>`;
}
function render() {
  const app = $("#app");
  if (!user) { app.innerHTML = loginHtml(); return; }
  checkAchievements();
  const keepScroll = screen === "schedule" && render._schedScrolled ? window.scrollY : null;
  const views = { home: homeHtml, calendar: calendarHtml, achievements: achievementsHtml,
    settings: settingsHtml, reading: readingHtml, schedule: scheduleHtml, quick: quickHtml };
  const navScreen = ["home", "calendar", "achievements", "settings"].includes(screen) ? screen
    : screen === "schedule" || screen === "reading" ? "home" : screen;
  app.innerHTML = (views[screen] || homeHtml)()
    + achievementBannerHtml()
    + `<nav class="bottom">${NAV.map(([id, ic, label]) =>
      `<button class="${navScreen === id ? "on" : ""}" data-action="nav" data-screen="${id}"><span class="ic">${ic}</span>${label}</button>`).join("")}</nav>`;
  if (screen === "schedule") {
    if (keepScroll !== null) window.scrollTo(0, keepScroll);
    else if (!render._schedScrolled) {
      render._schedScrolled = true;
      const go = () => { const t = $("#sched-today"); if (t) t.scrollIntoView({ block: "center" }); };
      if (window.requestAnimationFrame) window.requestAnimationFrame(go); else go();
    }
  } else render._schedScrolled = false;
  if (screen === "quick") {
    const q = $("#q");
    if (q) {
      q.addEventListener("input", () => {
        quick.query = q.value;
        const suggs = quick.stage === "book" ? quickSuggestions(q.value) : [];
        $("#suggs").innerHTML = suggs.slice(0, 8).map(b =>
          `<button data-action="quick-book" data-book="${b.i}">${esc(b.name)}</button>`).join("");
        if (suggs.length === 1 && q.value.trim().length >= 2) pickQuickBook(suggs[0].i);
      });
      q.addEventListener("keydown", e => {
        if (e.key !== "Enter") return;
        const n = parseInt(q.value, 10);
        if (quick.stage === "chapter" && n >= 1 && n <= LB.CHAPTERS[quick.book]) pickQuickChapter(n);
        else if (quick.stage === "verse" && n >= 1) pickQuickVerse(n);
        else if (quick.stage === "book") {
          const s = quickSuggestions(q.value);
          if (s.length) pickQuickBook(s[0].i);
        }
      });
    }
    const target = $("#quick-target");
    if (target) target.scrollIntoView({ block: "center" });
  }
  const regStart = $("#reg-start"), regEnd = $("#reg-end");
  if (regStart && regEnd) {
    regEnd.addEventListener("input", () => { regEnd.dataset.touched = "1"; });
    regStart.addEventListener("change", () => {
      if (regStart.value && !regEnd.dataset.touched) {
        regEnd.value = LB.suggestedReadingEnd(regStart.value);
      }
    });
  }
  const ct = $("#comment-text");
  if (ct && readingCtx) ct.addEventListener("input", () => {
    const key = readingCtx.cloudId + "|" + readingCtx.date;
    const prevDraft = commentDrafts[key] || {};
    commentDrafts[key] = { text: ct.value,
      reference: ($("#comment-ref") || {}).value || "",
      verseText: prevDraft.verseText };
  });
}
function quickStep() {
  navStack.push(snapshotNav());
  try { history.pushState({ lb: navStack.length }, ""); } catch (e) {}
  render();
}
function pickQuickBook(book) {
  quickStep();
  quick.book = book; quick.chapter = 0; quick.verse = 0; quick.verseEnd = 0; quick.query = "";
  if (LB.CHAPTERS[book] === 1) { quick.chapter = 1; quick.stage = "verse"; }
  else quick.stage = "chapter";
  render();
}
function pickQuickChapter(chapter) {
  quickStep();
  quick.chapter = chapter; quick.verse = 0; quick.query = ""; quick.stage = "verse"; render();
}
function pickQuickVerse(verse) {
  quickStep();
  quick.verse = verse; quick.verseEnd = verse; quick.query = ""; quick.stage = "read"; render();
}

/* ---------- diálogos ---------- */
function showDialog(html) {
  let dlg = $("#dlg");
  if (!dlg) { dlg = document.createElement("dialog"); dlg.id = "dlg"; document.body.appendChild(dlg); }
  dlg.innerHTML = html;
  dlg.showModal();
  try { history.pushState({ lbDialog: true }, ""); } catch (e) {}
  return dlg;
}
const closeDialog = () => {
  const d = $("#dlg");
  if (d && d.open) {
    d.close();
    /* consome o passo do diálogo sem disparar a volta de tela */
    if (history.state && history.state.lbDialog) {
      navStack.push(snapshotNav());
      history.back();
    }
  }
};

/* Caixa de nova leitura (v2.57, 26/12/2026): rodinhas
   dia/mês/ano lado a lado, término sugerido 1 ano depois. */
function wheelsHtml(id, iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const months = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  const opts = (from, to, sel, label) => {
    let out = "";
    for (let v = from; v <= to; v++)
      out += `<option value="${v}" ${v === sel ? "selected" : ""}>${label ? label(v) : v}</option>`;
    return out;
  };
  const yearNow = Number(LB.todayLocal().slice(0, 4));
  return `<div class="row" style="gap:8px">
    <label class="grow" style="text-align:center"><span class="muted small">Dia</span>
      <select class="field" id="${id}-day" size="5">${opts(1, 31, d)}</select></label>
    <label class="grow" style="text-align:center"><span class="muted small">Mês</span>
      <select class="field" id="${id}-month" size="5">${opts(1, 12, m, v => months[v - 1])}</select></label>
    <label class="grow" style="text-align:center"><span class="muted small">Ano</span>
      <select class="field" id="${id}-year" size="5">${opts(1950, yearNow + 5, y)}</select></label>
  </div>`;
}
function wheelsIso(id) {
  const y = Number($("#" + id + "-year").value);
  const m = Number($("#" + id + "-month").value);
  const lastDay = new Date(y, m, 0).getDate();
  const d = Math.min(Number($("#" + id + "-day").value), lastDay);
  return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");
}
function setWheels(id, iso) {
  const [y, m, d] = iso.split("-").map(Number);
  $("#" + id + "-day").value = d;
  $("#" + id + "-month").value = m;
  $("#" + id + "-year").value = y;
}
function showNewReadingDialog() {
  const today = LB.todayLocal();
  showDialog(`<h3>Nova leitura completa</h3>
    <label class="flabel">Início</label>
    ${wheelsHtml("reg-start", today)}
    <label class="flabel">Término (sugerido: um ano depois do início)</label>
    ${wheelsHtml("reg-end", LB.suggestedReadingEnd(today))}
    <div class="dlg-actions">
      <button class="btn sec small" data-action="dlg-close">Cancelar</button>
      <button class="btn small" data-action="reading-add">＋ Registrar leitura</button>
    </div>`);
  let endTouched = false;
  for (const part of ["day", "month", "year"]) {
    $("#reg-start-" + part).addEventListener("change", () => {
      if (!endTouched) setWheels("reg-end", LB.suggestedReadingEnd(wheelsIso("reg-start")));
    });
    $("#reg-end-" + part).addEventListener("change", () => { endTouched = true; });
  }
}
function programFormHtml(p) {
  const creating = !p;
  const segs = p ? segmentsOf(p) : null;
  const startChapter = p ? (p.startChapter || 0) : 0;
  const book = LB.bookIndexOf(startChapter), chapter = LB.chapterOf(startChapter);
  return `<h3>${creating ? "＋ Novo programa" : "⚙️ Configurar programa"}</h3>
  <label class="flabel">Nome</label>
  <input class="field" id="pf-name" maxlength="40" value="${esc(p ? p.name : "Novo programa")}">
  <label class="flabel">Tipo de programação (quantidade por dia)</label>
  <select class="field" id="pf-years">${[1,2,3,4,5].map(y =>
    `<option value="${y}" ${p && p.years === y ? "selected" : ""}>Sequencial (${y} ${y === 1 ? "ano" : "anos"}) · ≈${Math.round(LB.calibratedCharsPerDay(y) / LB.CHARS_PER_MINUTE)} min/dia</option>`).join("")}</select>
  <label class="flabel">Começar em (pode ser no meio da Bíblia)</label>
  <div class="row"><select class="field grow" id="pf-book">${LB.BOOKS.map((n, i) =>
    `<option value="${i}" ${i === book ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>
  <select class="field" id="pf-chapter" style="width:96px;flex:none"></select></div>
  <label class="flabel">Data de início</label>
  <input class="field" type="date" id="pf-date" value="${esc(p ? p.startDate : LB.todayLocal())}">
  <label class="row" style="margin-top:16px;gap:10px">
    <input type="checkbox" id="pf-shared" ${p && p.shared ? "checked" : ""} ${p && p.ownerUid !== user.uid ? "disabled" : ""} style="width:22px;height:22px">
    <span>Programa compartilhado (outra pessoa pode entrar com código)</span></label>
  ${p && p.ownerUid !== user.uid ? `<p class="muted small">Só quem criou o programa pode mudar isso.</p>` : ""}
  <p class="muted small" id="pf-preview"></p>
  <div class="dlg-actions">
    <button class="btn sec small" data-action="dlg-close">Cancelar</button>
    <button class="btn small" data-action="${creating ? "program-create" : "program-save"}" ${p ? `data-id="${esc(p.cloudId)}"` : ""}>${creating ? "Criar programa" : "Salvar"}</button>
  </div>`;
}
function wireProgramForm(p) {
  const bookSel = $("#pf-book"), chSel = $("#pf-chapter");
  const fillChapters = () => {
    const book = Number(bookSel.value);
    const current = p && LB.bookIndexOf(p.startChapter || 0) === book ? LB.chapterOf(p.startChapter || 0) : 1;
    chSel.innerHTML = Array.from({ length: LB.CHAPTERS[book] }, (_, i) =>
      `<option value="${i + 1}" ${i + 1 === current ? "selected" : ""}>${i + 1}</option>`).join("");
    preview();
  };
  const preview = () => {
    const years = Number($("#pf-years").value);
    const startChapter = LB.globalChapter(Number(bookSel.value), Number(chSel.value || 1));
    const startDate = $("#pf-date").value || LB.todayLocal();
    const segs = LB.initialFrom(startDate, startChapter, years);
    $("#pf-preview").textContent = "De " + LB.chapterName(startChapter) + " até Apocalipse · "
      + LB.totalDaysOf(segs) + " dias · termina em " + fmtBR(LB.endDateOf(segs)) + ".";
  };
  bookSel.addEventListener("change", fillChapters);
  chSel.addEventListener("change", preview);
  $("#pf-years").addEventListener("change", preview);
  $("#pf-date").addEventListener("change", preview);
  fillChapters();
}
function readProgramForm() {
  return { name: $("#pf-name").value.trim().slice(0, 40),
    years: Number($("#pf-years").value),
    startChapter: LB.globalChapter(Number($("#pf-book").value), Number($("#pf-chapter").value)),
    startDate: $("#pf-date").value || LB.todayLocal(),
    shared: $("#pf-shared").checked };
}

/* ---------- voltar do navegador em camadas ----------
   Cada tela empilha um passo no histórico: voltar fecha o diálogo,
   depois volta da leitura/programação/Bíblia Rápida para a tela de
   onde veio, e só sai do site a partir da inicial. */
let navStack = [];
function snapshotNav() {
  return { screen, readingCtx, scheduleCtx, calDay, settingsSub, settingsProgram,
    quick: Object.assign({}, quick), scrollY: window.scrollY };
}
function go(next) {
  if (next === screen && next !== "reading" && next !== "schedule") { render(); return; }
  navStack.push(snapshotNav());
  if (navStack.length > 40) navStack.shift();
  try { history.pushState({ lb: navStack.length }, ""); } catch (e) {}
  screen = next;
  render();
}
function goHome() {
  navStack = [];
  screen = "home";
  try { history.replaceState({ lb: 0 }, ""); } catch (e) {}
  render();
}
window.addEventListener("popstate", () => {
  const dlg = $("#dlg");
  if (dlg && dlg.open) { dlg.close(); return; }
  const prev = navStack.pop();
  if (!prev) { screen = "home"; render(); return; }
  screen = prev.screen; settingsSub = prev.settingsSub || null;
  settingsProgram = prev.settingsProgram || null;
  readingCtx = prev.readingCtx;
  scheduleCtx = prev.scheduleCtx; calDay = prev.calDay; quick = prev.quick;
  render();
  if (screen === "schedule") {
    render._schedScrolled = true;
    window.scrollTo(0, prev.scrollY || 0);
  } else window.scrollTo(0, prev.scrollY || 0);
});

/* ---------- eventos ---------- */
document.addEventListener("click", async e => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action, id = el.dataset.id, date = el.dataset.date;
  const p = id ? programById(id) : null;
  try {
    if (action === "signin") await signIn();
    else if (action === "signout") { await auth.signOut(); }
    else if (action === "nav") { if (el.dataset.screen === "settings") { settingsSub = null; settingsProgram = null; } go(el.dataset.screen); window.scrollTo(0, 0); }
    else if (action === "settings-sub") {
      navStack.push(snapshotNav());
      try { history.pushState({ lb: navStack.length }, ""); } catch (e) {}
      settingsSub = id; render(); window.scrollTo(0, 0);
    }
    else if (action === "settings-program") {
      navStack.push(snapshotNav());
      try { history.pushState({ lb: navStack.length }, ""); } catch (e) {}
      settingsProgram = id; render(); window.scrollTo(0, 0);
    }
    else if (action === "settings-back") {
      if (navStack.length) history.back();
      else if (settingsProgram) { settingsProgram = null; render(); window.scrollTo(0, 0); }
      else { settingsSub = null; render(); window.scrollTo(0, 0); }
    }
    else if (action === "ach-close" || action === "ach-see") {
      if (Array.isArray(state.achPending)) state.achPending.shift();
      saveState();
      if (action === "ach-see") { go("achievements"); window.scrollTo(0, 0); }
      else render();
    }
    else if (action === "ach-tile") {
      const item = achievementStats().items.find(i => i.id === id);
      if (item) showDialog(achievementCertificateHtml(item));
    }
    else if (action === "sync") { syncbar("Sincronizando…"); await syncNow(true); }
    else if (action === "read") { readingCtx = { cloudId: id, date }; go("reading"); window.scrollTo(0, 0); ensureBible(); }
    else if (action === "jw") openInJwLibrary(p, date);
    else if (action === "schedule") { scheduleCtx = { cloudId: id }; render._schedScrolled = false; go("schedule"); }
    else if (action === "comment") { readingCtx = { cloudId: id, date }; go("reading"); ensureBible();
      setTimeout(() => { const t = $("#comment-text") || $("#comment-card"); if (t) { t.scrollIntoView({ block: "center" }); if (t.id === "comment-text") t.focus(); } }, 60); }
    else if (action === "mark") toggleMark(p, date, false);
    else if (action === "mark-together") toggleMark(p, date, true);
    else if (action === "mark-all-overdue") {
      const segs = segmentsOf(p), today = LB.todayLocal();
      const overdue = [];
      for (let i = 0; i < LB.totalDaysOf(segs); i++) {
        const d = LB.addDays(LB.startDateOf(segs), i);
        if (d < today && !allMarks(p).has(d)) overdue.push(d);
      }
      if (confirm("Marcar " + overdue.length + " dias atrasados como lidos?")) {
        const set = markSet(p.cloudId, user.uid);
        overdue.forEach(d => set.add(d));
        marksOf(p.cloudId)[user.uid] = Array.from(set).sort();
        saveState(); render();
        writeOps(overdue.map(d => ({ id: "mark:" + p.cloudId + ":" + d + ":" + user.uid,
          kind: "mark", cloudId: p.cloudId, date: d, markUid: user.uid, read: true, prev: false })));
      }
    }
    else if (action === "copy") {
      await ensureBible();
      if (!bible) { toast("Prepare o texto da Bíblia primeiro."); return; }
      const range = LB.verseRangeFor(segmentsOf(p), date);
      const text = LB.listeningText(p.name, range, chapterVerses);
      if (!text) { toast("Nada para copiar neste dia."); return; }
      try { await navigator.clipboard.writeText(text); }
      catch (err) {
        const ta = document.createElement("textarea");
        ta.value = text; document.body.appendChild(ta); ta.select();
        document.execCommand("copy"); ta.remove();
      }
      toast("Leitura copiada — é só colar no aplicativo de leitura 📋");
    }
    else if (action === "font-minus" || action === "font-plus") {
      const prev = userPrev();
      state.fontSize = Math.max(14, Math.min(30, state.fontSize + (action === "font-plus" ? 1 : -1)));
      saveState(); render(); pushUserDoc(prev);
    }
    else if (action === "verse-toggle") {
      const chapter = Number(el.dataset.chapter), verse = Number(el.dataset.verse);
      const key = p.cloudId + "|" + date;
      const draftNow = commentDrafts[key] || {};
      const myNow = commentsOf(p.cloudId, date).find(c => c.authorUid === user.uid);
      let verses = draftNow.verseText !== undefined
        ? LB.parseStoredReflectionVerses(draftNow.verseText)
        : myNow ? versesForComment(myNow) : [];
      const exists = verses.some(v => v.chapter === chapter && v.verse === verse);
      if (exists) verses = verses.filter(v => !(v.chapter === chapter && v.verse === verse));
      else {
        const text = String(chapterVerses(chapter)[verse - 1] || "").trim();
        if (text) verses.push({ chapter, verse, text });
      }
      verses = LB.sortReflectionVerses(verses);
      editingComments.add(key);
      commentDrafts[key] = {
        text: ($("#comment-text") || {}).value ?? draftNow.text ?? (myNow ? myNow.text : ""),
        reference: LB.reflectionReference(verses),
        verseText: LB.serializeReflectionVerses(verses) };
      render();
      toast(exists ? LB.chapterName(chapter) + ":" + verse + " tirado da reflexão."
        : "📌 " + LB.chapterName(chapter) + ":" + verse + " anexado à reflexão do dia.");
    }
    else if (action === "comment-edit") {
      editingComments.add(p.cloudId + "|" + date); render();
      setTimeout(() => { const t = $("#comment-text"); if (t) t.focus(); }, 60);
    }
    else if (action === "comment-cancel") {
      delete commentDrafts[p.cloudId + "|" + date];
      editingComments.delete(p.cloudId + "|" + date); render();
    }
    else if (action === "comment-save") {
      const typedRef = $("#comment-ref").value.trim();
      const draftNow = commentDrafts[p.cloudId + "|" + date] || {};
      const myNow = commentsOf(p.cloudId, date).find(c => c.authorUid === user.uid);
      let verseText = "";
      if (draftNow.verseText !== undefined
          && typedRef === LB.reflectionReference(
              LB.parseStoredReflectionVerses(draftNow.verseText))) {
        verseText = draftNow.verseText;
      } else if (myNow && typedRef === myNow.reference && myNow.verseText) {
        verseText = myNow.verseText;
      } else {
        verseText = LB.serializeReflectionVerses(resolveReflectionVerses(typedRef));
      }
      saveComment(p, date, $("#comment-text").value.trim(), typedRef, verseText);
    }
    else if (action === "comment-delete") {
      if (confirm("Excluir o seu comentário deste dia?")) saveComment(p, date, "", "");
    }
    else if (action === "cal-prev" || action === "cal-next") {
      const [y, m] = calMonth.split("-").map(Number);
      const d = new Date(Date.UTC(y, m - 1 + (action === "cal-next" ? 1 : -1), 1));
      calMonth = d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
      render();
    }
    else if (action === "cal-day") { calDay = date; render(); }
    else if (action === "members") {
      const names = (p.memberUids || []).filter(u => (p.memberNames || {})[u] !== "__leave__")
        .map(u => memberName(p, u));
      toast("No programa: " + LB.joinNames(names));
    }
    else if (action === "rename" && p.ownerUid === user.uid) {
      const name = prompt("Nome do programa", p.name);
      if (name && name.trim()) { const prev = snap(p); p.name = name.trim().slice(0, 40); pushProgram(p, prev); render(); }
    }
    else if (action === "new-program") { showDialog(programFormHtml(null)); wireProgramForm(null); }
    else if (action === "config" && p.ownerUid === user.uid) { showDialog(programFormHtml(p)); wireProgramForm(p); }
    else if (action === "program-create") {
      const form = readProgramForm();
      if (!form.name) { toast("Escreva um nome para o programa."); return; }
      closeDialog(); await createProgram(form); goHome();
    }
    else if (action === "program-save") {
      const form = readProgramForm();
      if (!form.name) { toast("Escreva um nome para o programa."); return; }
      const scheduleChanged = form.years !== p.years || form.startChapter !== p.startChapter
        || form.startDate !== p.startDate;
      if (scheduleChanged && !confirm("Refazer a programação?\n\nAs marcações de dias passados ficam guardadas; as de hoje em diante serão removidas, porque a leitura de cada dia muda.")) return;
      const prev = snap(p);
      p.name = form.name;
      if (p.ownerUid === user.uid) p.shared = form.shared;
      if (scheduleChanged) {
        p.years = form.years; p.startChapter = form.startChapter; p.startDate = form.startDate;
        p.segments = LB.serializeSegments(LB.initialFrom(form.startDate, form.startChapter, form.years));
        const today = LB.todayLocal();
        for (const kind of [user.uid, "together"]) {
          const kept = (marksOf(p.cloudId)[kind] || []).filter(d => d < today);
          const removed = (marksOf(p.cloudId)[kind] || []).filter(d => d >= today);
          marksOf(p.cloudId)[kind] = kept;
          writeOps(removed.map(d => ({ id: "mark:" + p.cloudId + ":" + d + ":" + kind,
            kind: "mark", cloudId: p.cloudId, date: d, markUid: kind, read: false, prev: true })));
        }
      }
      closeDialog(); pushProgram(p, prev); render();
      toast("Programa salvo ✓");
    }
    else if (action === "color" || action === "stroke") {
      const prev = userPrev();
      const localId = LB.localIdFor(p.cloudId, p.ownerUid, user.uid);
      state.settings[localId] = Object.assign({ color: programColor(p), stroke: programStroke(p) },
        state.settings[localId]);
      if (action === "color") state.settings[localId].color = Number(el.dataset.color);
      else state.settings[localId].stroke = Number(el.dataset.stroke);
      saveState(); render(); pushUserDoc(prev);
    }
    else if (action === "symbol" && p.ownerUid === user.uid) {
      const prev = snap(p); p.sharedSymbol = el.dataset.symbol; pushProgram(p, prev); render();
    }
    else if (action === "invite") {
      const code = await generateInvite(p);
      showDialog(`<h3>Código de convite</h3>
        <p class="muted">Passe este código para a pessoa entrar no programa “${esc(p.name)}”. Ele vale uma vez; para outra pessoa, gere outro.</p>
        <div class="code-big">${esc(LB.formatInviteCode(code))}</div>
        <div class="dlg-actions">
          <button class="btn sec small" data-action="copy-code" data-code="${esc(LB.formatInviteCode(code))}">Copiar código</button>
          <button class="btn small" data-action="dlg-close">Pronto</button></div>`);
    }
    else if (action === "copy-code") {
      try { await navigator.clipboard.writeText(el.dataset.code); toast("Código copiado ✓"); } catch (err) {}
    }
    else if (action === "join") {
      showDialog(`<h3>Entrar com código</h3>
        <p class="muted">Digite o código de convite que você recebeu.</p>
        <input class="field" id="join-code" placeholder="ABCD-EFGH-JKMN" style="text-transform:uppercase;text-align:center;font-size:20px;font-weight:800;letter-spacing:2px">
        <div class="dlg-actions">
          <button class="btn sec small" data-action="dlg-close">Cancelar</button>
          <button class="btn small" data-action="join-confirm">Entrar</button></div>`);
      setTimeout(() => { const i = $("#join-code"); if (i) i.focus(); }, 60);
    }
    else if (action === "join-confirm") {
      const name = await joinWithCode($("#join-code").value);
      closeDialog(); goHome();
      toast("Você entrou em “" + name + "” 🎉");
    }
    else if (action === "delete-program") {
      if (confirm("Excluir o programa “" + p.name + "” para todo mundo?\n\nMarcações e comentários somem para todos. Não tem como desfazer.")) {
        await deleteProgram(p); toast("Programa excluído.");
      }
    }
    else if (action === "leave-program") {
      if (confirm("Sair do programa “" + p.name + "”?\n\nEle some daqui; para os outros, continua igual.")) {
        await leaveProgram(p); toast("Você saiu do programa.");
      }
    }
    else if (action === "reading-new") {
      showNewReadingDialog();
    }
    else if (action === "reading-toggle") {
      const idx = Number(el.dataset.index);
      expandedReading = expandedReading === idx ? -1 : idx;
      render();
    }
    else if (action === "reading-add") {
      const startIso = wheelsIso("reg-start"), endIso = wheelsIso("reg-end");
      if (startIso && endIso && endIso < startIso) {
        toast("O término está antes do início. Confira as datas.");
        return;
      }
      const list = completedReadings();
      list.push({ title: "Leitura completa nº " + (list.length + 1),
        start: LB.formatReadingDate(startIso),
        end: LB.formatReadingDate(endIso) });
      closeDialog();
      expandedReading = -1;
      saveCompletedReadings(list);
      toast("📚 Leitura registrada! Agora são " + list.length + " vezes a Bíblia inteira.");
    }
    else if (action === "reading-delete") {
      const list = completedReadings();
      const idx = Number(el.dataset.index);
      const title = (list[idx] && list[idx].title) || "esta leitura";
      if (!confirm("Excluir " + title + "?\n\nEla sai do registro e das conquistas. Não tem como desfazer.")) return;
      list.splice(idx, 1);
      expandedReading = -1;
      saveCompletedReadings(list);
    }
    else if (action === "quick") { quick = { stage: "book", book: -1, chapter: 0, verse: 0, verseEnd: 0, query: "" }; go("quick"); ensureBible(); }
    else if (action === "quick-book") pickQuickBook(Number(el.dataset.book));
    else if (action === "quick-chapter") pickQuickChapter(Number(el.dataset.chapter));
    else if (action === "quick-verse") pickQuickVerse(Number(el.dataset.verse));
    else if (action === "quick-prev" || action === "quick-next") {
      let global = LB.globalChapter(quick.book, quick.chapter) + (action === "quick-next" ? 1 : -1);
      global = Math.max(0, Math.min(LB.TOTAL_CHAPTERS - 1, global));
      quick.book = LB.bookIndexOf(global); quick.chapter = LB.chapterOf(global);
      quick.verse = 0; quick.verseEnd = 0; render(); window.scrollTo(0, 0);
    }
    else if (action === "quick-copy") {
      const global = LB.globalChapter(quick.book, quick.chapter);
      const verses = chapterVerses(global);
      const from = quick.verse || 1, to = quick.verseEnd || from;
      const text = LB.chapterName(global) + (quick.verse ? ":" + from + (to > from ? "–" + to : "") : "")
        + " — " + verses.slice(from - 1, to).filter(Boolean).join(" ");
      try { await navigator.clipboard.writeText(text); toast("Texto copiado 📋"); } catch (err) {}
    }
    else if (action === "bible-retry") { bibleState = "idle"; ensureBible(); }
    else if (action === "bible-redownload") {
      bible = null; bibleState = "idle";
      try { await idbSet("bible-v1", null); } catch (e) {}
      toast("Baixando a Bíblia de novo…");
      ensureBible();
    }
    else if (action === "dlg-close") closeDialog();
  } catch (err) {
    toast(friendlyError(err));
  }
});

/* ---------- início ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && user) syncNow(false);
});
window.addEventListener("online", () => { if (user) syncNow(false); });
setInterval(() => { if (user && !document.hidden) syncNow(false); }, 5 * 60000);
if (auth) {
  auth.getRedirectResult().then(res => {
    if (res && res.credential && res.credential.accessToken)
      setDriveToken(res.credential.accessToken, 3600, res.user && res.user.email);
  }).catch(e => toast("Não consegui entrar: " + friendlyError(e)));
  auth.onAuthStateChanged(u => {
    if (u) {
      const changedAccount = !user || user.uid !== u.uid;
      /* Nova geração: sincronização/envio começados na conta
         anterior param de aplicar resultado e de enviar fila. */
      if (changedAccount) authGen++;
      user = { uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "" };
      if (changedAccount) { state = loadState(u.uid); screen = "home"; navStack = []; }
      render();
      syncNow(false);
      ensureBible();
    } else {
      if (user) authGen++;
      user = null; state = emptyState(); screen = "home"; navStack = [];
      render();
    }
  });
} else {
  render();
}
