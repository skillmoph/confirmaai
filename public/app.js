(function () {
'use strict';
const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TYPES = [
  ['casamento', '💐', 'Casamento'], ['noivado', '💍', 'Noivado'], ['aniversario', '🎂', 'Aniversário'], ['cha-de-bebe', '🍼', 'Chá de Bebê'],
  ['cha-revelacao', '👶', 'Chá Revelação'], ['cha-de-fraldas', '🧷', 'Chá de Fraldas'], ['cha-de-casa-nova', '🏠', 'Chá de Casa Nova'],
  ['cha-de-panela', '🥘', 'Chá de Panela'], ['cha-de-lingerie', '👙', 'Chá de Lingerie'], ['quinze-anos', '👸', 'Quinze Anos'],
  ['bodas', '💎', 'Bodas'], ['festa-infantil', '🎡', 'Festa Infantil'], ['festa-pet', '🐶', 'Festinha do Pet'], ['festa-junina', '🎪', 'Festa Junina'],
  ['natal', '🎅', 'Natal'], ['igreja', '⛪', 'Eventos de Igreja'], ['empresarial', '🏢', 'Eventos Empresariais'], ['churrasco', '🍖', 'Churrasco'],
];
const ic = (slug, cls) => `<img class="${cls || 'ti'}" src="/img/tipos/${slug}.webp" alt="" loading="lazy">`;
const im = (p, cls) => `<img class="${cls}" src="/img/${p}.webp" alt="" loading="lazy">`;
const typeOf = (slug) => TYPES.find((t) => t[0] === slug);
const MY = 'mev_events';
const myEvents = () => { try { return JSON.parse(localStorage.getItem(MY) || '[]'); } catch { return []; } };
const saveMy = (e) => { const l = myEvents().filter((x) => x.id !== e.id); l.unshift(e); localStorage.setItem(MY, JSON.stringify(l.slice(0, 50))); };

function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2200); }
const SES = 'mev_session';
const session = () => { try { return JSON.parse(localStorage.getItem(SES) || 'null'); } catch { return null; } };
const setSession = (s) => { if (s) localStorage.setItem(SES, JSON.stringify(s)); else localStorage.removeItem(SES); };
async function api(a, params = {}, body, admin) {
  const q = new URLSearchParams({ a, ...params });
  const headers = { 'Content-Type': 'application/json' };
  const ses = session();
  if (ses) headers['Authorization'] = 'Bearer ' + ses.token;
  if (admin && admin !== 'conta') headers['x-admin'] = admin;
  const r = await fetch('/api?' + q, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Erro'), { status: r.status });
  return j;
}
async function logout() {
  try { await api('logout', {}, {}, 'conta'); } catch {}
  setSession(null);
  toast('Você saiu da conta');
  if (location.pathname === '/entrar' || location.pathname.startsWith('/g/')) { history.pushState(null, '', '/'); }
  route();
}
const fmtDate = (d, t) => {
  if (!d) return '';
  const [y, m, da] = d.split('-').map(Number);
  const dt = new Date(y, m - 1, da);
  let s = dt.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return t ? `${s} às ${t}` : s;
};
const mapUrl = (l) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l);
const origin = location.origin;
const guestLink = (id, g) => `${origin}/e/${id}` + (g ? `?g=${g}` : '');
const wa = (text) => 'https://wa.me/?text=' + encodeURIComponent(text);
const money = (v, c) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: c || 'BRL' });
async function copy(t) { try { await navigator.clipboard.writeText(t); } catch { const i = document.createElement('input'); i.value = t; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); } toast('Copiado!'); }

function layout(inner, opts = {}) {
  const s = session();
  const authNav = s
    ? `<a href="/meus-eventos" data-link>Meus eventos</a><button class="btn ghost sm" id="sair" type="button" title="${esc(s.email)}">Sair</button>`
    : `<a href="/meus-eventos" data-link>Meus eventos</a><a class="mhide" href="/entrar" data-link>Entrar</a>`;
  return `<header class="nav"><a class="logo" href="/" data-link><img class="logo-ic" src="/img/icone-app.png" alt="">Vem pra Festa</a>
  <nav><a class="hide" href="/#recursos" >Recursos</a><a class="hide" href="/demo" data-link>Exemplo</a>${authNav}<a class="btn sm" href="/novo" data-link>Criar convite</a></nav></header>
  ${inner}
  ${opts.nofooter ? '' : `<footer>© ${new Date().getFullYear()} Vem pra Festa · Convite online simples e grátis<br><a href="/" data-link><b>Crie seu convite grátis</b></a> · <a href="/privacidade" data-link>Privacidade</a> · <a href="/termos" data-link>Termos de uso</a></footer>`}`;
}

/* ---------- Landing ---------- */
function landing(type) {
  const t = type ? typeOf(type) : null;
  const title = t ? `Convite online de ${t[2]}` : 'Convite online com confirmação de presença';
  document.title = `${title} | Vem pra Festa`;
  const createHref = '/novo' + (t ? `?tipo=${t[0]}` : '');
  $app.innerHTML = layout(`
  <div class="hero"><span class="eyebrow">Grátis · Sem cadastro · Sem cartão</span>${t ? ic(t[0], 'hero-ic') : ''}<h1>${esc(title)} <em>em 1 minuto</em></h1>
  <p>Crie o link, mande no WhatsApp e veja quem confirmou presença em tempo real. Simples assim.</p>
  <div class="row"><a class="btn" href="${createHref}" data-link>Criar meu convite</a><a class="btn ghost" href="/demo" data-link>Ver exemplo de convite</a></div><small>Você gerencia tudo por um link mágico</small>${t ? '' : im('hero', 'hero-img')}</div>
  <div class="wrap"><section><h2 style="text-align:center">Seu convite pronto em 3 passos</h2><div class="steps">
   <div class="card step"><img class="step-ic" src="/img/passos/criar.webp" alt=""><b>1</b><h3>Crie o convite</h3><p>Nome, local e data do evento.</p></div>
   <div class="card step"><img class="step-ic" src="/img/passos/whatsapp.webp" alt=""><b>2</b><h3>Compartilhe no WhatsApp</h3><p>Envie o link onde quiser.</p></div>
   <div class="card step"><img class="step-ic" src="/img/passos/acompanhar.webp" alt=""><b>3</b><h3>Acompanhe as confirmações</h3><p>Lista de presença simples, sempre atualizada.</p></div></div></section>
  <section><div class="stats card"><div><img class="st-ic" src="/img/passos/gratis.webp" alt=""><strong>100% grátis</strong>para criar e compartilhar</div><div><img class="st-ic" src="/img/passos/link.webp" alt=""><strong>1 link</strong>para todos os convidados</div><div><img class="st-ic" src="/img/passos/semcadastro.webp" alt=""><strong>0 cadastro</strong>você gerencia por um link mágico</div></div></section>
  <section><h2 style="text-align:center">Tipos de eventos</h2><div class="chips">${TYPES.map((x) => `<a class="chip" href="/convite/${x[0]}" data-link>${ic(x[0], 'chip-ic')}${x[2]}</a>`).join('')}</div></section>
  <section><h2 style="text-align:center">O que é confirmação de presença online?</h2><p style="max-width:640px;margin:0 auto">Confirmação de presença online (RSVP) é a forma de saber quem vai ao seu evento sem perguntar um por um: você envia um único link do convite, cada convidado toca em Confirmar presença pelo celular e a lista se atualiza sozinha no seu painel, em tempo real.</p></section>
  <section id="recursos"><h2 style="text-align:center">Tudo para organizar seu evento</h2><div class="feat">
   ${[['Convites nominais', 'Gere um link para cada convidado, já com o nome preenchido.'], ['Envio simples', 'WhatsApp, redes sociais, e-mail ou SMS.'], ['Validação', 'Evita nomes duplicados e confirmações repetidas.'], ['QR Code', 'Imprima no convite físico para confirmar rápido.'], ['Link para Canva', 'Coloque o link direto na arte do seu convite.'], ['Lista de presentes', 'Receba por Pix direto na sua conta, sem comissão.'], ['Comprovantes', 'Convidados anexam o comprovante do Pix.'], ['Lista em PDF', 'Baixe a lista ordenada, com tags, para conferência.'], ['Acompanhantes', 'Defina quantos acompanhantes cada convidado pode levar.'], ['Tags e filtros', 'Mesa 1, Família, Veganos: organize como quiser.'], ['Ações em massa', 'Selecione vários convidados e altere de uma vez.'], ['Prazo de confirmação', 'Feche as respostas na data que você escolher.']].map((f, i) => `<div class="card"><img class="feat-ic" src="/img/${['recursos/nominais','recursos/envio','recursos/validacao','recursos/qrcode','recursos/canva','recursos/presentes','recursos/comprovantes','recursos/pdf','recursos/acompanhantes','recursos/tags','recursos/acoes','passos/acompanhar'][i]}.webp" alt="" loading="lazy"><h3>${f[0]}</h3><p>${f[1]}</p></div>`).join('')}
  </div></section>
  <section><h2 style="text-align:center">Dúvidas frequentes</h2>
   <details><summary>Como funciona a plataforma?</summary><p>Você cria um link e compartilha com quem quer convidar. Cada pessoa abre o link, informa o nome e confirma presença. Você acompanha tudo em um painel.</p></details>
   <details><summary>Posso usar gratuitamente?</summary><p>Sim. Criar o evento, receber confirmações e baixar a lista é grátis.</p></details>
   <details><summary>Preciso criar conta?</summary><p>Não é obrigatório. Ao criar o evento você recebe um link de administração: guarde esse link, ele é a sua chave. Se quiser, crie uma conta grátis em "Entrar" para ver e gerenciar seus eventos de qualquer aparelho.</p></details>
   <details><summary>Como informo o local aos convidados?</summary><p>Preencha o endereço. Ao confirmar, o convidado vê o botão "Abrir no mapa" (Google Maps).</p></details>
   <details><summary>Posso liberar acompanhantes?</summary><p>Sim, e definir um limite por convidado. Também dá para não liberar.</p></details>
   <details><summary>Como funciona a lista de presentes?</summary><p>Opcional. Você informa a chave Pix e os presentes. O dinheiro vai direto para a sua conta, sem intermediação.</p></details>
   <details><summary>Consigo gerar um PDF da lista?</summary><p>Sim, a qualquer momento, dentro do painel do evento.</p></details>
  </section>
  <section><h2 style="text-align:center">Guias</h2><p style="text-align:center"><a href="/guia/confirmacao-de-presenca-pelo-whatsapp" data-link>Confirmação de presença pelo WhatsApp</a> · <a href="/guia/lista-de-presenca-online" data-link>Lista de presença online</a> · <a href="/guia/convite-online-gratis" data-link>Convite online grátis</a></p><p style="text-align:center"><small>Atualizado em novembro de 2026.</small></p></section></div>`);
}

/* ---------- Create ---------- */
function createPage() {
  document.title = 'Criar convite | Vem pra Festa';
  const q = new URLSearchParams(location.search);
  const t = typeOf(q.get('tipo') || '');
  const v = { title: q.get('title') || '', date: q.get('date') || '', time: q.get('time') || '', location: q.get('location') || '' };
  $app.innerHTML = layout(`<div class="wrap"><div class="creategrid"><div class="formcard"><h2>Dados do evento</h2>
  <form id="f">
   <label class="f">Nome do evento<input class="in" name="title" required maxlength="120" placeholder="${t ? 'Ex.: ' + t[2] + ' da Maria' : 'Ex.: Aniversário da Maria'}" value="${esc(v.title)}"></label>
   <div class="two"><label class="f">Data<input class="in" type="date" name="date" required value="${esc(v.date)}"></label><label class="f">Hora<input class="in" type="time" name="time" value="${esc(v.time || '19:00')}"></label></div>
   <label class="f">Data limite para confirmar (opcional)<input class="in" type="date" name="deadline"></label>
   <label class="f">Local ou endereço<input class="in" name="location" maxlength="300" placeholder="Rua, número, cidade" value="${esc(v.location)}"></label>
   <label class="f">Mensagem para os convidados (opcional)<textarea class="in" name="message" rows="3" maxlength="1000" placeholder="Ex.: Traga seu apetite!"></textarea></label>
   <label class="sw">Deixar levar acompanhantes<input type="checkbox" name="allowCompanions" checked></label>
   <label class="f" id="maxw">Limite de acompanhantes por convidado<select class="in" name="maxCompanions">${[1,2,3,4,5,6,7,8,9,10].map((n) => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
   <div id="err"></div>
   <button class="btn block" id="go">Continuar</button><p class="ghost-sub" style="text-align:center">Grátis. Sem cadastro.</p>
  </form></div><div class="preview"><div class="pv-label">Prévia do convite</div><div class="pv-card"><div class="pv-inner">${t ? ic(t[0], 'pv-ic') : '<img class="pv-ic" src="/img/icone-app.png" alt="">'}<h3 id="pv-title">${esc(v.title) || 'Nome do evento'}</h3><div class="pv-when" id="pv-when">Escolha a data</div><div class="pv-where" id="pv-where"></div><span class="pv-btn">Confirmar presença</span></div></div><p class="ghost-sub" style="text-align:center;margin-top:10px">É assim que seus convidados vão ver.</p></div></div>`);
  const f = document.getElementById('f');
  const sync = () => { document.getElementById('maxw').style.display = f.allowCompanions.checked ? '' : 'none'; };
  f.allowCompanions.onchange = sync; sync();
  const pv = { title: document.getElementById('pv-title'), when: document.getElementById('pv-when'), where: document.getElementById('pv-where') };
  const upd = () => { pv.title.textContent = f.title.value.trim() || 'Nome do evento'; pv.when.textContent = f.date.value ? fmtDate(f.date.value, f.time.value) : 'Escolha a data'; pv.where.textContent = f.location.value.trim(); };
  ['title', 'date', 'time', 'location'].forEach((n) => { f[n].addEventListener('input', upd); f[n].addEventListener('change', upd); }); upd();
  const submit = async (data) => {
    const btn = document.getElementById('go'); btn.disabled = true; btn.textContent = 'Criando...';
    try {
      const r = await api('create', {}, { ...data, type: t ? t[0] : '' }, session() ? 'conta' : undefined);
      saveMy({ id: r.id, token: r.adminToken, title: data.title, date: data.date });
      if (session()) toast('Evento salvo na sua conta');
      history.pushState(null, '', `/g/${r.id}/${r.adminToken}?novo=1`); route();
    } catch (e) { document.getElementById('err').innerHTML = `<div class="msg err">${esc(e.message)}</div>`; btn.disabled = false; btn.textContent = 'Continuar'; }
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(f);
    submit({ title: d.get('title'), date: d.get('date'), time: d.get('time'), deadline: d.get('deadline'), location: d.get('location'), message: d.get('message'), allowCompanions: f.allowCompanions.checked, maxCompanions: Number(d.get('maxCompanions')) });
  };
  if (q.get('mode') === 'create' && v.title) submit({ ...v, allowCompanions: true, maxCompanions: 3 });
}

/* ---------- Guest page ---------- */
async function guestPage(id, demo) {
  let ev;
  if (demo) ev = { id: 'demo', title: 'Aniversário de 30 da Júlia', date: nextSaturday(), time: '21:00', location: 'Rooftop Vista 44, Rua Augusta 1200, São Paulo - SP', allowCompanions: true, maxCompanions: 2, message: 'Vem comemorar comigo! Gin e drinks até 23h, depois DJ a noite toda. Chegue cedo e traga sua melhor energia!', type: 'aniversario', contributions: { enabled: true, pixKey: 'julia.30@exemplo.com', receiver: 'Júlia Santos', requireProof: false, currency: 'BRL', gifts: [{ id: 'a', name: 'Cota da viagem de aniversário', value: 100 }, { id: 'b', name: 'Kit bar em casa', value: 150 }] }, confirmedCount: 42 };
  else {
    $app.innerHTML = layout('<div class="hero"><p>Carregando...</p></div>', { nofooter: true });
    try { ev = await api('event', { id, g: new URLSearchParams(location.search).get('g') || '' }); }
    catch (e) { $app.innerHTML = layout(`<div class="hero">${im('nao-encontrado', 'st-img')}<h1>Evento não encontrado</h1><p>Confira o link com quem convidou você.</p><a class="btn" href="/" data-link>Ir para o início</a></div>`); return; }
  }
  document.title = `${ev.title} | Vem pra Festa`;
  const t = typeOf(ev.type) || ['', '🎉'];
  const inv = ev.invited;
  const c = ev.contributions || {};
  const done = demo ? null : (localStorage.getItem('mev_rsvp_' + ev.id) ? JSON.parse(localStorage.getItem('mev_rsvp_' + ev.id)) : null);
  const answered = (inv && inv.status !== 'pending') ? { status: inv.status, name: inv.name } : done;
  let cd = '';
  if (ev.date) {
    const diff = Math.ceil((new Date(ev.date + 'T' + (ev.time || '00:00')) - new Date()) / 864e5);
    if (diff > 0) cd = `<span class="inv-count">⏳ Faltam ${diff} dia${diff > 1 ? 's' : ''}</span>`;
    else if (diff === 0) cd = `<span class="inv-count">🎉 É hoje!</span>`;
  }
  $app.innerHTML = layout(`<div class="invite"><div class="inv-card">
    ${ev.bannerImg ? `<img class="inv-banner" src="${ev.bannerImg}" alt="">` : im('hero', 'inv-banner')}
    <div class="inv-body">
      ${ev.profileImg ? `<img class="inv-ic" src="${ev.profileImg}" alt="">` : (t[0] ? ic(t[0], 'inv-ic') : '<img class="inv-ic" src="/img/icone-app.png" alt="">')}
      <div class="inv-eyebrow">Você está convidado</div>
      <h1 class="inv-title">${esc(ev.title)}</h1>
      ${demo ? '<span class="chip">Exemplo de convite</span>' : ''}
      <div class="inv-div"><i></i>✦<i></i></div>
      ${cd}
      <div class="inv-rows">
        <div class="inv-row"><span class="inv-ico">📅</span><div><b>Quando</b><span>${esc(fmtDate(ev.date, ev.time))}</span></div></div>
        ${ev.location ? `<div class="inv-row"><span class="inv-ico">📍</span><div><b>Onde</b><span>${esc(ev.location)}</span><br><a class="btn ghost sm inv-map" href="${mapUrl(ev.location)}" target="_blank" rel="noopener">Abrir no mapa</a></div></div>` : ''}
        ${ev.message ? `<div class="inv-row"><span class="inv-ico">💬</span><div><b>Recado</b><span class="inv-quote">${esc(ev.message)}</span></div></div>` : ''}
        ${ev.deadline ? `<div class="inv-row"><span class="inv-ico">⏳</span><div><b>Confirme até</b><span>${esc(fmtDate(ev.deadline.slice(0, 10)))}</span></div></div>` : ''}
      </div>
      ${ev.confirmedCount ? `<div class="inv-social">🎉 ${ev.confirmedCount} pessoas já confirmaram</div>` : ''}
    </div>
  </div>
  <div class="info" id="rsvp"></div>
  ${c.enabled ? `<div class="info card giftcard">${im('presentes', 'gift-banner')}<h3>🎁 Presentes e contribuições</h3>
    ${c.receiver ? `<p class="ghost-sub">Quem recebe: ${esc(c.receiver)}</p>` : ''}
    ${(c.gifts || []).map((g) => `<div class="gift"><span>${esc(g.name)}</span><b>${g.value ? money(g.value, c.currency) : ''}</b></div>`).join('')}
    ${c.pixKey ? `<p style="margin-top:12px"><b>Chave Pix:</b> <span id="pix">${esc(c.pixKey)}</span></p><button class="btn ghost sm" id="cpix">Copiar chave Pix</button>` : ''}
    <p class="ghost-sub">O valor vai direto para a conta informada, sem intermediação.</p></div>` : ''}
  </div><a class="inv-badge" href="/" data-link>🎉 Feito com <b>Vem pra Festa</b> · Crie o seu grátis</a></div>`);
  const cp = document.getElementById('cpix'); if (cp) cp.onclick = () => copy(c.pixKey);
  const box = document.getElementById('rsvp');
  const renderForm = (prefill) => {
    const maxC = ev.allowCompanions ? (ev.maxCompanions || 0) : 0;
    box.innerHTML = `<div class="card rsvp-card"><h3 class="rsvp-title">Confirme sua presença</h3><form id="rf">
      <label class="f">Seu nome ${inv && inv.name ? '' : '(nome e sobrenome)'}<input class="in" name="name" required maxlength="80" placeholder="Nome e sobrenome" value="${esc(prefill?.name || (inv && inv.name) || '')}" ${inv && inv.name ? 'readonly' : ''}></label>
      ${maxC ? `<div id="comps"></div><button type="button" class="btn ghost sm" id="addc">+ Adicionar acompanhante</button>` : ''}
      ${c.enabled && c.requireProof ? `<label class="f" style="margin-top:12px">Comprovante do Pix<input class="in" type="file" accept="image/*" name="proof" required></label>` : (c.enabled ? `<label class="f" style="margin-top:12px">Comprovante do Pix (opcional)<input class="in" type="file" accept="image/*" name="proof"></label>` : '')}
      <div id="err"></div></form>
      <div class="rsvp-actions"><button class="btn block" id="yes">✔ Confirmar presença</button><button class="btn ghost block" id="no">Não poderei ir</button></div></div>`;
    const comps = document.getElementById('comps'); let n = 0;
    const addc = document.getElementById('addc');
    if (addc) addc.onclick = () => { if (n >= maxC) return toast(`Limite de ${maxC} acompanhante(s)`); n++; const d = document.createElement('div'); d.className = 'comp'; d.innerHTML = `<input class="in" style="margin:0" placeholder="Nome do acompanhante" maxlength="80"><button type="button" class="btn ghost sm">✕</button>`; d.querySelector('button').onclick = () => { d.remove(); n--; }; comps.appendChild(d); };
    const send = async (status) => {
      const f = document.getElementById('rf'); const err = document.getElementById('err'); err.innerHTML = '';
      if (!f.reportValidity()) return;
      if (demo) { box.innerHTML = `<div class="msg ok">✔ Isso é só um exemplo. No seu evento, a confirmação aparece no seu painel.</div>`; return; }
      const names = [...(comps ? comps.querySelectorAll('input') : [])].map((i) => i.value.trim()).filter(Boolean);
      let proof;
      const file = f.proof && f.proof.files && f.proof.files[0];
      if (file) proof = await shrink(file);
      const ybtn = document.getElementById('yes'), nbtn = document.getElementById('no'); ybtn.disabled = nbtn.disabled = true;
      try {
        await api('rsvp', { id: ev.id }, { name: f.name.value, status, companions: names, proof, inviteId: inv ? inv.id : undefined });
        localStorage.setItem('mev_rsvp_' + ev.id, JSON.stringify({ status, name: f.name.value, companions: names }));
        renderDone({ status, name: f.name.value });
      } catch (e) { err.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; ybtn.disabled = nbtn.disabled = false; }
    };
    document.getElementById('yes').onclick = () => send('yes');
    document.getElementById('no').onclick = () => send('no');
  };
  const renderDone = (a) => {
    if (a.status === 'yes') confetti();
    box.innerHTML = `${a.status === 'yes' ? '<img class="done-img" src="/img/sucesso.webp" alt="">' : ''}<div class="msg ${a.status === 'yes' ? 'ok' : 'warn'}" style="text-align:center;font-size:17px">${a.status === 'yes' ? `✔ Presença confirmada, ${esc(a.name.split(' ')[0])}! Até lá.` : `Resposta registrada, ${esc(a.name.split(' ')[0])}. Que pena que não dá!`}</div>
    <div class="row">${ev.location ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${mapUrl(ev.location)}">Abrir no mapa</a>` : ''}<button class="btn ghost sm" id="chg">Alterar resposta</button></div>`;
    document.getElementById('chg').onclick = () => renderForm({ name: a.name });
  };
  if (ev.closed && !answered) box.innerHTML = '<div class="msg warn">O prazo para confirmar presença já acabou.</div>';
  else if (answered) renderDone(answered);
  else renderForm();
}
function nextSaturday() { const d = new Date(); d.setDate(d.getDate() + 90); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
function nextYearDate() { const d = new Date(); d.setMonth(d.getMonth() + 3); return d.toISOString().slice(0, 10); }
function shrink(file, max = 1000, qual = 0.7) {
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => { const img = new Image(); img.onload = () => { const m = max, s = Math.min(1, m / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = img.width * s; cv.height = img.height * s; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', qual)); }; img.onerror = () => res(undefined); img.src = r.result; };
    r.onerror = () => res(undefined); r.readAsDataURL(file);
  });
}

/* ---------- Admin ---------- */
async function adminPage(id, token) {
  if (token === 'conta' && !session()) { history.replaceState(null, '', '/entrar'); route(); return; }
  $app.innerHTML = layout('<div class="hero"><p>Carregando painel...</p></div>', { nofooter: true });
  let data;
  try { data = await api('admin', { id }, undefined, token); }
  catch (e) { $app.innerHTML = layout(`<div class="hero">${im('link-invalido', 'st-img')}<h1>${token === 'conta' ? 'Entre para abrir o painel' : 'Link de administração inválido'}</h1><p>${token === 'conta' ? 'Este evento pertence a uma conta. Entre com o e-mail e a senha usados na criação.' : 'Use o link completo que você recebeu ao criar o evento.'}</p><a class="btn" href="${token === 'conta' ? '/entrar' : '/meus-eventos'}" data-link>${token === 'conta' ? 'Entrar' : 'Meus eventos'}</a></div>`); return; }
  if (token !== 'conta') saveMy({ id, token, title: data.event.title, date: data.event.date });
  let ev = data.event, guests = data.guests;
  let tab = 'lista', fStatus = 'all', fTag = '', fText = '', sel = new Set();
  document.title = `Painel: ${ev.title} | Vem pra Festa`;
  const isNew = new URLSearchParams(location.search).get('novo');
  const link = guestLink(id);
  const render = () => {
    const yes = guests.filter((g) => g.status === 'yes');
    const people = yes.reduce((n, g) => n + 1 + (g.companions || []).length, 0);
    const no = guests.filter((g) => g.status === 'no').length;
    const pend = guests.filter((g) => g.status === 'pending').length;
    $app.innerHTML = layout(`<div class="wrap">
    <div style="padding:10px 0"><h1 style="margin:0">${esc(ev.title)}</h1><div class="ghost-sub">${esc(fmtDate(ev.date, ev.time))}${ev.location ? ' · ' + esc(ev.location) : ''}</div></div>
    ${isNew ? `<div class="msg ok"><b>Evento criado!</b> Guarde esta página: o endereço dela é a sua chave de administração. <button class="btn sm ghost" id="cadm">Copiar link do painel</button></div>` : ''}
    <div class="card"><b>Link para os convidados</b><div class="share" style="margin-top:8px"><input class="in" readonly value="${esc(link)}" id="lk"><button class="btn sm" id="clk">Copiar</button><a class="btn sm amber" target="_blank" rel="noopener" href="${wa(`Você está convidado(a) para ${ev.title}! Confirme sua presença: ${link}`)}">Enviar no WhatsApp</a></div></div>
    <div class="kpis"><div class="card"><strong>${people}</strong>pessoas confirmadas</div><div class="card"><strong>${yes.length}</strong>convidados confirmados</div><div class="card"><strong>${no}</strong>não vão</div><div class="card"><strong>${pend}</strong>aguardando</div></div>
    <div class="tabs">${[['lista', 'Lista de convidados'], ['nominais', 'Convites nominais'], ['qr', 'QR Code'], ['presentes', 'Presentes e Pix'], ['config', 'Configurações']].map((x) => `<button class="tab ${tab === x[0] ? 'on' : ''}" data-tab="${x[0]}">${x[1]}</button>`).join('')}</div>
    <div id="tabbody"></div></div>`);
    const cadm = document.getElementById('cadm'); if (cadm) cadm.onclick = () => copy(location.origin + location.pathname);
    document.getElementById('clk').onclick = () => copy(link);
    document.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { tab = b.dataset.tab; render(); });
    ({ lista: tList, nominais: tNom, qr: tQr, presentes: tGifts, config: tCfg })[tab]();
  };
  const reload = async () => { const d = await api('admin', { id }, undefined, token); ev = d.event; guests = d.guests; };
  const stLabel = { yes: 'Confirmado', no: 'Não vai', pending: 'Aguardando' };

  function askDanger(o) {
    const byAccount = !!(session() && ev.hasOwner);
    const useManage = o.flow === 'event';
    const mode = byAccount ? 'conta' : (useManage ? (ev.hasManagePass ? 'gestao' : 'criar') : 'texto');
    const fieldHtml = mode === 'conta'
      ? `<label class="ghost-sub" for="delpw">Digite a senha da sua conta para confirmar</label><input class="in" id="delpw" type="password" autocomplete="current-password" placeholder="Sua senha">`
      : mode === 'gestao'
      ? `<label class="ghost-sub" for="delpw">Digite a senha de gestão do evento para confirmar</label><input class="in" id="delpw" type="password" placeholder="Senha de gestão">`
      : mode === 'criar'
      ? `<label class="ghost-sub" for="delpw">Este evento não tem conta. Crie uma senha de gestão para confirmar:</label><input class="in" id="delpw" type="password" placeholder="Nova senha de gestão (mín. 4)">`
      : `<label class="ghost-sub" for="delpw">Digite <b>EXCLUIR</b> para confirmar</label><input class="in" id="delpw" placeholder="EXCLUIR" autocomplete="off">`;
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="modal"><h3 style="margin:0 0 6px">${esc(o.title)}</h3>
      <p class="ghost-sub" style="margin:0 0 14px">${esc(o.body || 'Isso não pode ser desfeito.')}</p>
      ${fieldHtml}
      <div class="merr" id="delerr" style="display:none"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px"><button class="btn sm ghost" id="delcancel">Cancelar</button><button class="btn sm danger" id="delok">${esc(o.okLabel || 'Excluir')}</button></div></div>`;
    document.body.appendChild(back);
    const close = () => back.remove();
    back.onclick = (e) => { if (e.target === back) close(); };
    back.querySelector('#delcancel').onclick = close;
    const inp = back.querySelector('#delpw'); inp.focus();
    const err = back.querySelector('#delerr');
    const ok = back.querySelector('#delok');
    const go = async () => {
      ok.disabled = true; ok.textContent = 'Aguarde...';
      try {
        let body;
        if (mode === 'criar') body = { newPassword: inp.value };
        else if (mode === 'texto') body = { confirmText: inp.value };
        else body = { password: inp.value };
        await o.onOk(body);
        close();
      } catch (e2) {
        ok.disabled = false; ok.textContent = o.okLabel || 'Excluir';
        err.style.display = 'block'; err.textContent = e2.message || 'Não foi possível concluir';
      }
    };
    ok.onclick = go;
    back.querySelectorAll('input').forEach((i2) => i2.onkeydown = (e) => { if (e.key === 'Enter') go(); });
  }
  function askDelete(ids) {
    askDanger({
      flow: 'guest',
      title: `Excluir ${ids.length} convidado(s)?`,
      body: 'Isso não pode ser desfeito.',
      onOk: async (b) => {
        await api('bulk', { id }, { ids, op: 'delete', ...b }, token);
        sel = new Set([...sel].filter((x) => !ids.includes(x))); await reload(); toast('Excluído'); render();
      },
    });
  }
  function tList() {
    const tb = document.getElementById('tabbody');
    const tags = [...new Set([...(ev.tags || []), ...guests.flatMap((g) => g.tags || [])])];
    const shown = guests.filter((g) => (fStatus === 'all' || g.status === fStatus) && (!fTag || (g.tags || []).includes(fTag)) && (!fText || (g.name + ' ' + (g.companions || []).join(' ')).toLowerCase().includes(fText.toLowerCase())));
    const people = shown.filter((g) => g.status === 'yes').reduce((n, g) => n + 1 + (g.companions || []).length, 0);
    tb.innerHTML = `<div class="card panel-tools">
      <div class="pt-row"><input class="in pt-search" id="ft" placeholder="Buscar convidado" value="${esc(fText)}"><select class="in pt-sel" id="fs"><option value="all">Todos</option><option value="yes">Confirmados</option><option value="no">Não vão</option><option value="pending">Aguardando</option></select><select class="in pt-sel" id="ftag"><option value="">Todas as tags</option>${tags.map((t) => `<option ${t === fTag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="pt-sub"><span class="ghost-sub">${shown.length} convidado(s) · ${people} pessoa(s) confirmada(s)</span><span class="pt-exp"><button class="btn sm ghost" id="pdf">Baixar PDF</button><button class="btn sm ghost" id="csv">Baixar CSV</button><button class="btn sm danger" id="delev2">Excluir evento</button></span></div>
    </div>
    ${sel.size ? `<div class="bulkbar"><span class="bcount">✓ ${sel.size} selecionado(s)</span><input class="in" id="tagn" placeholder="Tag (ex.: Mesa 1)"><button class="btn sm" id="addtag">Aplicar tag</button><button class="btn sm ghost" id="rmtag">Remover tag</button><button class="btn sm ghost" id="mkyes">Marcar confirmado</button><button class="btn sm danger" id="del">Excluir</button><button class="btn sm ghost" id="clrsel">Limpar</button></div>` : ''}
    <div class="scroll"><table><thead><tr><th><input type="checkbox" id="all"></th><th>Nome</th><th>Status</th><th>Acompanhantes</th><th>Tags</th><th>Comprovante</th><th style="width:76px">Ações</th></tr></thead><tbody>
    ${shown.length ? shown.map((g) => `<tr><td><input type="checkbox" class="cb" data-id="${g.id}" ${sel.has(g.id) ? 'checked' : ''}></td><td>${esc(g.name)}${g.nominal ? ' <span class="ghost-sub">(nominal)</span>' : ''}</td><td class="st ${g.status}">${stLabel[g.status]}</td><td>${esc((g.companions || []).join(', '))}</td><td>${(g.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</td><td>${g.proof ? `<img class="proofimg" src="${g.proof}" data-big="1">` : ''}</td><td><button class="rowdel" data-del="${g.id}" title="Excluir ${esc(g.name)}">Excluir</button></td></tr>`).join('') : `<tr><td colspan="7" class="emptycell"><img class="em-ic" src="/img/recursos/envio.webp" alt="">Nenhuma confirmação ainda.<br><span class="ghost-sub">Compartilhe o link acima para receber as respostas.</span></td></tr>`}
    </tbody></table></div>`;
    document.getElementById('fs').value = fStatus;
    document.getElementById('ft').oninput = (e) => { fText = e.target.value; const p = e.target.selectionStart; tList(); const n = document.getElementById('ft'); n.focus(); n.setSelectionRange(p, p); };
    document.getElementById('fs').onchange = (e) => { fStatus = e.target.value; tList(); };
    document.getElementById('ftag').onchange = (e) => { fTag = e.target.value; tList(); };
    document.getElementById('all').onchange = (e) => { shown.forEach((g) => e.target.checked ? sel.add(g.id) : sel.delete(g.id)); tList(); };
    tb.querySelectorAll('.cb').forEach((c) => c.onchange = () => { c.checked ? sel.add(c.dataset.id) : sel.delete(c.dataset.id); tList(); });
    tb.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => askDelete([b.dataset.del]));
    tb.querySelectorAll('[data-big]').forEach((i) => i.onclick = () => { const w = window.open(); w.document.write(`<img src="${i.src}" style="max-width:100%">`); });
    const bulk = async (payload) => { await api('bulk', { id }, { ids: [...sel], ...payload }, token); await reload(); toast('Pronto'); render(); };
    const $b = (x) => document.getElementById(x);
    if ($b('addtag')) {
      $b('addtag').onclick = () => { const t = $b('tagn').value.trim(); if (t) bulk({ op: 'addTag', tag: t }); else toast('Digite a tag'); };
      $b('rmtag').onclick = () => { const t = $b('tagn').value.trim() || fTag; if (t) bulk({ op: 'removeTag', tag: t }); else toast('Digite a tag'); };
      $b('mkyes').onclick = () => bulk({ op: 'status', status: 'yes' });
      $b('del').onclick = () => askDelete([...sel]);
      $b('clrsel').onclick = () => { sel = new Set(); tList(); };
    }
    document.getElementById('delev2').onclick = () => askDanger({ flow: 'event', title: 'Excluir este evento?', body: 'Todas as confirmações serão apagadas junto. Isso não pode ser desfeito.', onOk: async (b) => { await api('delete', { id }, b, token); localStorage.setItem(MY, JSON.stringify(myEvents().filter((x) => x.id !== id))); history.pushState(null, '', '/meus-eventos'); route(); } });
    document.getElementById('pdf').onclick = () => printList(shown);
    document.getElementById('csv').onclick = () => {
      const rows = [['Nome', 'Status', 'Acompanhantes', 'Tags'], ...shown.map((g) => [g.name, stLabel[g.status], (g.companions || []).join('; '), (g.tags || []).join('; ')])];
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'convidados.csv'; a.click();
    };
  }
  function printList(list) {
    const w = window.open('', '_blank');
    const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    const total = sorted.filter((g) => g.status === 'yes').reduce((n, g) => n + 1 + (g.companions || []).length, 0);
    w.document.write(`<html><head><title>Lista de convidados</title><style>body{font-family:Arial,sans-serif;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:6px 8px;text-align:left;font-size:13px}th{background:#eee}</style></head><body><h2>${esc(ev.title)}</h2><p>${esc(fmtDate(ev.date, ev.time))}<br>${esc(ev.location || '')}<br><b>${total} pessoas confirmadas</b></p><table><tr><th>#</th><th>Nome</th><th>Status</th><th>Acompanhantes</th><th>Tags</th></tr>${sorted.map((g, i) => `<tr><td>${i + 1}</td><td>${esc(g.name)}</td><td>${stLabel[g.status]}</td><td>${esc((g.companions || []).join(', '))}</td><td>${esc((g.tags || []).join(', '))}</td></tr>`).join('')}</table><script>setTimeout(()=>print(),300)<\/script></body></html>`);
    w.document.close();
  }
  function tNom() {
    const tb = document.getElementById('tabbody');
    const noms = guests.filter((g) => g.nominal);
    tb.innerHTML = `<div class="card"><h3>Convites nominais</h3><p class="ghost-sub">Cole um nome por linha. Cada convidado recebe um link só dele, com o nome já preenchido.</p>
    <textarea class="in" id="names" rows="5" placeholder="Maria da Silva&#10;João Pereira"></textarea><div style="margin-top:10px"><button class="btn" id="mk">Gerar links</button></div></div>
    <div class="card" style="margin-top:14px"><h3>Links gerados (${noms.length})</h3>${noms.length ? noms.map((g) => { const l = guestLink(id, g.id); return `<div class="inv"><span><b>${esc(g.name)}</b> <span class="st ${g.status}">${stLabel[g.status]}</span></span><span class="row" style="gap:6px"><button class="btn sm ghost" data-c="${l}">Copiar</button><a class="btn sm" target="_blank" rel="noopener" href="${wa(`Oi, ${g.name.split(' ')[0]}! Você está convidado(a) para ${ev.title}. Confirme sua presença aqui: ${l}`)}">WhatsApp</a></span></div>`; }).join('') : '<p class="ghost-sub">Nenhum ainda.</p>'}</div>`;
    document.getElementById('mk').onclick = async () => { const names = document.getElementById('names').value.split('\n').map((s) => s.trim()).filter(Boolean); if (!names.length) return; await api('invite', { id }, { names }, token); await reload(); toast('Links gerados'); render(); };
    tb.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => copy(b.dataset.c));
  }
  function tQr() {
    const tb = document.getElementById('tabbody');
    const qr = window.qrcode(0, 'M'); qr.addData(link); qr.make();
    const svg = qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    tb.innerHTML = `<div class="card" style="text-align:center"><h3>QR Code do convite</h3><p class="ghost-sub">Imprima no convite físico. Quem escanear cai direto na confirmação de presença.</p><div class="qr" id="qrbox" style="width:260px">${svg}</div><div style="margin-top:12px"><button class="btn sm" id="dlqr">Baixar PNG</button></div><h3 style="margin-top:22px">Link para o Canva</h3><p class="ghost-sub">No Canva, selecione um texto ou imagem, clique em Link e cole o endereço abaixo.</p><div class="share"><input class="in" readonly value="${esc(link)}"><button class="btn sm" id="cc">Copiar</button></div></div>`;
    document.getElementById('cc').onclick = () => copy(link);
    document.getElementById('dlqr').onclick = () => {
      const s = document.querySelector('#qrbox svg'); const img = new Image();
      const blob = new Blob([s.outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"')], { type: 'image/svg+xml' });
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 800; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 800); x.drawImage(img, 0, 0, 800, 800); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'qrcode-convite.png'; a.click(); };
      img.src = URL.createObjectURL(blob);
    };
  }
  function tGifts() {
    const tb = document.getElementById('tabbody');
    const c = ev.contributions || { enabled: false, gifts: [], currency: 'BRL' };
    tb.innerHTML = `<div class="card"><h3>Lista de presentes e contribuições</h3>
    <label class="sw">Receber contribuições<input type="checkbox" id="cen" ${c.enabled ? 'checked' : ''}></label>
    <label class="f">Chave Pix<input class="in" id="cpix" value="${esc(c.pixKey || '')}" placeholder="CPF, e-mail, telefone ou chave aleatória"></label>
    <label class="f">Nome de quem recebe<input class="in" id="crec" value="${esc(c.receiver || '')}"></label>
    <label class="f">Moeda<select class="in" id="ccur">${['BRL', 'USD', 'EUR', 'GBP'].map((m) => `<option ${m === c.currency ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
    <label class="sw">Exigir comprovante<input type="checkbox" id="creq" ${c.requireProof ? 'checked' : ''}></label>
    <h3 style="margin-top:16px">Presentes</h3><div id="gl">${(c.gifts || []).map((g, i) => giftRow(g, i)).join('')}</div>
    <button class="btn sm ghost" id="addg">+ Adicionar presente</button><div style="margin-top:14px"><button class="btn" id="sg">Salvar</button></div></div>`;
    const gl = document.getElementById('gl');
    function giftRow(g) { return `<div class="comp g"><input class="in gn" style="margin:0" placeholder="Presente" value="${esc(g.name)}"><input class="in gv" style="margin:0;width:120px" type="number" min="0" step="0.01" placeholder="Valor" value="${g.value || ''}"><button class="btn ghost sm rm" type="button">✕</button></div>`; }
    const bind = () => gl.querySelectorAll('.rm').forEach((b) => b.onclick = () => b.parentElement.remove());
    bind();
    document.getElementById('addg').onclick = () => { gl.insertAdjacentHTML('beforeend', giftRow({ name: '', value: '' })); bind(); };
    document.getElementById('sg').onclick = async () => {
      const gifts = [...gl.querySelectorAll('.g')].map((r) => ({ name: r.querySelector('.gn').value, value: Number(r.querySelector('.gv').value) || 0 })).filter((g) => g.name.trim());
      const r = await api('update', { id }, { contributions: { enabled: document.getElementById('cen').checked, pixKey: document.getElementById('cpix').value, receiver: document.getElementById('crec').value, currency: document.getElementById('ccur').value, requireProof: document.getElementById('creq').checked, gifts } }, token);
      ev = r.event; toast('Salvo'); render();
    };
  }
  function tCfg() {
    const tb = document.getElementById('tabbody');
    const defP = (ev.type && typeOf(ev.type)) ? `/img/tipos/${ev.type}.webp` : '/img/icone-app.png';
    tb.innerHTML = `<div class="card"><h3>Dados do evento</h3><form id="cf">
    <label class="f">Nome<input class="in" name="title" value="${esc(ev.title)}" required></label>
    <div class="two"><label class="f">Data<input class="in" type="date" name="date" value="${esc(ev.date)}" required></label><label class="f">Hora<input class="in" type="time" name="time" value="${esc(ev.time || '')}"></label></div>
    <label class="f">Data limite para confirmar<input class="in" type="date" name="deadline" value="${esc((ev.deadline || '').slice(0, 10))}"></label>
    <label class="f">Local<input class="in" name="location" value="${esc(ev.location || '')}"></label>
    <label class="f">Mensagem<textarea class="in" name="message" rows="3">${esc(ev.message || '')}</textarea></label>
    <label class="sw">Deixar levar acompanhantes<input type="checkbox" name="allowCompanions" ${ev.allowCompanions ? 'checked' : ''}></label>
    <label class="f">Limite de acompanhantes<input class="in" type="number" min="1" max="10" name="maxCompanions" value="${ev.maxCompanions || 3}"></label>
    <button class="btn">Salvar alterações</button></form>
    <hr style="margin:22px 0;border:0;border-top:1px solid var(--line)"><button class="btn danger sm" id="delev">Excluir evento</button></div>
    <div class="card" style="margin-top:14px"><h3>Imagens do convite</h3>
    <p class="ghost-sub">Troque o banner e a foto de perfil do convite por imagens suas. Grátis, e dá para voltar ao padrão quando quiser.</p>
    <div class="imged"><img class="imged-banner" src="${ev.bannerImg || '/img/hero.webp'}" alt="Banner do convite">
    <div class="row" style="margin-top:8px"><b style="flex:1">Banner do convite</b><button class="btn sm" id="upb" type="button">Enviar imagem</button>${ev.bannerImg ? '<button class="btn sm ghost" id="rsb" type="button">Voltar ao padrão</button>' : ''}<input type="file" id="flb" accept="image/*" hidden></div></div>
    <div class="imged" style="margin-top:18px"><img class="imged-prof" src="${ev.profileImg || defP}" alt="Foto de perfil do convite">
    <div class="row" style="margin-top:8px"><b style="flex:1">Foto de perfil</b><button class="btn sm" id="upp" type="button">Enviar imagem</button>${ev.profileImg ? '<button class="btn sm ghost" id="rsp" type="button">Voltar ao padrão</button>' : ''}<input type="file" id="flp" accept="image/*" hidden></div></div>
    <p class="ghost-sub" style="margin-top:12px">As imagens aparecem na hora para todos que abrirem o link do convite.</p></div>`;
    document.getElementById('cf').onsubmit = async (e) => { e.preventDefault(); const f = e.target; const r = await api('update', { id }, { title: f.title.value, date: f.date.value, time: f.time.value, deadline: f.deadline.value, location: f.location.value, message: f.message.value, allowCompanions: f.allowCompanions.checked, maxCompanions: Number(f.maxCompanions.value) }, token); ev = r.event; toast('Salvo'); render(); };
    const pickImg = (flId, key, m, q, okMsg) => {
      const fl = document.getElementById(flId);
      fl.onchange = async () => {
        const file = fl.files && fl.files[0]; fl.value = '';
        if (!file) return;
        const d = await shrink(file, m, q);
        if (!d) return toast('Não consegui ler essa imagem. Tente outra.');
        try { const r = await api('update', { id }, { [key]: d }, token); ev = r.event; toast(okMsg); render(); }
        catch (e) { toast(e.message || 'Erro ao salvar imagem'); }
      };
    };
    document.getElementById('upb').onclick = () => document.getElementById('flb').click();
    document.getElementById('upp').onclick = () => document.getElementById('flp').click();
    pickImg('flb', 'bannerImg', 1600, 0.8, 'Banner atualizado');
    pickImg('flp', 'profileImg', 640, 0.85, 'Foto de perfil atualizada');
    const rsb = document.getElementById('rsb'); if (rsb) rsb.onclick = async () => { const r = await api('update', { id }, { bannerImg: null }, token); ev = r.event; toast('Banner padrão restaurado'); render(); };
    const rsp = document.getElementById('rsp'); if (rsp) rsp.onclick = async () => { const r = await api('update', { id }, { profileImg: null }, token); ev = r.event; toast('Foto de perfil padrão restaurada'); render(); };
    document.getElementById('delev').onclick = () => askDanger({ flow: 'event', title: 'Excluir este evento?', body: 'Todas as confirmações serão apagadas junto. Isso não pode ser desfeito.', onOk: async (b) => { await api('delete', { id }, b, token); localStorage.setItem(MY, JSON.stringify(myEvents().filter((x) => x.id !== id))); history.pushState(null, '', '/meus-eventos'); route(); } });
  }
  render();
}

function confetti() {
  const colors = ['#7C3AED', '#EC4899', '#F59E0B', '#0E9F6E', '#38BDF8'];
  for (let i = 0; i < 70; i++) {
    const d = document.createElement('div'); d.className = 'confetti';
    d.style.left = Math.random() * 100 + 'vw';
    d.style.background = colors[i % colors.length];
    d.style.animationDuration = (1.6 + Math.random() * 1.6) + 's';
    d.style.animationDelay = (Math.random() * 0.4) + 's';
    d.style.transform = 'rotate(' + Math.random() * 360 + 'deg)';
    document.body.appendChild(d); setTimeout(() => d.remove(), 3800);
  }
}
/* ---------- Login / conta ---------- */
function loginPage() {
  document.title = 'Entrar | Vem pra Festa';
  if (session()) { history.replaceState(null, '', '/meus-eventos'); route(); return; }
  let mode = 'login';
  const renderAuth = () => {
    $app.innerHTML = layout(`<div class="wrap" style="max-width:480px"><div class="formcard" style="margin-top:34px">
    <div class="tabs" style="margin-bottom:16px"><button class="tab ${mode === 'login' ? 'on' : ''}" data-m="login">Entrar</button><button class="tab ${mode === 'signup' ? 'on' : ''}" data-m="signup">Criar conta</button></div>
    <h2 style="margin-top:0">${mode === 'login' ? 'Entrar na sua conta' : 'Criar sua conta'}</h2>
    <p class="ghost-sub">${mode === 'login' ? 'Acesse seus eventos de qualquer aparelho.' : 'Grátis. Guarde seus convites e acesse o painel de qualquer aparelho.'}</p>
    <form id="af">
      ${mode === 'signup' ? '<label class="f">Seu nome<input class="in" name="name" required maxlength="80" placeholder="Ex.: Maria Silva" autocomplete="name"></label>' : ''}
      <label class="f">E-mail<input class="in" type="email" name="email" required maxlength="120" placeholder="voce@email.com" autocomplete="email"></label>
      <label class="f">Senha<input class="in" type="password" name="password" required minlength="6" placeholder="Mínimo 6 caracteres" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}"></label>
      <div id="err"></div>
      <button class="btn block" id="go">${mode === 'login' ? 'Entrar' : 'Criar conta grátis'}</button>
    </form>
    <p class="ghost-sub" style="text-align:center;margin-top:12px">Não é obrigatório: dá para criar convites sem conta.</p></div></div>`);
    document.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { mode = b.dataset.m; renderAuth(); });
    document.getElementById('af').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target; const btn = document.getElementById('go'); btn.disabled = true;
      try {
        const r = await api(mode, {}, { name: mode === 'signup' ? f.name.value : undefined, email: f.email.value, password: f.password.value });
        setSession({ token: r.token, name: r.user.name, email: r.user.email });
        toast(mode === 'signup' ? 'Conta criada!' : `Bem-vindo(a) de volta, ${r.user.name.split(' ')[0]}!`);
        history.pushState(null, '', '/meus-eventos'); route();
      } catch (e2) { document.getElementById('err').innerHTML = `<div class="msg err">${esc(e2.message)}</div>`; btn.disabled = false; }
    };
  };
  renderAuth();
}

/* ---------- Meus eventos ---------- */
async function myPage() {
  document.title = 'Meus eventos | Vem pra Festa';
  const s = session();
  const evCard = (e, href) => `<div class="card" style="margin-bottom:10px;display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><div><b>${esc(e.title)}</b><div class="ghost-sub">${esc(fmtDate(e.date, e.time))}${e.location ? ' · ' + esc(e.location) : ''}</div></div><span class="row" style="gap:6px"><a class="btn ghost sm" href="/e/${e.id}" data-link>Ver convite</a><a class="btn sm" href="${href}" data-link>Abrir painel</a></span></div>`;
  if (!s) {
    const l = myEvents();
    $app.innerHTML = layout(`<div class="wrap"><section><h1>Meus eventos</h1><p class="ghost-sub">Eventos criados neste aparelho. Para abrir em outro lugar, use o link de administração que você guardou, ou <a href="/entrar" data-link>entre na sua conta</a>.</p>
    ${l.length ? l.map((e) => evCard(e, `/g/${e.id}/${e.token}`)).join('') : `<div class="card empty">${im('vazio-eventos', 'st-img')}<p>Nenhum evento ainda.</p><a class="btn" href="/novo" data-link>Criar convite</a></div>`}
    <div class="card" style="margin-top:16px;text-align:center"><h3 style="margin-top:0">Tenha seus eventos em qualquer aparelho</h3><p class="ghost-sub">Com uma conta grátis, seus convites ficam salvos e você abre o painel de onde estiver, sem depender do link guardado.</p><a class="btn" href="/entrar" data-link>Entrar ou criar conta</a></div></section></div>`);
    return;
  }
  $app.innerHTML = layout('<div class="hero"><p>Carregando seus eventos...</p></div>', { nofooter: true });
  let acc = [], accErr = '';
  try { acc = (await api('myevents', {}, undefined, 'conta')).events || []; }
  catch (e) { if (e.status === 401) { setSession(null); myPage(); return; } accErr = e.message; }
  const l = myEvents().filter((x) => !acc.some((e) => e.id === x.id));
  $app.innerHTML = layout(`<div class="wrap"><section><h1>Meus eventos</h1><p class="ghost-sub">Conectado como <b>${esc(s.email)}</b>. Seus eventos ficam salvos na conta, em qualquer aparelho.</p>
  ${accErr ? `<div class="msg err">${esc(accErr)}</div>` : ''}
  ${acc.length ? acc.map((e) => evCard(e, `/g/${e.id}/conta`)).join('') : `<div class="card empty">${im('vazio-eventos', 'st-img')}<p>Nenhum evento na sua conta ainda.</p><a class="btn" href="/novo" data-link>Criar convite</a></div>`}
  ${l.length ? `<h3 style="margin-top:20px">Criados neste aparelho (sem conta)</h3>` + l.map((e) => evCard(e, `/g/${e.id}/${e.token}`)).join('') : ''}</section></div>`);
}
function textPage(title, html) { document.title = title + ' | Vem pra Festa'; $app.innerHTML = layout(`<div class="wrap"><section><h1>${title}</h1>${html}</section></div>`); }

const SITE = 'https://vemprafesta.vercel.app';
const DEFAULT_DESC = 'Crie seu convite online em 1 minuto, compartilhe o link no WhatsApp e acompanhe a lista de presença em tempo real. 100% grátis, sem cadastro.';
function applyMeta(p) {
  const md = document.querySelector('meta[name="description"]');
  const rb = document.querySelector('meta[name="robots"]');
  const cn = document.querySelector('link[rel="canonical"]');
  const og = document.querySelector('meta[property="og:url"]');
  let desc = DEFAULT_DESC, robots = 'index,follow';
  const tm = p.match(/^\/convite\/([\w-]+)$/);
  if (tm && typeOf(tm[1])) desc = `Crie seu convite online de ${typeOf(tm[1])[2]} com confirmação de presença: mande o link no WhatsApp e acompanhe quem confirmou em tempo real. Grátis, sem cadastro.`;
  else if (p === '/novo' || p === '/new') desc = 'Crie seu convite online grátis com confirmação de presença: nome, data, local e link para mandar no WhatsApp em 1 minuto.';
  else if (p === '/demo') desc = 'Veja um exemplo de convite online do Vem pra Festa, com confirmação de presença, lista de convidados e botão de mapa.';
  else if (p === '/entrar' || p === '/login' || p === '/cadastro') desc = 'Entre ou crie sua conta grátis no Vem pra Festa para gerenciar seus convites de qualquer aparelho.';
  else if (p === '/meus-eventos') desc = 'Seus eventos e convites do Vem pra Festa em um só lugar.';
  if (/^\/[eg]\//.test(p)) robots = 'noindex,nofollow';
  if (md) md.setAttribute('content', desc);
  if (rb) rb.setAttribute('content', robots);
  if (cn) cn.setAttribute('href', SITE + p);
  if (og) og.setAttribute('content', SITE + p);
}
function route() {
  const p = location.pathname.replace(/\/+$/, '') || '/';
  window.scrollTo(0, 0);
  let m;
  if (p === '/') landing();
  else if (p === '/novo' || p === '/new') createPage();
  else if (p === '/demo') guestPage(null, true);
  else if (p === '/meus-eventos') myPage();
  else if (p === '/entrar' || p === '/login' || p === '/cadastro') loginPage();
  else if ((m = p.match(/^\/(convite|guia)\/([\w-]+)$/))) {
    const slug = m[2], known = m[1] === 'convite' ? !!typeOf(slug) : ['confirmacao-de-presenca-pelo-whatsapp', 'lista-de-presenca-online', 'convite-online-gratis'].includes(slug);
    const k = 'rl:' + p;
    if (known && !sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); location.reload(); return; }
    if (m[1] === 'convite') landing(typeOf(slug) ? slug : undefined); else landing();
  }
  else if ((m = p.match(/^\/e\/(\w+)$/))) guestPage(m[1]);
  else if ((m = p.match(/^\/g\/(\w+)\/(\w+)$/))) adminPage(m[1], m[2]);
  else if (p === '/privacidade') textPage('Política de privacidade', '<p>Guardamos apenas os dados que você e seus convidados informam no evento: nomes, respostas e, se você ativar, comprovantes. Esses dados ficam acessíveis somente por quem tem o link do painel. Você pode excluir o evento a qualquer momento nas configurações.</p>');
  else if (p === '/termos') textPage('Termos de uso', '<p>O Vem pra Festa é um serviço gratuito para criar convites e acompanhar confirmações de presença. Você é responsável pelo conteúdo do seu evento e pelo uso dos dados dos convidados. O serviço é oferecido como está, sem garantia de disponibilidade.</p>');
  else landing();
  applyMeta(p);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#sair')) { logout(); return; }
  const a = e.target.closest('a[data-link]');
  if (a && a.origin === location.origin && !e.metaKey && !e.ctrlKey) { e.preventDefault(); history.pushState(null, '', a.pathname + a.search + a.hash); route(); }
  const h = e.target.closest('a[href^="/#"]');
  if (h) { e.preventDefault(); if (location.pathname !== '/') { history.pushState(null, '', '/'); route(); } setTimeout(() => document.querySelector(h.getAttribute('href').slice(1))?.scrollIntoView({ behavior: 'smooth' }), 50); }
});
window.addEventListener('popstate', route);
route();
})();
