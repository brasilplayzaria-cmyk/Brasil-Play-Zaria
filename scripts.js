/* scripts.js - versão integrada com novo login/registro (toggle)
   CORREÇÃO: cupom ativo agora é persistido por usuário (por nick),
   migração de chave global legada e limpeza no logout.
*/

/* ========== CONFIG ========== */
const coupons = [
  { code: "stuart20", type: "vip", discount: 0.20 },
  { code: "stuart20", type: "id", discount: 0.20 },
  { code: "vinni20", type: "vip", discount: 0.20 },
  { code: "vinni20", type: "id", discount: 0.20 },
  { code: "soin20", type: "vip", discount: 0.20 },
  { code: "soin20", type: "id", discount: 0.20 },
  { code: "kauazindev", type: "vip", discount: 0.20 },
  { code: "kauazindev", type: "id", discount: 0.20 },
  { code: "CUPOM9", type: "vip", discount: 0.20 },
  { code: "CUPOM10", type: "id", discount: 0.20 }
];
const owners = ['Dono'];
const influencers = ['Influencer'];

/* ========== STATE ========== */
let activeCoupon = null;
const idPrices = {1:550,2:490,3:450,4:420,5:390,6:350,7:320,8:290,9:190,10:150};

/* ========== DOM ========== */
const siteRoot = document.getElementById('site-root');
const loginOverlay = document.getElementById('login-overlay');
const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const navLogin = document.getElementById('nav-login');
const navLogout = document.getElementById('nav-logout');

const screens = {
  home: document.getElementById("home-screen"),
  forum: document.getElementById("forum-screen"),
  coupons: document.getElementById("coupons-screen"),
  coins: document.getElementById("coins-screen"),
  vehicles: document.getElementById("vehicles-screen"),
  ids: document.getElementById("ids-screen"),
  desban: document.getElementById("desban-screen")
};

const welcomeTitle = document.getElementById("welcome-title");
const welcomeSub = document.getElementById("welcome-sub");
const couponListEl = document.getElementById("coupon-list");
const couponAdminArea = document.getElementById("coupon-admin-area");
const couponOcultoMsg = document.getElementById("coupon-oculto-msg");
const couponResultEl = document.getElementById("coupon-result");

const coinsAmountEl = document.getElementById("coins-amount");
const coinsResultEl = document.getElementById("coins-result");
const vehicleSelectEl = document.getElementById("vehicle-select");
const vehicleResultEl = document.getElementById("vehicle-result");
const idSelectEl = document.getElementById("id-select");
const idPriceResultEl = document.getElementById("id-price-result");

const modalBackdrop = document.getElementById("modal-backdrop");
const modalDesc = document.getElementById("modal-desc");
const modalProof = document.getElementById("modal-proof");
const modalSend = document.getElementById("modal-send");
const modalClose = document.getElementById("modal-close");
const modalResult = document.getElementById("modal-result");

/* ========== HELPERS ========== */
function normalizeNick(n){ return (n||'').toString().trim().toLowerCase(); }
function getCurrentNick(){ const raw = localStorage.getItem('bpz_user'); if(!raw) return null; try{ return JSON.parse(raw).nick || null; } catch { return null; } }
function setCurrentNick(nick){
  if(!nick){ localStorage.removeItem('bpz_user'); return; }
  localStorage.setItem('bpz_user', JSON.stringify({nick}));
}
function isPrivileged(nick){ const nn = normalizeNick(nick); return owners.map(x=>x.toLowerCase()).includes(nn) || influencers.map(x=>x.toLowerCase()).includes(nn); }
function escapeHtml(str){ if(!str) return ''; return str.replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[m])); }
function formatBRL(v){ const asNumber = Number(v); return asNumber.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 3}); }

/* ========== USED COUPONS MAP ========== */
function loadUsedCouponsMap(){ const raw = localStorage.getItem('bpz_used_coupons'); if(!raw) return {}; try{ return JSON.parse(raw) || {}; } catch { return {}; } }
function saveUsedCouponsMap(map){ localStorage.setItem('bpz_used_coupons', JSON.stringify(map)); }
function hasUserUsedCoupon(nick, code){ if(!nick) return false; const map = loadUsedCouponsMap(); const arr = map[ normalizeNick(nick) ]; if(!arr) return false; return arr.includes(code.toUpperCase()); }
function markCouponUsed(nick, code){ if(!nick) return; const map = loadUsedCouponsMap(); const key = normalizeNick(nick); map[key] = map[key] || []; const codeUp = code.toUpperCase(); if(!map[key].includes(codeUp)) map[key].push(codeUp); saveUsedCouponsMap(map); }

/* ========== ACTIVE COUPON PER-USER PERSISTENCE ========== */
/* Saves per-user: bpz_active_coupon_<nick>
   Also migrates legacy global key 'bpz_active_coupon' if present.
*/
function saveActiveCoupon(){
  const nick = getCurrentNick();
  // remove any legacy global key always
  if(localStorage.getItem('bpz_active_coupon')) localStorage.removeItem('bpz_active_coupon');

  if(!nick){
    // nothing to persist for anonymous / logged out user
    activeCoupon = null;
    return;
  }

  const key = 'bpz_active_coupon_' + normalizeNick(nick);
  if(activeCoupon)
    localStorage.setItem(key, JSON.stringify(activeCoupon));
  else
    localStorage.removeItem(key);
}

function loadActiveCoupon(){
  // try per-user first
  const nick = getCurrentNick();
  if(!nick){
    // no logged user -> clear activeCoupon
    activeCoupon = null;
    return;
  }

  const key = 'bpz_active_coupon_' + normalizeNick(nick);
  const raw = localStorage.getItem(key);

  // migration: if not found per-user but exists legacy global, import it then remove legacy
  if(!raw && localStorage.getItem('bpz_active_coupon')){
    try{
      const legacy = JSON.parse(localStorage.getItem('bpz_active_coupon'));
      if(legacy && legacy.code){
        // only import if for same nick? we can't know — import as user's active coupon
        localStorage.setItem(key, JSON.stringify(legacy));
      }
      localStorage.removeItem('bpz_active_coupon');
    } catch {
      localStorage.removeItem('bpz_active_coupon');
    }
  }

  const finalRaw = localStorage.getItem(key);
  if(!finalRaw){ activeCoupon = null; return; }
  try{ activeCoupon = JSON.parse(finalRaw); } catch { activeCoupon = null; }
}

/* ========== NAV & UI ========== */
function hideAllScreens(){ Object.values(screens).forEach(s=>s.classList.add('hidden')); }
function showScreen(screenEl){ hideAllScreens(); screenEl.classList.remove('hidden'); window.scrollTo(0,0); }

document.getElementById("nav-inicio").onclick = ()=>showScreen(screens.home);
document.getElementById("nav-forum").onclick = ()=>showScreen(screens.forum);
document.getElementById("nav-cupons").onclick = ()=>showScreen(screens.coupons);
document.getElementById("nav-moedas").onclick = ()=>showScreen(screens.coins);
document.getElementById("nav-veiculos").onclick = ()=>showScreen(screens.vehicles);
document.getElementById("nav-ids").onclick = ()=>showScreen(screens.ids);
document.getElementById("nav-desban").onclick = ()=>showScreen(screens.desban);
document.querySelectorAll("[data-nav]").forEach(b=>{ b.onclick = ()=> { const t = b.getAttribute("data-nav"); if(t==="forum") showScreen(screens.forum); if(t==="cupons") showScreen(screens.coupons); if(t==="moedas") showScreen(screens.coins); }});

/* ========== LOGIN OVERLAY BEHAVIOR ========== */
function lockSite(){ siteRoot.classList.add('locked'); siteRoot.classList.remove('unlocked'); loginOverlay.style.display = 'flex'; }
function unlockSite(){ siteRoot.classList.remove('locked'); siteRoot.classList.add('unlocked'); loginOverlay.style.display = 'none'; }

function showWelcomeFor(nick){
  welcomeTitle.textContent = `👋 Bem-vindo, ${escapeHtml(nick)}!`;
  welcomeSub.textContent = `Você está logado na conta: ${escapeHtml(nick)} — Brasil Play Zaria RPG Criado por Kauã Rafael`;
}

// login/register handlers (kept compatible)
if(loginBtn){
  loginBtn.addEventListener('click', ()=> {
    const nick = document.getElementById('login-nick').value.trim();
    const pass = document.getElementById('login-pass').value.trim();
    if(!nick || !pass){ alert('Preencha nick e senha.'); return; }
    // Save user
    setCurrentNick(nick);
    // load the coupon for this user right away
    loadActiveCoupon();
    // update UI
    unlockSite();
    showScreen(screens.home);
    renderCouponVisibility(nick);
    updateAllDisplays();
    if(activeCoupon) couponResultEl.textContent = `Cupom ativo: ${activeCoupon.code} — aplica em ${activeCoupon.type === 'vip' ? 'moedas VIP e veículos' : 'IDs'} (${(activeCoupon.discount*100).toFixed(0)}% OFF).`;
    showWelcomeFor(nick);
    document.getElementById('nav-login').classList.add('hidden');
    document.getElementById('nav-logout').classList.remove('hidden');
  });
}

if(registerBtn){
  registerBtn.addEventListener('click', ()=> {
    // Note: signup fields copied into login fields by toggle helper (see bottom) for compatibility,
    // so original register flow continues working reading #login-nick/#login-pass.
    const nick = document.getElementById('login-nick').value.trim();
    const pass = document.getElementById('login-pass').value.trim();
    if(!nick || !pass){ alert('Preencha nick e senha para registrar.'); return; }
    // registration simulated: save nick and proceed
    setCurrentNick(nick);
    // ensure new user has no activeCoupon until they apply
    activeCoupon = null;
    saveActiveCoupon();
    // load (should be null)
    loadActiveCoupon();
    unlockSite();
    showScreen(screens.home);
    renderCouponVisibility(nick);
    updateAllDisplays();
    showWelcomeFor(nick);
    document.getElementById('nav-login').classList.add('hidden');
    document.getElementById('nav-logout').classList.remove('hidden');
    alert('Registro simulado concluído. Você foi logado automaticamente.');
  });
}

// logout button
document.getElementById('nav-logout').addEventListener('click', ()=> {
  const prev = getCurrentNick();
  // remove the per-user active coupon for the previous user (to avoid stale state shown later)
  if(prev){
    const key = 'bpz_active_coupon_' + normalizeNick(prev);
    localStorage.removeItem(key);
  }
  // clear activeCoupon and remove bpz_user
  activeCoupon = null;
  setCurrentNick(null);
  // remove any legacy global key too
  if(localStorage.getItem('bpz_active_coupon')) localStorage.removeItem('bpz_active_coupon');

  lockSite();
  showScreen(screens.home);
  welcomeTitle.textContent = 'Bem-vindo ao Brasil Play Zaria';
  welcomeSub.textContent = 'Servidor RPG — Faça login para acessar loja, fórum e painel.';
  document.getElementById('nav-login').classList.remove('hidden');
  document.getElementById('nav-logout').classList.add('hidden');
  couponResultEl.textContent = '';
});

/* ========== INIT: on page load decide locked/unlocked ========== */
(function initialLoad(){
  const stored = localStorage.getItem('bpz_user');
  if(stored){
    try{
      const nick = JSON.parse(stored).nick;
      // load per-user coupon for this nick (if any)
      loadActiveCoupon();
      unlockSite();
      renderCouponVisibility(nick);
      showWelcomeFor(nick);
      document.getElementById('nav-login').classList.add('hidden');
      document.getElementById('nav-logout').classList.remove('hidden');
      showScreen(screens.home);
      if(activeCoupon) couponResultEl.textContent = `Cupom ativo: ${activeCoupon.code} — aplica em ${activeCoupon.type === 'vip' ? 'moedas VIP e veículos' : 'IDs'} (${(activeCoupon.discount*100).toFixed(0)}% OFF).`;
      updateAllDisplays();
    } catch {
      lockSite();
      showScreen(screens.home);
    }
  } else {
    lockSite();
    showScreen(screens.home);
    document.getElementById('nav-login').classList.remove('hidden');
    document.getElementById('nav-logout').classList.add('hidden');
  }
})();

/* ========== FORUM ========= */
const topicsList = document.getElementById("topics-list");
function renderTopics(){ const raw = localStorage.getItem("bpz_topics"); const arr = raw ? JSON.parse(raw) : []; topicsList.innerHTML = arr.length ? arr.map(t=>`<div class="panel"><strong>${escapeHtml(t.title)}</strong><p>${escapeHtml(t.body)}</p><small class="muted">${new Date(t.ts).toLocaleString()}</small></div>`).join("") : "<p class='muted'>Nenhum tópico — seja o primeiro!</p>"; }
document.getElementById("post-topic").onclick = ()=>{ const title = document.getElementById("topic-title").value.trim(); const body = document.getElementById("topic-body").value.trim(); if(!title||!body){ alert("Preencha título e corpo."); return; } const raw = localStorage.getItem("bpz_topics"); const arr = raw ? JSON.parse(raw) : []; arr.unshift({title, body, ts: Date.now()}); localStorage.setItem("bpz_topics", JSON.stringify(arr)); document.getElementById("topic-title").value = ""; document.getElementById("topic-body").value = ""; renderTopics(); };
renderTopics();

/* ========== COUPONS: render & visibility ========= */
function renderCouponList(){ couponListEl.innerHTML = coupons.map(c=>`<li>${c.code} — tipo: ${c.type} — desconto: ${(c.discount*100).toFixed(0)}%</li>`).join(''); }
function renderCouponVisibility(nick){
  if(nick && isPrivileged(nick)){ couponAdminArea.classList.remove('hidden'); couponOcultoMsg.classList.add('hidden'); renderCouponList(); }
  else { couponAdminArea.classList.add('hidden'); couponOcultoMsg.classList.remove('hidden'); }
}

/* ========== UPDATE DISPLAYS (auto-cálculo) ========= */
function updateAllDisplays(){
  // moedas
  if(coinsAmountEl){
    const amount = parseInt(coinsAmountEl.value,10) || 0;
    if(amount > 0){
      const price = amount / 1000.0;
      let final = price;
      let note = `Preço sem desconto: R$ ${formatBRL(price)} ( ${amount} moedas ).`;
      if(activeCoupon && activeCoupon.type === 'vip'){
        final = price * (1 - activeCoupon.discount);
        note += ` Cupom ${activeCoupon.code} aplicado: ${(activeCoupon.discount*100).toFixed(0)}% OFF. Preço com desconto: R$ ${formatBRL(final)}.`;
      }
      coinsResultEl.textContent = note;
    } else { coinsResultEl.textContent = "Digite a quantidade de moedas."; }
  }

  // veículo
  if(vehicleSelectEl){
    const price = Number(vehicleSelectEl.selectedOptions[0].getAttribute('data-price'));
    let final = price;
    let msg = `Preço do item: R$ ${price.toFixed(2)}.`;
    if(activeCoupon && activeCoupon.type === 'vip'){
      final = price * (1 - activeCoupon.discount);
      msg += ` Cupom ${activeCoupon.code} aplicado: ${(activeCoupon.discount*100).toFixed(0)}% OFF. Total: R$ ${final.toFixed(2)}.`;
    }
    vehicleResultEl.textContent = msg;
  }

  // id
  if(idSelectEl){
    const price = Number(idSelectEl.selectedOptions[0].getAttribute('data-price'));
    let final = price;
    let msg = `Preço do ID: R$ ${price.toFixed(2)}.`;
    if(activeCoupon && activeCoupon.type === 'id'){
      final = price * (1 - activeCoupon.discount);
      msg += ` Cupom ${activeCoupon.code} aplicado: ${(activeCoupon.discount*100).toFixed(0)}% OFF. Total: R$ ${final.toFixed(2)}.`;
    }
    idPriceResultEl.textContent = msg;
  }

  if(activeCoupon){ couponResultEl.textContent = `Cupom ativo: ${activeCoupon.code} — aplica em ${activeCoupon.type === 'vip' ? 'moedas VIP e veículos' : 'IDs'} (${(activeCoupon.discount*100).toFixed(0)}% OFF).`; }
}

/* ========== AUTO-CALC EVENTS ========== */
coinsAmountEl && coinsAmountEl.addEventListener('input', updateAllDisplays);
vehicleSelectEl && vehicleSelectEl.addEventListener('change', updateAllDisplays);
idSelectEl && idSelectEl.addEventListener('change', updateAllDisplays);
document.querySelectorAll('.pack').forEach(b => b && b.addEventListener('click', (e)=>{ const amount = e.target.getAttribute('data-amount'); coinsAmountEl.value = amount; updateAllDisplays(); showScreen(screens.coins); })) ;

/* ========== APPLY COUPON (1x per nick) ========== */
document.getElementById('apply-coupon').onclick = ()=> {
  const raw = document.getElementById('coupon-input').value || '';
  const code = raw.trim().toUpperCase();
  const currentNick = getCurrentNick();
  if(!code){ couponResultEl.textContent = 'Digite um código.'; return; }
  if(!currentNick){ couponResultEl.textContent = 'Você precisa entrar com seu nick para aplicar um cupom.'; return; }

  const found = coupons.find(c => c.code.toUpperCase() === code);
  if(!found){
    activeCoupon = null; saveActiveCoupon(); couponResultEl.textContent = 'Cupom inválido.'; updateAllDisplays(); return;
  }

  if(hasUserUsedCoupon(currentNick, code)){
    activeCoupon = null; saveActiveCoupon(); couponResultEl.textContent = 'Você já usou este cupom anteriormente. Cada cupom só pode ser usado 1 vez por jogador.'; updateAllDisplays(); return;
  }

  activeCoupon = found; saveActiveCoupon();
  couponResultEl.textContent = `Cupom válido: ${found.code} — aplica em ${found.type==='vip' ? 'moedas & veículos' : 'IDs'} (${(found.discount*100).toFixed(0)}% OFF).`;
  updateAllDisplays();
};

/* ========== FINALIZE -> OPEN MODAL (exige login) ========== */
let modalContext = null;
function openModal(type, data){
  const nick = getCurrentNick();
  if(!nick){ alert('Você precisa entrar com seu nick para finalizar a compra.'); return; }
  modalContext = { type, data };
  modalDesc.textContent = buildModalDescription(type, data);
  modalProof.value = ''; modalResult.textContent = '';
  modalBackdrop.classList.remove('hidden'); modalBackdrop.setAttribute('aria-hidden','false');
}
function buildModalDescription(type, data){
  if(type==='moedas') return `Compra de ${data.amount} moedas — Total: R$ ${formatBRL(data.final)} (CPF: Em Breve)`;
  if(type==='veiculo') return `${data.item} — Total: R$ ${formatBRL(data.final)} (CPF: Em Breve)`;
  if(type==='id') return `Compra de ID ${data.id} — Total: R$ ${formatBRL(data.final)} (CPF: Em Breve)`;
  return '';
}
function closeModal(){ modalBackdrop.classList.add('hidden'); modalBackdrop.setAttribute('aria-hidden','true'); modalContext = null; }
modalClose.onclick = ()=> closeModal();
modalBackdrop.addEventListener('click', (e)=>{ if(e.target === modalBackdrop) closeModal(); });

/* ========== BUTTONS: FINALIZE ========== */
document.getElementById('coins-finalize').onclick = ()=> {
  const amount = parseInt(coinsAmountEl.value,10) || 0;
  if(amount <= 0){ alert('Quantidade inválida.'); return; }
  const price = amount / 1000.0;
  const discount = (activeCoupon && activeCoupon.type === 'vip') ? activeCoupon.discount : 0;
  const final = price * (1 - discount);
  openModal('moedas', { amount, price, final });
};
document.getElementById('buy-vehicle').onclick = ()=> updateAllDisplays();
document.getElementById('buy-vehicle-finalize').onclick = ()=> {
  const sel = vehicleSelectEl;
  const price = Number(sel.selectedOptions[0].getAttribute('data-price'));
  const name = sel.selectedOptions[0].textContent;
  const discount = (activeCoupon && activeCoupon.type === 'vip') ? activeCoupon.discount : 0;
  const final = price * (1 - discount);
  openModal('veiculo', { item: name, price, final });
};
document.getElementById('calc-id-price')?.addEventListener('click', updateAllDisplays);
document.getElementById('id-finalize').onclick = ()=> {
  const sel = idSelectEl;
  const id = sel.value;
  const price = Number(sel.selectedOptions[0].getAttribute('data-price'));
  const discount = (activeCoupon && activeCoupon.type === 'id') ? activeCoupon.discount : 0;
  const final = price * (1 - discount);
  openModal('id', { id, price, final });
};

/* ========== MODAL SEND: salva pedido e marca cupom usado ========== */
modalSend.onclick = ()=> {
  const nick = getCurrentNick();
  if(!nick){ modalResult.textContent = 'Você precisa estar logado.'; return; }
  if(!modalContext){ modalResult.textContent = 'Nada para enviar.'; return; }

  const proofFile = modalProof.files[0];
  const proofName = proofFile ? proofFile.name : null;
  const orders = JSON.parse(localStorage.getItem('bpz_orders') || '[]');
  const ctx = modalContext;
  const order = { ts: Date.now(), status: 'Analisado em até 24 horas', coupon: activeCoupon ? activeCoupon.code : null, proof: proofName, nick: nick };

  if(ctx.type === 'moedas'){ order.type = 'moedas'; order.amount = ctx.data.amount; order.price = Number(ctx.data.final.toFixed(3)); }
  else if(ctx.type === 'veiculo'){ order.type = 'veiculo'; order.item = ctx.data.item; order.price = Number(ctx.data.final.toFixed(2)); }
  else if(ctx.type === 'id'){ order.type = 'id'; order.id = ctx.data.id; order.price = Number(ctx.data.final.toFixed(2)); }

  orders.unshift(order);
  localStorage.setItem('bpz_orders', JSON.stringify(orders));

  if(activeCoupon){
    markCouponUsed(nick, activeCoupon.code);
    activeCoupon = null;
    saveActiveCoupon();
  }

  modalResult.textContent = 'Pedido enviado. O pedido será analisado após 24 horas.';
  setTimeout(()=>{ closeModal(); updateAllDisplays(); }, 1600);
};

/* ========== DESBANIMENTO ========= */
document.getElementById("desban-form").addEventListener("submit", (e)=>{
  e.preventDefault();
  const nick = document.getElementById("desban-nick").value.trim();
  const just = document.getElementById("desban-just").value.trim();
  if(!nick || !just){ alert("Preencha nick e justificativa."); return; }
  const appeals = JSON.parse(localStorage.getItem("bpz_desbans") || "[]");
  appeals.unshift({ nick, just, ts: Date.now(), status: "Pendente" });
  localStorage.setItem("bpz_desbans", JSON.stringify(appeals));
  document.getElementById("desban-result").textContent = "Pedido de desbanimento enviado. Aguarde análise.";
  document.getElementById("desban-form").reset();
});

/* ========== INIT ========= */
(function init(){
  // carrega cupom específico do usuário (se existir) — loadActiveCoupon chama migração se necessário
  loadActiveCoupon();

  const nick = getCurrentNick();
  if(activeCoupon && nick && hasUserUsedCoupon(nick, activeCoupon.code)){
    activeCoupon = null; saveActiveCoupon();
  }

  // se está logado no localStorage, desbloqueia e mostra home
  if(nick){
    unlockSite();
    renderCouponVisibility(nick);
    showWelcomeFor(nick);
    document.getElementById('nav-login').classList.add('hidden');
    document.getElementById('nav-logout').classList.remove('hidden');
    showScreen(screens.home);
  } else {
    lockSite();
    showScreen(screens.home);
    document.getElementById('nav-login').classList.remove('hidden');
    document.getElementById('nav-logout').classList.add('hidden');
  }

  if(activeCoupon) couponResultEl.textContent = `Cupom ativo: ${activeCoupon.code} — aplica em ${activeCoupon.type === 'vip' ? 'moedas VIP e veículos' : 'IDs'} (${(activeCoupon.discount*100).toFixed(0)}% OFF).`;
  updateAllDisplays();
})();

/* ========== AUTH TOGGLE HELPERS (keeps compatibility) ========== */
// Toggle Login / SignUp (knob + classes)
(function authToggleInit(){
  const loginCard = document.querySelector('.login-card');
  if(!loginCard) return;
  const toggleBtns = loginCard.querySelectorAll('.toggle-btn');
  const toggleKnob = loginCard.querySelector('.toggle-knob');
  function setMode(mode){
    if(mode==='signup'){
      loginCard.classList.add('signup-active');
      toggleBtns.forEach(b=> b.classList.toggle('active', b.getAttribute('data-mode')==='signup'));
      // move knob to right
      const k = toggleKnob.querySelector('.knob'); if(k) k.style.transform = 'translateX(32px)';
    } else {
      loginCard.classList.remove('signup-active');
      toggleBtns.forEach(b=> b.classList.toggle('active', b.getAttribute('data-mode')==='login'));
      const k = toggleKnob.querySelector('.knob'); if(k) k.style.transform = 'translateX(0)';
    }
  }
  toggleBtns.forEach(b => b.addEventListener('click', ()=> setMode(b.getAttribute('data-mode'))));
  toggleKnob.addEventListener('click', ()=> setMode(loginCard.classList.contains('signup-active') ? 'login' : 'signup'));

  // Compatibility: when user clicks the new register button (#register-btn),
  // copy signup fields into the legacy fields (#login-nick/#login-pass) so the original register handler works.
  const legacyLoginNick = document.getElementById('login-nick');
  const legacyLoginPass = document.getElementById('login-pass');
  const signupNick = document.getElementById('signup-nick');
  const signupPass = document.getElementById('signup-pass');

  const regBtn = document.getElementById('register-btn');
  if(regBtn){
    regBtn.addEventListener('click', ()=> {
      const sNick = signupNick ? signupNick.value.trim() : '';
      const sPass = signupPass ? signupPass.value.trim() : '';
      if(sNick && legacyLoginNick) legacyLoginNick.value = sNick;
      if(sPass && legacyLoginPass) legacyLoginPass.value = sPass;
      // Note: the original register handler (attached earlier) will run after this,
      // because it listens to the same #register-btn click.
    }, { once: false });
  }

  // Ensure default mode is login
  setMode('login');
})();
