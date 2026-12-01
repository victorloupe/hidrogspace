/* utils.js - Hidro G - Utilitarios + Supabase
   Usa function/var no topo para criar globais acessiveis em todos os scripts. */



/* Supabase */
var SUPA_URL = 'https://opnrrrhdvoapxnythdqn.supabase.co';
var SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9wbnJycmhkdm9hcHhueXRoZHFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxMjYwMjYsImV4cCI6MjA5NTcwMjAyNn0.D49L13vueHRSobL1SFrLrCTyWkk6-kzbdST9PgbtsZw';
var _supaClient = null;

function getSupa() {
  if (!_supaClient) {
    _supaClient = supabase.createClient(SUPA_URL, SUPA_KEY);
  }
  return _supaClient;
}

function budgetToRow(b) {
  var extrasObj = Object.assign({}, b.extras, { status: b.status || (b.extras && b.extras.status) || 'Aberto' });
  var valoresObj = Object.assign({}, b.valores, { parcelas: b.parcelas || (b.valores && b.valores.parcelas) || [] });

  return {
    id:           b.id,
    tipo:         b.tipo         || 'Orcamento',
    data:         b.data         || '',
    issue_iso:    b.issueISO     || '',
    due_iso:      b.dueISO       || '',
    client_name:  b.clientName   || '',
    total_number: b.totalNumber  || 0,
    client:       b.client       || {},
    valores:      valoresObj,
    extras:       extrasObj,
    items:        b.items        || []
  };
}

function rowToBudget(row) {
  if (!row) return null;
  var b = {
    id:          row.id,
    tipo:        row.tipo,
    data:        row.data,
    issueISO:    row.issue_iso,
    dueISO:      row.due_iso,
    clientName:  row.client_name,
    totalNumber: row.total_number,
    client:      row.client   || {},
    valores:     row.valores  || {},
    extras:      row.extras   || {},
    items:       row.items    || []
  };

  b.status = b.extras.status || 'Aberto';
  b.parcelas = b.valores.parcelas || [];
  return b;
}

var BudgetDB = {

  getAll: async function() {
    try {
      var res = await getSupa().from('budgets').select('*').order('created_at', {ascending:false});
      if (res.error) throw res.error;
      return (res.data || []).map(rowToBudget);
    } catch(e) { console.error('[BudgetDB] getAll:', e.message); return []; }
  },

  get: async function(id) {
    try {
      var res = await getSupa().from('budgets').select('*').eq('id', id).single();
      if (res.error) return null;
      return rowToBudget(res.data);
    } catch(e) { console.error('[BudgetDB] get:', e.message); return null; }
  },

  save: async function(b) {
    try {
      var res = await getSupa().from('budgets').upsert(budgetToRow(b), {onConflict:'id'});
      if (res.error) throw res.error;
    } catch(e) { console.error('[BudgetDB] save:', e.message); throw e; }
  },

  remove: async function(id) {
    try {
      var res = await getSupa().from('budgets').delete().eq('id', id);
      if (res.error) throw res.error;
    } catch(e) { console.error('[BudgetDB] remove:', e.message); throw e; }
  },

  migrateFromLocalStorage: async function() {
    try {
      var raw = localStorage.getItem('budgets');
      if (!raw) return;
      var items = JSON.parse(raw);
      if (!items || !items.length) return;
      var count = 0;
      for (var i = 0; i < items.length; i++) {
        var b = items[i];
        if (b && b.id && String(b.id).indexOf('SEED-') !== 0) {
          await BudgetDB.save(b); count++;
        }
      }
      localStorage.removeItem('budgets');
      if (count) console.log('[HidroG] ' + count + ' orcamento(s) migrados para Supabase.');
    } catch(e) { console.warn('[HidroG] Migracao:', e); }
  }
};

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto && typeof crypto.randomUUID === 'function') {
    try { return crypto.randomUUID(); } catch(e) {}
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

var DEFAULT_PRODUCTS_SEED = [
  { name: "Bomba Submersa 1HP HidroG", price: 1500 },
  { name: "Bomba Submersa Ebara 2CV", price: 12000 },
  { name: "Bomba Submersa Leão 1CV", price: 5200 },
  { name: "Bomba Submersa 0.5HP", price: 1500 },
  { name: "Bomba Submersa 2HP Trifásica", price: 3400 },
  { name: "Bomba Submersa 3HP Leão", price: 5900 },
  { name: "Bomba Submersa 5CV Alta Eficiência", price: 9500 },
  { name: "Bomba Submersa Industrial 10CV", price: 11000 },
  { name: "Bomba Pressurizadora Rowa", price: 2500 },
  { name: "Quadro de Comando Monofásico", price: 800 },
  { name: "Cabo Elétrico Subterrâneo PP 4mm (m)", price: 490 },
  { name: "Cabo Elétrico 3x4mm 150m", price: 4500 },
  { name: "Tubulação PVC 2pol 50m", price: 700 },
  { name: "Kit Vedação Bomba Submersa", price: 350 },
  { name: "Manutenção Preventiva de Conjunto Motobomba", price: 3100 },
  { name: "Instalação e Mão de Obra", price: 2000 }
];

var ProductDB = {

  getAll: async function() {
    var supaList = [];
    try {
      var res = await getSupa().from('products').select('*').order('name');
      if (!res.error && res.data && res.data.length > 0) {
        supaList = res.data;
        try { localStorage.setItem('cached_products', JSON.stringify(supaList)); } catch(e) {}
        return supaList;
      }
    } catch(e) { console.warn('[ProductDB] getAll Supabase:', e.message); }

    // Fallback 1: cache local de produtos salvos
    try {
      var local = localStorage.getItem('cached_products');
      if (local) {
        var parsed = JSON.parse(local);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch(e) {}

    // Fallback 2: extrai produtos já utilizados em orçamentos existentes
    try {
      var budgets = await BudgetDB.getAll();
      var extractedMap = {};
      budgets.forEach(function(b) {
        (b.items || []).forEach(function(it) {
          var desc = (it.descricao || it.description || '').trim();
          var price = parseFloat(it.unit || it.unitario) || 0;
          if (desc && !extractedMap[desc.toLowerCase()]) {
            extractedMap[desc.toLowerCase()] = {
              id: generateUUID(),
              name: desc,
              price: price
            };
          }
        });
      });
      var extracted = Object.values(extractedMap);
      if (extracted.length > 0) {
        extracted.sort(function(a, b) { return a.name.localeCompare(b.name, 'pt-BR'); });
        try { localStorage.setItem('cached_products', JSON.stringify(extracted)); } catch(e) {}
        extracted.forEach(function(p) {
          getSupa().from('products').upsert({ id: p.id, name: p.name, price: p.price }).catch(function(){});
        });
        return extracted;
      }
    } catch(e) {}

    // Fallback 3: catálogo inicial padrão
    var seeded = DEFAULT_PRODUCTS_SEED.map(function(p) {
      return { id: generateUUID(), name: p.name, price: p.price };
    });
    try { localStorage.setItem('cached_products', JSON.stringify(seeded)); } catch(e) {}
    seeded.forEach(function(p) {
      getSupa().from('products').upsert({ id: p.id, name: p.name, price: p.price }).catch(function(){});
    });
    return seeded;
  },

  save: async function(p) {
    if (!p.id) p.id = generateUUID();

    // Salva localmente imediatamente
    try {
      var local = [];
      try { local = JSON.parse(localStorage.getItem('cached_products') || '[]'); } catch(e) {}
      var idx = local.findIndex(function(x) { return x.id === p.id; });
      if (idx >= 0) local[idx] = p; else local.push(p);
      localStorage.setItem('cached_products', JSON.stringify(local));
    } catch(e) {}

    // Sincroniza com o Supabase
    try {
      var res = await getSupa().from('products').upsert(
        { id: p.id, name: p.name, price: p.price },
        { onConflict: 'id' }
      );
      if (res.error) console.warn('[ProductDB] Supabase upsert:', res.error.message);
    } catch(e) {
      console.warn('[ProductDB] save Supabase falhou, mantido em cache local:', e.message);
    }
  },

  remove: async function(id) {
    // Remove localmente imediatamente
    try {
      var local = [];
      try { local = JSON.parse(localStorage.getItem('cached_products') || '[]'); } catch(e) {}
      local = local.filter(function(x) { return x.id !== id; });
      localStorage.setItem('cached_products', JSON.stringify(local));
    } catch(e) {}

    // Remove do Supabase
    try {
      var res = await getSupa().from('products').delete().eq('id', id);
      if (res.error) console.warn('[ProductDB] Supabase delete:', res.error.message);
    } catch(e) {
      console.warn('[ProductDB] remove Supabase falhou, removido do cache local:', e.message);
    }
  }

};

/* Data */
function todayISO() {
  var n = new Date(); n.setHours(0,0,0,0);
  return new Date(n.getTime() - n.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function _isISODate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s); }
function _localDate(s) {
  if (!_isISODate(s)) return new Date(s);
  var p = s.split('-').map(Number);
  return new Date(p[0], p[1]-1, p[2]);
}
function fmtBR(d) { return d ? _localDate(d).toLocaleDateString('pt-BR') : ''; }
function diffDays(dueISO, baseISO) {
  if (!dueISO) return NaN;
  var A = _localDate(dueISO), B = _localDate(baseISO || todayISO());
  A.setHours(0,0,0,0); B.setHours(0,0,0,0);
  return Math.round((A - B) / 86400000);
}
function parseBRDateToISO(br) {
  var m = String(br||'').match(/(\d{2})[\/](\d{2})[\/](\d{4})/);
  return m ? (m[3]+'-'+m[2]+'-'+m[1]) : '';
}
function parseValidityToISO(valStr, baseDateBR) {
  var baseISO = parseBRDateToISO(baseDateBR) || todayISO();
  var m = String(valStr||'').toLowerCase().match(/(\d{1,3})\s*dia/);
  if (!m) return '';
  var base = new Date(baseISO);
  base.setDate(base.getDate() + parseInt(m[1], 10));
  return new Date(base.getTime() - base.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

/* Dinheiro */
function currencyBR(v) {
  try { return Number(v).toLocaleString('pt-BR', {style:'currency', currency:'BRL'}); }
  catch(e) { return String(v); }
}
function moneyMask(v) {
  v = String(v).replace(/[^\d]/g, '');
  if (!v) return 'R$ 0,00';
  return 'R$ ' + (parseInt(v,10)/100).toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2});
}
function moneyUnmask(v) {
  if (!v) return 0;
  return parseFloat(String(v).replace(/R\$\s*/g,'').replace(/\./g,'').replace(',','.')) || 0;
}

/* Status */
function statusInfoByDleft(dleft) {
  if (Number.isNaN(dleft))       return {label:'Sem validade',   cls:'text-secondary', key:'open'};
  if (dleft < 0)                 return {label:'Vencido',        cls:'status-expired', key:'expired'};
  if (dleft === 0)               return {label:'Vence hoje',     cls:'status-today',   key:'today'};
  if (dleft >= 1 && dleft <= 10) return {label:'Vence em breve', cls:'status-soon',    key:'soon'};
  return {label:'Aberto', cls:'status-ok', key:'open'};
}

function getInstallmentStatus(p, today) {
  today = today || todayISO();
  if (p.paid) {
    return { text: 'Pago', class: 'badge-payment-pago' };
  }
  
  if (p.status === 'Protesto') {
    return { text: 'Protesto', class: 'badge-payment-protesto' };
  }
  
  if (p.due < today) {
    return { text: 'Vencido', class: 'badge-payment-vencido' };
  }
  
  var todayYearMonth = today.substring(0, 7);
  var dueYearMonth = (p.due || '').substring(0, 7);
  if (dueYearMonth === todayYearMonth) {
    return { text: 'A vencer', class: 'badge-payment-avencer' };
  }
  
  return { text: 'Pendente', class: 'badge-payment-pendente' };
}

/* Rede */
async function fetchJSON(url, ms) {
  ms = ms || 8000;
  var ctrl = new AbortController();
  var tid = setTimeout(function() { ctrl.abort(); }, ms);
  try {
    var r = await fetch(url, {signal: ctrl.signal});
    clearTimeout(tid);
    if (r.ok) return await r.json();
  } catch(e) {}
  clearTimeout(tid);
  try {
    var r2 = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(url));
    if (r2.ok) return JSON.parse(await r2.text());
  } catch(e) {}
  return null;
}

/* Autenticação */
async function checkAuth() {
  try {
    var res = await getSupa().auth.getSession();
    var session = res.data && res.data.session;
    if (!session) {
      if (!window.location.pathname.endsWith('login.html')) {
        window.location.href = 'login.html';
      }
      return null;
    }
    return session.user;
  } catch(e) {
    console.error('[Auth] checkAuth:', e);
    return null;
  }
}

async function logout() {
  try {
    await getSupa().auth.signOut();
    window.location.href = 'login.html';
  } catch(e) {
    console.error('[Auth] logout:', e);
  }
}

/* ── Avisos e Confirmações do Sistema (Customizados) ────────────────── */
function sysAlert(message, callback) {
  var overlay = document.createElement('div');
  overlay.className = 'custom-modal';
  overlay.style.zIndex = '9999';

  var box = document.createElement('div');
  box.className = 'custom-modal-box';

  box.innerHTML = `
    <div style="width: 48px; height: 48px; background: #f0f9ff; color: #0284c7; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 1.25rem;">
      <i class="fa-solid fa-circle-info"></i>
    </div>
    <h6 style="font-weight: 700; margin-bottom: 8px; color: var(--text);">Aviso</h6>
    <p style="font-size: 0.88rem; color: var(--text-muted); margin-bottom: 20px; line-height: 1.5;">${message}</p>
    <button class="btn btn-brand w-100 py-2" id="sysAlertOkBtn" style="border-radius: 8px;">OK</button>
  `;

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  // Trigger reflow & show transition
  overlay.offsetHeight;
  overlay.classList.add('show');

  var okBtn = document.getElementById('sysAlertOkBtn');
  okBtn.focus();
  okBtn.addEventListener('click', function() {
    overlay.classList.remove('show');
    setTimeout(function() {
      overlay.remove();
      if (callback) callback();
    }, 250);
  });
}

function sysConfirm(message, onConfirm, onCancel) {
  var overlay = document.createElement('div');
  overlay.className = 'custom-modal';
  overlay.style.zIndex = '9999';

  var box = document.createElement('div');
  box.className = 'custom-modal-box';

  box.innerHTML = `
    <div style="width: 48px; height: 48px; background: #fffbeb; color: #d97706; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; font-size: 1.25rem;">
      <i class="fa-solid fa-triangle-exclamation"></i>
    </div>
    <h6 style="font-weight: 700; margin-bottom: 8px; color: var(--text);">Confirmação</h6>
    <p style="font-size: 0.88rem; color: var(--text-muted); margin-bottom: 20px; line-height: 1.5;">${message}</p>
    <div style="display: flex; gap: 12px;">
      <button class="btn btn-soft-secondary flex-fill py-2" id="sysConfirmCancelBtn" style="border-radius: 8px;">Cancelar</button>
      <button class="btn btn-brand flex-fill py-2" id="sysConfirmOkBtn" style="border-radius: 8px;">Confirmar</button>
    </div>
  `;

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  // Trigger reflow & show transition
  overlay.offsetHeight;
  overlay.classList.add('show');

  document.getElementById('sysConfirmOkBtn').addEventListener('click', function() {
    overlay.classList.remove('show');
    setTimeout(function() {
      overlay.remove();
      if (onConfirm) onConfirm();
    }, 250);
  });

  document.getElementById('sysConfirmCancelBtn').addEventListener('click', function() {
    overlay.classList.remove('show');
    setTimeout(function() {
      overlay.remove();
      if (onCancel) onCancel();
    }, 250);
  });
}

// Inserir 10 orçamentos de teste (Semear banco)
async function insertSeeds() {
  var budgets = [
    {
      id: "SEED-001",
      tipo: "Orcamento",
      data: "20/05/2026",
      issue_iso: "2026-05-20",
      due_iso: "2026-06-20",
      client_name: "João Silva",
      total_number: 1500,
      client: { name: "João Silva", cnpj: "11.222.333/0001-44", ie: "Isento", address: "Av. Brasil 100", phone1: "(17) 99999-1111" },
      valores: { subtotal: 1500, total: 1500, frete: 0, desconto: 0 },
      extras: { validade: "30 dias", prazo_entrega: "Imediato", garantia: "1 ano", condicoes_pagto: "A vista" },
      items: [{ id: 1, qtd: 1, descricao: "Bomba Submersa 1HP HidroG", unitario: 1500, total: 1500 }]
    },
    {
      id: "SEED-002",
      tipo: "Orcamento",
      data: "25/05/2026",
      issue_iso: "2026-05-25",
      due_iso: "2026-06-25",
      client_name: "Maria Santos",
      total_number: 2300,
      client: { name: "Maria Santos", cnpj: "22.333.444/0001-55", ie: "", address: "Rua das Flores 250", phone1: "(17) 98888-2222" },
      valores: { subtotal: 2300, total: 2300, frete: 0, desconto: 0 },
      extras: { validade: "30 dias", prazo_entrega: "3 dias", garantia: "1 ano", condicoes_pagto: "Boleto 30 dias" },
      items: [{ id: 1, qtd: 1, descricao: "Quadro de Comando Monofásico", unitario: 800, total: 800 }, { id: 2, qtd: 1, descricao: "Bomba Submersa 0.5HP", unitario: 1500, total: 1500 }]
    },
    {
      id: "SEED-003",
      tipo: "Orcamento",
      data: "30/05/2026",
      issue_iso: "2026-05-30",
      due_iso: "2026-05-30",
      client_name: "Pedro Oliveira (Vence Hoje)",
      total_number: 980,
      client: { name: "Pedro Oliveira", cnpj: "", ie: "", address: "Rua Principal 45", phone1: "(17) 97777-3333" },
      valores: { subtotal: 980, total: 980, frete: 0, desconto: 0 },
      extras: { validade: "0 dias", prazo_entrega: "Imediato", garantia: "90 dias", condicoes_pagto: "PIX" },
      items: [{ id: 1, qtd: 2, descricao: "Cabo Elétrico Subterrâneo PP 4mm (m)", unitario: 490, total: 980 }]
    },
    {
      id: "SEED-004",
      tipo: "Orcamento",
      data: "15/05/2026",
      issue_iso: "2026-05-15",
      due_iso: "2026-05-25",
      client_name: "Ana Souza (Vencido)",
      total_number: 3400,
      client: { name: "Ana Souza", cnpj: "33.444.555/0001-66", ie: "", address: "Av. Saudade 1200", phone1: "(17) 96666-4444" },
      valores: { subtotal: 3400, total: 3400, frete: 0, desconto: 0 },
      extras: { validade: "10 dias", prazo_entrega: "5 dias", garantia: "1 ano", condicoes_pagto: "3x Cartão" },
      items: [{ id: 1, qtd: 1, descricao: "Bomba Submersa 2HP Trifásica", unitario: 3400, total: 3400 }]
    },
    {
      id: "SEED-005",
      tipo: "Orcamento",
      data: "28/05/2026",
      issue_iso: "2026-05-28",
      due_iso: "2026-06-05",
      client_name: "Lucas Pereira (Vence em breve)",
      total_number: 4120,
      client: { name: "Lucas Pereira", cnpj: "", ie: "", address: "Sítio Primavera", phone1: "(17) 95555-5555" },
      valores: { subtotal: 4120, total: 4120, frete: 0, desconto: 0 },
      extras: { validade: "8 dias", prazo_entrega: "Imediato", garantia: "1 ano", condicoes_pagto: "A vista" },
      items: [{ id: 1, qtd: 1, descricao: "Kit Solar de Bombeamento 500W", unitario: 4120, total: 4120 }]
    },
    {
      id: "SEED-006",
      tipo: "Orcamento",
      data: "29/05/2026",
      issue_iso: "2026-05-29",
      due_iso: "2026-06-08",
      client_name: "Hidrominas Poços (Vence em breve)",
      total_number: 8500,
      client: { name: "Hidrominas Poços", cnpj: "44.555.666/0001-77", ie: "123.456.789", address: "Distrito Industrial", phone1: "(17) 3216-1234" },
      valores: { subtotal: 8500, total: 8500, frete: 0, desconto: 0 },
      extras: { validade: "10 dias", prazo_entrega: "7 dias", garantia: "2 anos", condicoes_pagto: "Faturado 30/60 dias" },
      items: [{ id: 1, qtd: 1, descricao: "Tubulação de Aço Galvanizado 3 pol (barra)", unitario: 8500, total: 8500 }]
    },
    {
      id: "SEED-007",
      tipo: "Orcamento",
      data: "10/05/2026",
      issue_iso: "2026-05-10",
      due_iso: "2026-05-20",
      client_name: "Construtora Alfa (Vencido)",
      total_number: 12500,
      client: { name: "Construtora Alfa", cnpj: "55.666.777/0001-88", ie: "987.654.321", address: "Av. Juscelino Kubitschek", phone1: "(17) 3222-9988" },
      valores: { subtotal: 12500, total: 12500, frete: 0, desconto: 0 },
      extras: { validade: "10 dias", prazo_entrega: "10 dias", garantia: "1 ano", condicoes_pagto: "Faturado 4x" },
      items: [{ id: 1, qtd: 5, descricao: "Bomba Pressurizadora Rowa", unitario: 2500, total: 12500 }]
    },
    {
      id: "SEED-008",
      tipo: "Orcamento",
      data: "22/05/2026",
      issue_iso: "2026-05-22",
      due_iso: "2026-06-22",
      client_name: "Fazenda Sol Nascente",
      total_number: 5900,
      client: { name: "Fazenda Sol Nascente", cnpj: "", ie: "", address: "Rodovia BR-153 Km 45", phone1: "(17) 94444-6666" },
      valores: { subtotal: 5900, total: 5900, frete: 0, desconto: 0 },
      extras: { validade: "30 dias", prazo_entrega: "Imediato", garantia: "1 ano", condicoes_pagto: "Dinheiro" },
      items: [{ id: 1, qtd: 1, descricao: "Bomba Submersa 3HP Leão", unitario: 5900, total: 5900 }]
    },
    {
      id: "SEED-009",
      tipo: "Orcamento",
      data: "24/05/2026",
      issue_iso: "2026-05-24",
      due_iso: "2026-06-24",
      client_name: "Condomínio Flores",
      total_number: 3100,
      client: { name: "Condomínio Flores", cnpj: "66.777.888/0001-99", ie: "", address: "Rua Alameda das Palmeiras", phone1: "(17) 3216-9900" },
      valores: { subtotal: 3100, total: 3100, frete: 0, desconto: 0 },
      extras: { validade: "30 dias", prazo_entrega: "2 dias", garantia: "1 ano", condicoes_pagto: "Boleto" },
      items: [{ id: 1, qtd: 1, descricao: "Manutenção Preventiva de Conjunto Motobomba", unitario: 3100, total: 3100 }]
    },
    {
      id: "SEED-010",
      tipo: "Orcamento",
      data: "30/05/2026",
      issue_iso: "2026-05-30",
      due_iso: "2026-05-30",
      client_name: "Marcos Lima (Vence Hoje)",
      total_number: 1750,
      client: { name: "Marcos Lima", cnpj: "", ie: "", address: "Rua do Comércio 550", phone1: "(17) 93333-7777" },
      valores: { subtotal: 1750, total: 1750, frete: 0, desconto: 0 },
      extras: { validade: "0 dias", prazo_entrega: "Imediato", garantia: "1 ano", condicoes_pagto: "PIX" },
      items: [{ id: 1, qtd: 1, descricao: "Inversor de Frequência CFW300", unitario: 1750, total: 1750 }]
    }
  ];

  console.log("Iniciando inserção...");
  try {
    for (var i = 0; i < budgets.length; i++) {
      var b = budgets[i];
      // Converte as propriedades para o formato que a tabela do banco espera
      var row = {
        id: b.id,
        tipo: b.tipo,
        data: b.data,
        issue_iso: b.issue_iso,
        due_iso: b.due_iso,
        client_name: b.client_name,
        total_number: b.total_number,
        client: b.client,
        valores: b.valores,
        extras: b.extras,
        items: b.items
      };
      await getSupa().from('budgets').upsert(row, {onConflict:'id'});
      console.log("Inserido/atualizado: " + b.id);
    }
    sysAlert("10 orçamentos de teste foram inseridos com sucesso! Atualize a página.");
  } catch (err) {
    console.error(err);
    sysAlert("Erro ao inserir dados de teste: " + err.message);
  }
}

// Exibir Notificação Flutuante (Toast)
function showToast(msg, type) {
  type = type || 'info'; // 'info' ou 'success'
  var existing = document.querySelector('.sys-toast');
  if (existing) existing.remove();

  var toast = document.createElement('div');
  toast.className = 'sys-toast';
  
  var iconHtml = type === 'success' 
    ? '<i class="fa-solid fa-circle-check sys-toast-success-icon"></i>' 
    : '<i class="fa-solid fa-circle-info sys-toast-info-icon"></i>';

  toast.innerHTML = iconHtml + '<span>' + msg + '</span>';
  document.body.appendChild(toast);

  // Trigger layout reflow
  toast.offsetHeight;
  toast.classList.add('show');

  setTimeout(function() {
    toast.classList.remove('show');
    setTimeout(function() {
      toast.remove();
    }, 300);
  }, 3000);
}

/* ── Dados da Empresa (cabecalho do orcamento) ───────── */
var EMPRESA_PADRAO = {
  nome:      'HIDRO G BOMBAS SUBMERSAS LTDA.',
  cnpj:      '12.835.772/0001-22',
  endereco:  'Rua Feres Bucater 1461 - Jd. Sao Marco',
  cidade:    'Sao Jose do Rio Preto - SP',
  telefone1: '(17) 3216-5760',
  telefone2: '(17) 98132-4900'
};

function getEmpresa() {
  var dados = {};
  try { dados = JSON.parse(localStorage.getItem('empresaDados') || '{}') || {}; } catch(e) { dados = {}; }
  var out = {};
  Object.keys(EMPRESA_PADRAO).forEach(function(k) {
    out[k] = (dados[k] != null && String(dados[k]).trim() !== '') ? String(dados[k]) : EMPRESA_PADRAO[k];
  });
  return out;
}

function empresaTelefones(emp, sep) {
  emp = emp || getEmpresa();
  return [emp.telefone1, emp.telefone2].filter(Boolean).join(sep || ' - ');
}

function _escHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/* Atualiza o cabecalho exibido na tela (cadastro.html) */
function renderEmpresaHeader() {
  var emp = getEmpresa();
  var nomeEl = document.getElementById('empresaNome');
  var infoEl = document.getElementById('empresaInfo');
  if (nomeEl) nomeEl.textContent = emp.nome;
  if (infoEl) {
    infoEl.innerHTML = [
      emp.cnpj ? 'CNPJ: ' + _escHtml(emp.cnpj) : '',
      _escHtml(emp.endereco),
      _escHtml(emp.cidade),
      _escHtml(empresaTelefones(emp))
    ].filter(Boolean).join('<br>');
  }
}

/* Busca os dados salvos no Supabase (tabela "settings"), se existir.
   Se a tabela nao existir, continua usando o que esta salvo no navegador. */
async function carregarEmpresaRemoto() {
  try {
    if (typeof supabase === 'undefined') return;
    var res = await getSupa().from('settings').select('value').eq('key', 'empresa').maybeSingle();
    if (!res.error && res.data && res.data.value) {
      localStorage.setItem('empresaDados', JSON.stringify(res.data.value));
      renderEmpresaHeader();
    }
  } catch(e) {}
}

async function salvarEmpresa(dados) {
  try { localStorage.setItem('empresaDados', JSON.stringify(dados)); } catch(e) {}
  var remotoOk = false;
  try {
    if (typeof supabase !== 'undefined') {
      var res = await getSupa().from('settings').upsert({ key: 'empresa', value: dados }, { onConflict: 'key' });
      remotoOk = !res.error;
      if (res.error) console.warn('Dados da empresa salvos apenas neste navegador:', res.error.message);
    }
  } catch(e) {}
  renderEmpresaHeader();
  return remotoOk;
}

function abrirEditorEmpresa() {
  var emp = getEmpresa();
  var campos = [
    ['nome',      'Razão Social'],
    ['cnpj',      'CNPJ'],
    ['endereco',  'Endereço (rua, número, bairro)'],
    ['cidade',    'Cidade - UF'],
    ['telefone1', 'Telefone'],
    ['telefone2', 'Celular / WhatsApp']
  ];

  var overlay = document.createElement('div');
  overlay.className = 'custom-modal';
  overlay.style.zIndex = '9999';
  var box = document.createElement('div');
  box.className = 'custom-modal-box';
  box.style.maxWidth = '480px';
  box.style.textAlign = 'left';

  box.innerHTML =
    '<h6 style="font-weight:700;margin-bottom:4px;color:var(--text);"><i class="fa-solid fa-building me-2" style="color:var(--brand,#0ea5e9);"></i>Dados da Empresa</h6>' +
    '<p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px;">Aparecem no cabeçalho e rodapé dos orçamentos, pedidos, recibos e na mensagem do WhatsApp.</p>' +
    campos.map(function(c) {
      return '<div class="mb-2"><label class="form-label mb-1" style="font-size:0.78rem;">' + c[1] + '</label>' +
        '<input class="form-control form-control-sm" data-campo="' + c[0] + '" value="' + _escHtml(emp[c[0]]) + '"></div>';
    }).join('') +
    '<div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;">' +
      '<button class="btn btn-soft-danger py-2" data-acao="padrao" style="border-radius:8px;" title="Voltar aos dados originais"><i class="fa-solid fa-rotate-left"></i></button>' +
      '<button class="btn btn-soft-secondary flex-fill py-2" data-acao="cancelar" style="border-radius:8px;">Cancelar</button>' +
      '<button class="btn btn-brand flex-fill py-2" data-acao="salvar" style="border-radius:8px;">Salvar</button>' +
    '</div>';

  overlay.appendChild(box);
  document.body.appendChild(overlay);
  overlay.offsetHeight;
  overlay.classList.add('show');

  function fechar() {
    overlay.classList.remove('show');
    setTimeout(function() { overlay.remove(); }, 250);
  }

  box.querySelector('[data-acao="cancelar"]').addEventListener('click', fechar);
  box.querySelector('[data-acao="padrao"]').addEventListener('click', function() {
    campos.forEach(function(c) { box.querySelector('[data-campo="' + c[0] + '"]').value = EMPRESA_PADRAO[c[0]]; });
  });
  box.querySelector('[data-acao="salvar"]').addEventListener('click', async function() {
    var btn = this;
    var dados = {};
    campos.forEach(function(c) { dados[c[0]] = box.querySelector('[data-campo="' + c[0] + '"]').value.trim(); });
    btn.disabled = true;
    var remotoOk = await salvarEmpresa(dados);
    fechar();
    showToast(remotoOk ? 'Dados da empresa atualizados!' : 'Dados da empresa salvos neste navegador.', 'success');
  });
}

document.addEventListener('DOMContentLoaded', function() {
  renderEmpresaHeader();
  carregarEmpresaRemoto();
});

/* ── Carregamento de Logo Customizada ────────────────── */
document.addEventListener('DOMContentLoaded', function() {
  var logoImg = document.getElementById('logoImg');
  if (logoImg) {
    var customLogo = localStorage.getItem('customLogo');
    if (customLogo) {
      logoImg.src = customLogo;
    }
  }
});

/* ============================================================
   PDF - jsPDF + autoTable (Compatível com qualquer página)
   ============================================================ */
async function gerarPDF(b, download) {
  if (download === undefined) download = true;
  var jsPDF = window.jspdf.jsPDF;
  var doc = new jsPDF('p', 'mm', 'a4');

  var PW = 210, PH = 297, ML = 12, MR = 198, CW = MR - ML;
  var BRAND = [14, 165, 233];

  /* Carrega logo local */
  var logoData = null;
  var logoWidth = 62;
  var logoHeight = 28;
  try {
    var src = localStorage.getItem('customLogo') || 'orcamento.png';
    if (src && src.startsWith('data:')) {
      logoData = src;
    } else {
      var r = await fetch(src);
      if (r.ok) {
        var blob = await r.blob();
        logoData = await new Promise(function(res) {
          var fr = new FileReader();
          fr.onload = function(e) { res(e.target.result); };
          fr.readAsDataURL(blob);
        });
      }
    }

    if (logoData) {
      await new Promise(function(resolve) {
        var img = new Image();
        img.onload = function() {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var aspect = w / h;
          var maxW = 80;
          var maxH = 33;
          if (aspect > (maxW / maxH)) {
            logoWidth = maxW;
            logoHeight = maxW / aspect;
          } else {
            logoHeight = maxH;
            logoWidth = maxH * aspect;
          }
          resolve();
        };
        img.onerror = function() {
          resolve();
        };
        img.src = logoData;
      });
    }
  } catch(e) {}

  var y = ML;

  /* Cabecalho */
  if (logoData) {
    var format = 'PNG';
    if (logoData.startsWith('data:image/')) {
      var match = logoData.match(/^data:image\/([a-zA-Z+]+);base64/);
      if (match && match[1]) {
        var detectedFormat = match[1].toUpperCase();
        if (detectedFormat === 'JPEG' || detectedFormat === 'JPG') {
          format = 'JPEG';
        } else if (detectedFormat === 'PNG') {
          format = 'PNG';
        } else if (detectedFormat === 'WEBP') {
          format = 'WEBP';
        }
      }
    }
    doc.addImage(logoData, format, ML, y, logoWidth, logoHeight);
  }

  doc.setFontSize(12).setFont(undefined, 'bold').setTextColor(14, 165, 233);
  var emp = getEmpresa();
  doc.text(emp.nome, MR, y + 4, { align: 'right' });
  doc.setFontSize(8.5).setFont(undefined, 'normal').setTextColor(80, 80, 80);
  doc.text(emp.cnpj ? 'CNPJ: ' + emp.cnpj : '',        MR, y + 9.5, { align: 'right' });
  doc.text(emp.endereco,                               MR, y + 14.5, { align: 'right' });
  doc.text(emp.cidade,                                 MR, y + 19.5, { align: 'right' });
  doc.text('Tel: ' + empresaTelefones(emp, '  -  '),   MR, y + 24.5, { align: 'right' });
  
  // Calcula a posição da linha separadora dinamicamente com base nas alturas da logo e texto
  var textBottom = y + 24.5;
  var logoBottom = logoData ? (y + logoHeight) : y;
  y = Math.max(textBottom, logoBottom) + 4;

  doc.setDrawColor(14, 165, 233).setLineWidth(0.6).line(ML, y, MR, y);
  y += 6;

  var status = b.status || (b.extras && b.extras.status) || 'Aberto';
  var title = b.tipo || 'Orçamento';
  if (title.toLowerCase() === 'orcamento') {
    if (status === 'Aprovado' || status === 'Pago') {
      title = 'Pedido';
    } else {
      title = 'Orçamento';
    }
  }

  doc.setFontSize(13).setFont(undefined, 'bold').setTextColor(14, 165, 233);
  doc.text(title + ' - ' + b.id, PW / 2, y, { align: 'center' });
  doc.setFontSize(9).setFont(undefined, 'normal').setTextColor(60, 60, 60);
  doc.text('Data: ' + (b.data || ''), MR, y, { align: 'right' });
  y += 4;
  doc.setDrawColor(210, 210, 210).setLineWidth(0.2).line(ML, y, MR, y);
  y += 6;

  /* Helper secao */
  function secHeader(txt, yy) {
    doc.setFillColor(240, 249, 255); doc.rect(ML, yy, CW, 7, 'F');
    doc.setFillColor(14, 165, 233); doc.rect(ML, yy, 3, 7, 'F');
    doc.setFontSize(8.5).setFont(undefined, 'bold').setTextColor(3, 105, 161);
    doc.text(txt, ML + 5, yy + 5);
    return yy + 9;
  }

  /* Helper celula label */
  function lbl(txt) {
    return { content: txt, styles: { fontStyle: 'bold', textColor: [3, 105, 161] } };
  }

  /* Helper tabela sem bordas */
  function plainTable(startY, body, colStyles) {
    doc.autoTable({
      startY: startY, margin: { left: ML, right: ML, bottom: 18 }, body: body,
      styles: { fontSize: 8.5, cellPadding: 2, overflow: 'linebreak', textColor: [40, 40, 40] },
      columnStyles: colStyles,
      theme: 'plain'
    });
    return doc.lastAutoTable.finalY + 2;
  }

  /* Secao Cliente */
  y = secHeader('INFORMAÇÕES DO CLIENTE', y);
  var c = b.client || {};
  var phones = [c.phone1, c.phone2, c.phone3].filter(Boolean).join(' / ') || '-';
  var street = [c.address, c.neighborhood].filter(Boolean).join(', ') || '-';
  var cityUF = [c.city, c.state].filter(Boolean).join(' - ') || '';

  /* Linha 1+2: Nome/CPF e Telefone/IE — 4 colunas fixas */
  y = plainTable(y, [
    [lbl('Nome:'),     b.clientName || '-',  lbl('CPF/CNPJ:'), c.doc || '-'],
    [lbl('Telefone:'), phones,               lbl('IE:'),        c.ie  || '-']
  ], {
    0: { cellWidth: 26 }, 1: { cellWidth: 68 },
    2: { cellWidth: 26 }, 3: { cellWidth: 'auto' }
  });

  /* Linha 3: Endereco ocupa coluna larga com linebreak; CEP em coluna separada
     Col 0: label 26mm | Col 1: rua+bairro (auto, linebreak) | Col 2: label 16mm | Col 3: valor 38mm */
  y = plainTable(y, [
    [lbl('Endereço:'), street + (cityUF ? '\n' + cityUF : ''), lbl('CEP:'), c.cep || '-']
  ], {
    0: { cellWidth: 26 },
    1: { cellWidth: 'auto', overflow: 'linebreak' },
    2: { cellWidth: 16 },
    3: { cellWidth: 38 }
  });

  /* Secao Itens */
  y = secHeader('ITENS DO ORÇAMENTO', y);
  var items = b.items.filter(function(it) { return it.descricao || it.qtd > 0; });

  var reservedBelow = 55;
  var availH = PH - y - reservedBelow - ML;
  var N = Math.max(items.length, 1);
  var cellPad = 2;
  var fs = Math.max(6, Math.min(9, Math.floor((availH / (N + 1) - 2 * cellPad) / 0.3528)));

  doc.autoTable({
    startY: y, margin: { left: ML, right: ML, bottom: 18 },
    head: [[
      { content: '#', styles: { halign: 'center' } },
      'Descrição',
      { content: 'Qtd', styles: { halign: 'center' } },
      { content: 'Valor Unit.', styles: { halign: 'right' } },
      { content: 'Total', styles: { halign: 'right' } }
    ]],
    body: items.map(function(it, i) {
      return [
        { content: String(i + 1), styles: { halign: 'center' } },
        it.descricao || '-',
        { content: String(it.qtd || 0), styles: { halign: 'center' } },
        { content: currencyBR(it.unit || it.unitario || 0), styles: { halign: 'right' } },
        { content: currencyBR(it.total || 0), styles: { halign: 'right' } }
      ];
    }),
    styles: { fontSize: fs, cellPadding: cellPad, textColor: [40, 40, 40] },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 12 },
      3: { cellWidth: 28 },
      4: { cellWidth: 28 }
    },
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    theme: 'striped'
  });
  y = doc.lastAutoTable.finalY + 4;

  /* Resumo de valores */
  var vl = b.valores || {};
  var summaryRows = [
    [lbl('Sub Total:'), currencyBR(vl.subtotal || 0)]
  ];
  if (vl.frete > 0)    summaryRows.push([lbl('Frete (+):'),    currencyBR(vl.frete)]);
  if (vl.desconto > 0) summaryRows.push([lbl('Desconto (-):'), currencyBR(vl.desconto)]);

  y = plainTable(y, summaryRows, { 0: { cellWidth: 'auto', halign: 'right' }, 1: { cellWidth: 35, halign: 'right' } });

  /* Total destacado */
  var TX_LBL = MR - 75;
  doc.setFillColor(14, 165, 233);
  doc.rect(TX_LBL, y, MR - TX_LBL, 10, 'F');
  doc.setFontSize(10).setFont(undefined, 'bold').setTextColor(255, 255, 255);
  doc.text('TOTAL:', TX_LBL + 2.5, y + 7);
  doc.text(currencyBR(vl.total || 0), MR - 2.5, y + 7, { align: 'right' });
  y += 14;

  /* Condicoes - 4 colunas via autoTable
     Coluna label: 44mm (comporta "Prazo de Entrega:" sem sobreposicao) */
  var x = b.extras || {};
  var conds = [];
  if (x.garantia)  conds.push([lbl('Garantia:'),        x.garantia ]);
  if (x.prazo)     conds.push([lbl('Prazo de Entrega:'),x.prazo    ]);
  if (x.validade)  conds.push([lbl('Validade:'),        x.validade ]);
  if (x.pagamento) conds.push([lbl('Pagamento:'),       x.pagamento]);

  if (conds.length > 0 || x.obs) {
    if (y > PH - 45) { doc.addPage(); y = ML + 10; }
    y = secHeader('INFORMAÇÕES COMPLEMENTARES', y);

    if (conds.length > 0) {
      var condRows = [];
      for (var i = 0; i < conds.length; i += 2) {
        condRows.push([
          conds[i][0],   conds[i][1] || '-',
          conds[i+1] ? conds[i+1][0] : { content: '' },
          conds[i+1] ? conds[i+1][1] || '-' : ''
        ]);
      }
      y = plainTable(y, condRows, {
        0: { cellWidth: 30 }, 1: { cellWidth: 63 },
        2: { cellWidth: 30 }, 3: { cellWidth: 'auto' }
      });
    }

    if (x.obs) {
      y = plainTable(y,
        [[lbl('Observações:'), x.obs]],
        { 0: { cellWidth: 30 }, 1: { cellWidth: 'auto' } }
      );
    }
  }

  /* Parcelas (se existirem e for pedido: status Aprovado ou Pago) */
  var isPedido = (status === 'Aprovado' || status === 'Pago');
  var parcelas = b.parcelas || [];
  if (isPedido && parcelas.length > 0) {
    if (y > PH - 60) {
      doc.addPage();
      y = ML + 10;
    }
    y = secHeader('CRONOGRAMA DE PAGAMENTO / PARCELAS', y);
    doc.autoTable({
      startY: y, margin: { left: ML, right: ML },
      head: [[
        { content: 'Nº Parcela', styles: { halign: 'center' } },
        { content: 'Vencimento', styles: { halign: 'center' } },
        { content: 'Valor', styles: { halign: 'right' } },
        { content: 'Status', styles: { halign: 'center' } }
      ]],
      body: parcelas.map(function(p) {
        var statusStr = p.paid ? 'PAGO' : 'PENDENTE';
        return [
          { content: p.number + 'ª Parcela', styles: { halign: 'center' } },
          { content: fmtBR(p.due), styles: { halign: 'center' } },
          { content: currencyBR(p.value), styles: { halign: 'right' } },
          { content: statusStr, styles: { halign: 'center', fontStyle: 'bold', textColor: p.paid ? [16, 185, 129] : [239, 68, 68] } }
        ];
      }),
      styles: { fontSize: 8, cellPadding: 2, textColor: [40, 40, 40] },
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 50 },
        2: { cellWidth: 40 },
        3: { cellWidth: 'auto' }
      },
      headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
      theme: 'grid', pageBreak: 'avoid'
    });
    y = doc.lastAutoTable.finalY + 4;
  }

  /* Rodape (em todas as paginas) */
  var totalPaginas = doc.getNumberOfPages();
  for (var pg = 1; pg <= totalPaginas; pg++) {
    doc.setPage(pg);
    doc.setDrawColor(14, 165, 233).setLineWidth(0.5).line(ML, PH - 14, MR, PH - 14);
    doc.setFontSize(7).setFont(undefined, 'normal').setTextColor(120, 120, 120);
    doc.text(
      [getEmpresa().nome, getEmpresa().cnpj ? 'CNPJ: ' + getEmpresa().cnpj : '', getEmpresa().telefone1 ? 'Tel: ' + getEmpresa().telefone1 : ''].filter(Boolean).join('   -   '),
      PW / 2, PH - 9, { align: 'center' }
    );
    if (totalPaginas > 1) {
      doc.text('Pagina ' + pg + ' de ' + totalPaginas, MR, PH - 9, { align: 'right' });
    }
  }

  /* Salva / Abre */
  var fn = [
    (b.id || 'orcamento').replace(/[^\w\-]+/g, '_'),
    (b.data || '').replace(/[^\d]/g, ''),
    (b.clientName || 'cliente').replace(/[^\w\-]+/g, '_').slice(0, 20)
  ].filter(Boolean).join('_') + '.pdf';

  var blob = doc.output('blob');
  var file = null;
  try {
    file = new File([blob], fn, { type: 'application/pdf' });
  } catch (e) {}

  if (download === true || download === 'download') {
    doc.save(fn);
  } else if (download === false || download === 'open') {
    window.open(URL.createObjectURL(blob), '_blank');
  }

  return { doc: doc, filename: fn, blob: blob, file: file };
}

/* Gerar Recibo PDF */
async function gerarReciboPDF(b, download) {
  if (download === undefined) download = true;
  var jsPDF = window.jspdf.jsPDF;
  var doc = new jsPDF('p', 'mm', 'a4');

  var PW = 210, PH = 297, ML = 12, MR = 198, CW = MR - ML;
  var BRAND = [14, 165, 233];

  /* Carrega logo local */
  var logoData = null;
  var logoWidth = 62;
  var logoHeight = 28;
  try {
    var src = localStorage.getItem('customLogo') || 'orcamento.png';
    if (src && src.startsWith('data:')) {
      logoData = src;
    } else {
      var r = await fetch(src);
      if (r.ok) {
        var blob = await r.blob();
        logoData = await new Promise(function(res) {
          var fr = new FileReader();
          fr.onload = function(e) { res(e.target.result); };
          fr.readAsDataURL(blob);
        });
      }
    }

    if (logoData) {
      await new Promise(function(resolve) {
        var img = new Image();
        img.onload = function() {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var aspect = w / h;
          var maxW = 80;
          var maxH = 33;
          if (aspect > (maxW / maxH)) {
            logoWidth = maxW;
            logoHeight = maxW / aspect;
          } else {
            logoHeight = maxH;
            logoWidth = maxH * aspect;
          }
          resolve();
        };
        img.onerror = function() {
          resolve();
        };
        img.src = logoData;
      });
    }
  } catch(e) {}

  var y = ML;

  /* Cabecalho */
  if (logoData) {
    var format = 'PNG';
    if (logoData.startsWith('data:image/')) {
      var match = logoData.match(/^data:image\/([a-zA-Z+]+);base64/);
      if (match && match[1]) {
        var detectedFormat = match[1].toUpperCase();
        if (detectedFormat === 'JPEG' || detectedFormat === 'JPG') {
          format = 'JPEG';
        } else if (detectedFormat === 'PNG') {
          format = 'PNG';
        } else if (detectedFormat === 'WEBP') {
          format = 'WEBP';
        }
      }
    }
    doc.addImage(logoData, format, ML, y, logoWidth, logoHeight);
  }

  doc.setFontSize(12).setFont(undefined, 'bold').setTextColor(14, 165, 233);
  var emp = getEmpresa();
  doc.text(emp.nome, MR, y + 4, { align: 'right' });
  doc.setFontSize(8.5).setFont(undefined, 'normal').setTextColor(80, 80, 80);
  doc.text(emp.cnpj ? 'CNPJ: ' + emp.cnpj : '',        MR, y + 9.5, { align: 'right' });
  doc.text(emp.endereco,                               MR, y + 14.5, { align: 'right' });
  doc.text(emp.cidade,                                 MR, y + 19.5, { align: 'right' });
  doc.text('Tel: ' + empresaTelefones(emp, '  -  '),   MR, y + 24.5, { align: 'right' });
  
  var textBottom = y + 24.5;
  var logoBottom = logoData ? (y + logoHeight) : y;
  y = Math.max(textBottom, logoBottom) + 4;

  doc.setDrawColor(14, 165, 233).setLineWidth(0.6).line(ML, y, MR, y);
  y += 6;

  /* Titulo */
  doc.setFontSize(13).setFont(undefined, 'bold').setTextColor(14, 165, 233);
  doc.text('RECIBO COMERCIAL - ' + b.id, PW / 2, y, { align: 'center' });
  
  var vl = b.valores || {};
  var total = b.totalNumber != null ? b.totalNumber : (vl.total || 0);
  doc.setFontSize(11).setFont(undefined, 'bold').setTextColor(15, 23, 42);
  doc.text('VALOR: ' + currencyBR(total), MR, y, { align: 'right' });
  y += 4;
  doc.setDrawColor(210, 210, 210).setLineWidth(0.2).line(ML, y, MR, y);
  y += 6;

  /* Texto do Recibo */
  var c = b.client || {};
  var docCliente = c.doc || '-';
  var nomeCliente = b.clientName || c.name || '-';
  
  var status = b.status || (b.extras && b.extras.status) || 'Aberto';
  var docTipo = (status === 'Aprovado' || status === 'Pago') ? 'Pedido' : 'Orçamento';
  var textoRecibo = "Recebemos de " + nomeCliente + ", inscrito no CPF/CNPJ sob o nº " + docCliente + ", a importância de " + currencyBR(total) + " (" + valorPorExtensoSimples(total) + ") referente aos produtos/serviços descritos abaixo no " + docTipo + " de nº " + b.id + ".";

  doc.setFontSize(9.5).setFont(undefined, 'normal').setTextColor(40, 40, 40);
  var lines = doc.splitTextToSize(textoRecibo, CW);
  doc.text(lines, ML, y);
  y += (lines.length * 5) + 6;

  /* Tabela de Itens */
  doc.setFillColor(240, 249, 255); doc.rect(ML, y, CW, 7, 'F');
  doc.setFillColor(14, 165, 233); doc.rect(ML, y, 3, 7, 'F');
  doc.setFontSize(8.5).setFont(undefined, 'bold').setTextColor(3, 105, 161);
  doc.text('DESCRIÇÃO DOS ITENS QUITADOS', ML + 5, y + 5);
  y += 9;

  var items = b.items.filter(function(it) { return it.descricao || it.qtd > 0; });
  doc.autoTable({
    startY: y, margin: { left: ML, right: ML },
    head: [[
      { content: '#', styles: { halign: 'center' } },
      'Descrição',
      { content: 'Qtd', styles: { halign: 'center' } },
      { content: 'Valor Unit.', styles: { halign: 'right' } },
      { content: 'Total', styles: { halign: 'right' } }
    ]],
    body: items.map(function(it, i) {
      return [
        { content: String(i + 1), styles: { halign: 'center' } },
        it.descricao || '-',
        { content: String(it.qtd || 0), styles: { halign: 'center' } },
        { content: currencyBR(it.unitario || it.unit || 0), styles: { halign: 'right' } },
        { content: currencyBR(it.total || 0), styles: { halign: 'right' } }
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2, textColor: [40, 40, 40] },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 12 },
      3: { cellWidth: 28 },
      4: { cellWidth: 28 }
    },
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
    theme: 'striped', pageBreak: 'avoid'
  });
  y = doc.autoTable.previous.finalY + 6;

  /* Parcelas (se existirem) */
  var parcelas = b.parcelas || [];
  if (parcelas.length > 0) {
    doc.setFillColor(240, 249, 255); doc.rect(ML, y, CW, 7, 'F');
    doc.setFillColor(14, 165, 233); doc.rect(ML, y, 3, 7, 'F');
    doc.setFontSize(8.5).setFont(undefined, 'bold').setTextColor(3, 105, 161);
    doc.text('DETALHAMENTO DO PAGAMENTO / CRONOGRAMA DE PARCELAS', ML + 5, y + 5);
    y += 9;

    doc.autoTable({
      startY: y, margin: { left: ML, right: ML },
      head: [[
        { content: 'Nº Parcela', styles: { halign: 'center' } },
        { content: 'Vencimento', styles: { halign: 'center' } },
        { content: 'Valor', styles: { halign: 'right' } },
        { content: 'Status', styles: { halign: 'center' } }
      ]],
      body: parcelas.map(function(p) {
        var statusStr = p.paid ? 'PAGO' : 'PENDENTE';
        return [
          { content: p.number + 'ª Parcela', styles: { halign: 'center' } },
          { content: fmtBR(p.due), styles: { halign: 'center' } },
          { content: currencyBR(p.value), styles: { halign: 'right' } },
          { content: statusStr, styles: { halign: 'center', fontStyle: 'bold', textColor: p.paid ? [16, 185, 129] : [239, 68, 68] } }
        ];
      }),
      styles: { fontSize: 8, cellPadding: 2, textColor: [40, 40, 40] },
      columnStyles: {
        0: { cellWidth: 40 },
        1: { cellWidth: 50 },
        2: { cellWidth: 40 },
        3: { cellWidth: 'auto' }
      },
      headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold' },
      theme: 'grid', pageBreak: 'avoid'
    });
    y = doc.autoTable.previous.finalY + 6;
  }

  /* Data e Local e Assinatura */
  var dataFormatada = new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  doc.setFontSize(9).setFont(undefined, 'normal').setTextColor(60, 60, 60);
  doc.text('São José do Rio Preto - SP, ' + dataFormatada + '.', ML, y);
  y += 24;

  if (y > PH - 40) {
    doc.addPage();
    y = ML + 10;
  }

  doc.setDrawColor(180, 180, 180).setLineWidth(0.3).line(PW / 2 - 40, y, PW / 2 + 40, y);
  y += 4;
  doc.setFontSize(8.5).setFont(undefined, 'bold').setTextColor(40, 40, 40);
  doc.text(getEmpresa().nome, PW / 2, y, { align: 'center' });
  doc.setFontSize(7.5).setFont(undefined, 'normal').setTextColor(100, 100, 100);
  doc.text('Emissor do Recibo', PW / 2, y + 4.5, { align: 'center' });

  /* Rodape */
  doc.setDrawColor(14, 165, 233).setLineWidth(0.5).line(ML, PH - 14, MR, PH - 14);
  doc.setFontSize(7).setFont(undefined, 'normal').setTextColor(120, 120, 120);
  doc.text(
    [getEmpresa().nome, getEmpresa().cnpj ? 'CNPJ: ' + getEmpresa().cnpj : '', getEmpresa().telefone1 ? 'Tel: ' + getEmpresa().telefone1 : ''].filter(Boolean).join('   -   '),
    PW / 2, PH - 9, { align: 'center' }
  );

  /* Salva / Abre */
  var fn = 'recibo_' + (b.id || 'recibo').replace(/[^\w\-]+/g, '_') + '.pdf';
  var blob = doc.output('blob');
  var file = null;
  try {
    file = new File([blob], fn, { type: 'application/pdf' });
  } catch (e) {}

  if (download === true || download === 'download') {
    doc.save(fn);
  } else if (download === false || download === 'open') {
    window.open(URL.createObjectURL(blob), '_blank');
  }

  return { doc: doc, filename: fn, blob: blob, file: file };
}

/* Função utilitária para extenso simples em BRL */
function valorPorExtensoSimples(valor) {
  var unico = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  var dezenas = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  var centenas = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

  function converterGrupo(n) {
    if (n === 100) return "cem";
    var c = Math.floor(n / 100);
    var d = Math.floor((n % 100) / 10);
    var u = n % 10;
    var partes = [];
    if (c > 0) partes.push(centenas[c]);
    if (d > 1) {
      partes.push(dezenas[d]);
      if (u > 0) partes.push(unico[u]);
    } else if (d === 1 || u > 0) {
      partes.push(unico[d * 10 + u]);
    }
    return partes.join(" e ");
  }

  try {
    valor = Math.round(valor * 100) / 100;
    var inteiro = Math.floor(valor);
    var centavos = Math.round((valor - inteiro) * 100);
    
    var texto = "";
    if (inteiro === 0) {
      texto = "zero reais";
    } else {
      var partesReais = [];
      var milhares = Math.floor(inteiro / 1000);
      var resto = inteiro % 1000;
      
      if (milhares > 0) {
        if (milhares === 1) {
          partesReais.push("mil");
        } else {
          partesReais.push(converterGrupo(milhares) + " mil");
        }
      }
      if (resto > 0) {
        partesReais.push(converterGrupo(resto));
      }
      
      texto = partesReais.join(" e ") + (inteiro === 1 ? " real" : " reais");
    }

    if (centavos > 0) {
      texto += " e " + converterGrupo(centavos) + (centavos === 1 ? " centavo" : " centavos");
    }
    return texto;
  } catch(e) {
    return "reais";
  }
}

/* Gerador de ID Diário Seguro (consulta Supabase para evitar sobrescrita entre múltiplos aparelhos) */
async function gerarProximoNumeroOrcamento() {
  var n = new Date();
  var ymd = n.getFullYear() + ('0' + (n.getMonth() + 1)).slice(-2) + ('0' + n.getDate()).slice(-2);
  var prefix = ymd + '-';
  var maxSeq = 0;

  try {
    var res = await getSupa()
      .from('budgets')
      .select('id')
      .gte('id', prefix + '000')
      .lte('id', prefix + '999');

    if (res.data && res.data.length > 0) {
      res.data.forEach(function(row) {
        var parts = String(row.id || '').split('-');
        if (parts.length === 2 && parts[0] === ymd) {
          var num = parseInt(parts[1], 10);
          if (!isNaN(num) && num > maxSeq) {
            maxSeq = num;
          }
        }
      });
    }
  } catch (e) {
    console.warn('[gerarProximoNumeroOrcamento] Erro ao consultar Supabase, usando fallback local:', e);
  }

  var localKey = 'dailyCounter_' + ymd;
  var localSeq = parseInt(localStorage.getItem(localKey) || '0', 10);
  var nextSeq = Math.max(maxSeq, localSeq) + 1;
  localStorage.setItem(localKey, String(nextSeq));

  return prefix + ('000' + nextSeq).slice(-3);
}

/* Menu lateral (sidebar) dinâmico e padronizado */
function injectNavbar(activePage) {
  var old = document.getElementById('siteHeader');
  if (old) old.remove();

  var items = [
    { key: 'home',      href: 'index.html',     icon: 'fa-house',       label: 'Início' },
    { key: 'cadastro',  href: 'cadastro.html',  icon: 'fa-plus',        label: 'Novo orçamento', short: 'Novo', id: 'navNovoBtn' },
    { key: 'relatorio', href: 'relatorio.html', icon: 'fa-table-list',  label: 'Relatório' },
    { key: 'produtos',  href: 'produtos.html',  icon: 'fa-box-open',    label: 'Produtos' }
  ];

  var collapsed = false;
  try { collapsed = localStorage.getItem('sbCollapsed') === '1'; } catch (e) {}
  document.body.classList.add('has-sidebar');
  document.body.classList.toggle('sb-collapsed', collapsed);

  var links = items.map(function (it) {
    var active = it.key === activePage;
    return '<a class="sb-link' + (active ? ' active' : '') + '" href="' + it.href + '"' +
      (it.id ? ' id="' + it.id + '"' : '') +
      (active ? ' aria-current="page"' : '') +
      ' data-label="' + it.label + '">' +
      '<i class="fa-solid ' + it.icon + ' fa-fw"></i>' +
      '<span class="sb-text">' + it.label + '</span>' +
      '<span class="sb-short">' + (it.short || it.label) + '</span></a>';
  }).join('');

  var nav = document.createElement('aside');
  nav.id = 'siteHeader';
  nav.className = 'sidebar no-print';
  nav.setAttribute('aria-label', 'Menu principal');
  nav.innerHTML =
    '<div class="sb-top">' +
      '<a href="index.html" class="sb-brand" aria-label="Hidro G - Início">' +
        '<img src="logohidrog.png" alt="Hidro G" class="sb-logo-full">' +
        '<img src="logohidrog.png" alt="Hidro G" class="sb-logo-mini">' +
      '</a>' +
      '<button type="button" class="sb-toggle" id="sbToggle" aria-label="Recolher menu" title="Recolher menu">' +
        '<i class="fa-solid fa-angles-left"></i></button>' +
    '</div>' +
    '<nav class="sb-nav">' + links + '</nav>' +
    '<div class="sb-bottom">' +
      '<button type="button" class="sb-link sb-logout" onclick="logout()" data-label="Sair">' +
        '<i class="fa-solid fa-right-from-bracket fa-fw"></i><span class="sb-text">Sair</span><span class="sb-short">Sair</span></button>' +
    '</div>';
  document.body.insertBefore(nav, document.body.firstChild);

  var btn = nav.querySelector('#sbToggle');
  function syncToggle() {
    var c = document.body.classList.contains('sb-collapsed');
    btn.setAttribute('aria-label', c ? 'Expandir menu' : 'Recolher menu');
    btn.title = c ? 'Expandir menu' : 'Recolher menu';
  }
  syncToggle();
  btn.addEventListener('click', function () {
    var c = document.body.classList.toggle('sb-collapsed');
    try { localStorage.setItem('sbCollapsed', c ? '1' : '0'); } catch (e) {}
    syncToggle();
  });
  // Ativa as transições só depois do primeiro desenho (evita animação ao carregar)
  requestAnimationFrame(function () { requestAnimationFrame(function () {
    document.body.classList.add('sb-ready');
  }); });
}

/* ── Integração com WhatsApp ───────────────────────────── */
function gerarTextoWhatsApp(b) {
  var status = b.status || (b.extras && b.extras.status) || 'Aberto';
  var isPedido = (status === 'Aprovado' || status === 'Pago');
  var docTipo = isPedido ? 'Pedido' : 'Orçamento';
  
  var c = b.client || {};
  var clienteNome = b.clientName || c.name || 'Cliente';
  var vl = b.valores || {};
  var total = b.totalNumber != null ? b.totalNumber : (vl.total || 0);

  var lines = [];
  lines.push('💧 *HIDRO G BOMBAS SUBMERSAS*');
  lines.push('Olá, *' + clienteNome + '*! Segue o resumo do seu *' + docTipo + ' #' + b.id + '*:');
  lines.push('');
  lines.push('📋 *ITENS:*');

  var items = (b.items || []).filter(function(it) { return it.descricao || it.qtd > 0; });
  if (items.length > 0) {
    items.forEach(function(it, idx) {
      var desc = it.descricao || it.description || 'Item';
      var qtd = it.qtd || 1;
      var tot = it.total ? currencyBR(it.total) : currencyBR((it.unit || it.unitario || 0) * qtd);
      lines.push((idx + 1) + '. ' + qtd + 'x ' + desc + ' — ' + tot);
    });
  } else {
    lines.push('• Conforme combinado');
  }

  lines.push('');
  if (vl.subtotal && vl.subtotal !== total) lines.push('• Subtotal: ' + currencyBR(vl.subtotal));
  if (vl.frete > 0) lines.push('• Frete (+): ' + currencyBR(vl.frete));
  if (vl.desconto > 0) lines.push('• Desconto (-): ' + currencyBR(vl.desconto));
  lines.push('💰 *VALOR TOTAL: ' + currencyBR(total) + '*');

  var x = b.extras || {};
  var infos = [];
  if (x.pagamento) infos.push('💳 *Pagamento:* ' + x.pagamento);
  if (x.prazo) infos.push('🚚 *Prazo de Entrega:* ' + x.prazo);
  if (x.garantia) infos.push('🛡️ *Garantia:* ' + x.garantia);
  if (x.validade && !isPedido) infos.push('⏳ *Validade da Proposta:* ' + x.validade);

  if (infos.length > 0) {
    lines.push('');
    infos.forEach(function(info) { lines.push(info); });
  }

  lines.push('');
  lines.push('Ficamos à disposição para qualquer dúvida!');
  var empW = getEmpresa();
  var contatos = [];
  if (empW.telefone1) contatos.push('Tel: ' + empW.telefone1);
  if (empW.telefone2) contatos.push('WhatsApp: ' + empW.telefone2);
  if (contatos.length) lines.push('📞 ' + contatos.join(' | '));

  return lines.join('\n');
}

function enviarWhatsAppOrcamento(b) {
  var texto = gerarTextoWhatsApp(b);
  var c = b.client || {};
  var rawPhone = String(c.phone1 || c.phone2 || c.phone3 || '').replace(/\D/g, '');

  var url = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(texto);
  if (rawPhone.length >= 10) {
    var ddiPhone = rawPhone.startsWith('55') ? rawPhone : ('55' + rawPhone);
    url = 'https://api.whatsapp.com/send?phone=' + ddiPhone + '&text=' + encodeURIComponent(texto);
  }

  window.open(url, '_blank');
}

/* ── Compartilhar PDF (Web Share API com suporte nativo a WhatsApp / Fallback) ── */
async function compartilharPDF(b) {
  if (!b) {
    showToast('Nenhum orçamento selecionado.', 'warning');
    return;
  }

  try {
    showToast('Preparando PDF para compartilhamento...', 'info');
    var res = await gerarPDF(b, 'none');
    if (!res || !res.file) {
      if (res && res.doc) res.doc.save(res.filename);
      enviarWhatsAppOrcamento(b);
      showToast('PDF baixado! Anexe o arquivo na conversa.', 'info');
      return;
    }

    var isPedido = (b.status === 'Aprovado' || b.status === 'Pago');
    var docTipo = isPedido ? 'Pedido' : 'Orçamento';
    var clienteNome = b.clientName || (b.client && b.client.name) || '';
    var shareTitle = docTipo + ' #' + (b.id || '') + (clienteNome ? ' - ' + clienteNome : '');
    var shareText = 'Olá' + (clienteNome ? ' ' + clienteNome : '') + '! Segue em anexo o PDF do seu ' + docTipo + ' #' + (b.id || '') + ' - Hidro G Bombas Submersas.';

    var canShareFile = false;
    try {
      canShareFile = !!(navigator.canShare && navigator.canShare({ files: [res.file] }));
    } catch (e) {
      canShareFile = false;
    }

    if (canShareFile) {
      await navigator.share({
        title: shareTitle,
        text: shareText,
        files: [res.file]
      });
      showToast('Compartilhado com sucesso!', 'success');
    } else {
      // Fallback para navegadores sem suporte a compartilhamento de arquivos (ex: navegadores Desktop)
      // Baixa o arquivo PDF e abre o WhatsApp com o texto pronto para receber o anexo
      if (res.doc) res.doc.save(res.filename);
      enviarWhatsAppOrcamento(b);
      showToast('PDF baixado! Anexe o arquivo na conversa do WhatsApp.', 'info');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      // Usuário cancelou ou fechou a janela de compartilhamento nativo
      return;
    }
    console.error('Erro ao compartilhar:', err);
    showToast('Não foi possível compartilhar direto. Baixando PDF...', 'warning');
    if (b) gerarPDF(b, true);
  }
}

/* ── Modal Interativo de Opções de PDF (Imprimir / Baixar / WhatsApp / Recibo) ── */
function openPdfModal(budget) {
  if (!budget) {
    showToast('Nenhum orçamento selecionado.', 'warning');
    return;
  }

  var modalId = 'globalPdfModal';
  var modalEl = document.getElementById(modalId);
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = modalId;
    modalEl.className = 'modal fade';
    modalEl.setAttribute('tabindex', '-1');
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered" style="max-width: 470px;">
        <div class="modal-content">
          <div class="modal-header d-flex align-items-center justify-content-between">
            <div class="d-flex align-items-center gap-3">
              <div class="gpdf-icon-badge">
                <i class="fa-solid fa-file-pdf"></i>
              </div>
              <div>
                <h6 class="modal-title fw-bold mb-1" style="font-size: var(--text-base); color: var(--text);">Opções do Documento</h6>
                <div class="d-flex align-items-center gap-2 flex-wrap">
                  <span class="badge" id="gPdfDocBadge" style="font-size: var(--text-xs); font-weight: 600; background: var(--brand-50); color: var(--brand-700); border: 1px solid rgba(14,165,233,0.2);">Orçamento</span>
                  <span class="badge" id="gPdfStatusBadge" style="font-size: var(--text-xs); font-weight: 600;">Aberto</span>
                </div>
              </div>
            </div>
            <button type="button" class="gpdf-close-btn" data-bs-dismiss="modal" aria-label="Fechar">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div class="modal-body p-3 p-sm-4">
            <!-- Resumo do Cliente e Total -->
            <div class="gpdf-summary-card mb-3">
              <div style="min-width: 0;">
                <div class="text-muted d-flex align-items-center gap-1" style="font-size: var(--text-xs); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em;">
                  <i class="fa-regular fa-user"></i> Cliente
                </div>
                <strong class="text-truncate d-inline-block mt-1" style="max-width: 220px; font-size: var(--text-sm); color: var(--text);" id="gPdfModalClient">-</strong>
              </div>
              <div class="text-end">
                <div class="text-muted d-flex align-items-center justify-content-end gap-1" style="font-size: var(--text-xs); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em;">
                  <i class="fa-solid fa-coins"></i> Total
                </div>
                <span class="fw-bold text-success tabular-nums mt-1 d-block" style="font-size: 1.15rem;" id="gPdfModalTotal">R$ 0,00</span>
              </div>
            </div>

            <div class="text-muted mb-3 px-1 text-center" style="font-size: var(--text-xs); font-weight: 500;">
              Selecione a ação desejada para este documento:
            </div>

            <div class="d-flex flex-column gap-2" id="gPdfOptionsList">
              <!-- Botão 1: Visualizar / Imprimir -->
              <button type="button" class="gpdf-action-card" id="gPdfBtnPrint">
                <div class="gpdf-card-icon icon-print">
                  <i class="fa-solid fa-print"></i>
                </div>
                <div class="gpdf-card-info">
                  <div class="gpdf-card-title">Visualizar / Imprimir</div>
                  <div class="gpdf-card-desc">Abre o PDF interativo em tela cheia pronto para impressão</div>
                </div>
                <i class="fa-solid fa-chevron-right gpdf-card-arrow"></i>
              </button>

              <!-- Botão 2: Baixar PDF -->
              <button type="button" class="gpdf-action-card" id="gPdfBtnDownload">
                <div class="gpdf-card-icon icon-download">
                  <i class="fa-solid fa-file-arrow-down"></i>
                </div>
                <div class="gpdf-card-info">
                  <div class="gpdf-card-title">Baixar Arquivo PDF</div>
                  <div class="gpdf-card-desc">Salva o arquivo .pdf direto no seu celular ou computador</div>
                </div>
                <i class="fa-solid fa-chevron-right gpdf-card-arrow"></i>
              </button>

              <!-- Botão 3: Compartilhar via WhatsApp -->
              <button type="button" class="gpdf-action-card" id="gPdfBtnShare">
                <div class="gpdf-card-icon icon-share">
                  <i class="fa-brands fa-whatsapp"></i>
                </div>
                <div class="gpdf-card-info">
                  <div class="gpdf-card-title">Enviar pelo WhatsApp</div>
                  <div class="gpdf-card-desc">Compartilha o documento PDF com mensagem na conversa</div>
                </div>
                <i class="fa-solid fa-chevron-right gpdf-card-arrow"></i>
              </button>

              <!-- Botão 4: Baixar Recibo (Opcional se Pago/Aprovado) -->
              <button type="button" class="gpdf-action-card d-none" id="gPdfBtnRecibo">
                <div class="gpdf-card-icon icon-receipt">
                  <i class="fa-solid fa-receipt"></i>
                </div>
                <div class="gpdf-card-info">
                  <div class="gpdf-card-title">Baixar Recibo de Quitação</div>
                  <div class="gpdf-card-desc">Emite o comprovante oficial de pagamento assinado em PDF</div>
                </div>
                <i class="fa-solid fa-chevron-right gpdf-card-arrow"></i>
              </button>
            </div>
          </div>
          <div class="modal-footer border-top-0 pt-0 pb-3 px-4 d-flex justify-content-end">
            <button type="button" class="btn btn-sm btn-soft-secondary px-3 py-1 rounded-pill" data-bs-dismiss="modal" style="font-size: var(--text-xs); font-weight: 600;">Fechar</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
  }

  // Preenche informações no modal
  var isPedido = (budget.status === 'Aprovado' || budget.status === 'Pago' || (budget.extras && (budget.extras.status === 'Aprovado' || budget.extras.status === 'Pago')));
  var docTipo = isPedido ? 'Pedido' : 'Orçamento';
  var docNum = budget.id || '-';

  var docBadgeEl = document.getElementById('gPdfDocBadge');
  if (docBadgeEl) {
    docBadgeEl.textContent = docTipo + ' #' + docNum;
  }

  var st = budget.status || 'Aberto';
  var statusBadgeEl = document.getElementById('gPdfStatusBadge');
  if (statusBadgeEl) {
    statusBadgeEl.textContent = st;
    if (st === 'Aprovado') {
      statusBadgeEl.style.backgroundColor = '#dcfce7';
      statusBadgeEl.style.color = '#15803d';
      statusBadgeEl.style.border = '1px solid #bbf7d0';
    } else if (st === 'Pago') {
      statusBadgeEl.style.backgroundColor = '#ecfdf5';
      statusBadgeEl.style.color = '#047857';
      statusBadgeEl.style.border = '1px solid #a7f3d0';
    } else if (st === 'Recusado') {
      statusBadgeEl.style.backgroundColor = '#fef2f2';
      statusBadgeEl.style.color = '#b91c1c';
      statusBadgeEl.style.border = '1px solid #fecaca';
    } else {
      statusBadgeEl.style.backgroundColor = '#fef9c3';
      statusBadgeEl.style.color = '#854d0e';
      statusBadgeEl.style.border = '1px solid #fde047';
    }
  }

  var clientName = budget.clientName || (budget.client && budget.client.name) || 'Não informado';
  var clientEl = document.getElementById('gPdfModalClient');
  if (clientEl) clientEl.textContent = clientName;

  var total = budget.totalNumber != null ? budget.totalNumber : ((budget.valores && budget.valores.total) || 0);
  var totalEl = document.getElementById('gPdfModalTotal');
  if (totalEl) totalEl.textContent = currencyBR(total);

  // Recibo visível apenas para Pedidos Aprovados/Pagos
  var reciboBtn = document.getElementById('gPdfBtnRecibo');
  if (reciboBtn) {
    if (isPedido) {
      reciboBtn.classList.remove('d-none');
    } else {
      reciboBtn.classList.add('d-none');
    }
  }

  var modalInstance = (window.bootstrap && bootstrap.Modal && bootstrap.Modal.getOrCreateInstance)
    ? bootstrap.Modal.getOrCreateInstance(modalEl)
    : new bootstrap.Modal(modalEl);

  // Vincula botões substituindo nós para evitar listeners duplicados
  var btnPrint = document.getElementById('gPdfBtnPrint');
  var btnDownload = document.getElementById('gPdfBtnDownload');
  var btnShare = document.getElementById('gPdfBtnShare');

  var newBtnPrint = btnPrint.cloneNode(true);
  btnPrint.parentNode.replaceChild(newBtnPrint, btnPrint);

  var newBtnDownload = btnDownload.cloneNode(true);
  btnDownload.parentNode.replaceChild(newBtnDownload, btnDownload);

  var newBtnShare = btnShare.cloneNode(true);
  btnShare.parentNode.replaceChild(newBtnShare, btnShare);

  newBtnPrint.addEventListener('click', function() {
    modalInstance.hide();
    gerarPDF(budget, false);
  });

  newBtnDownload.addEventListener('click', function() {
    modalInstance.hide();
    gerarPDF(budget, true);
  });

  newBtnShare.addEventListener('click', function() {
    modalInstance.hide();
    compartilharPDF(budget);
  });

  if (reciboBtn) {
    var newBtnRecibo = reciboBtn.cloneNode(true);
    reciboBtn.parentNode.replaceChild(newBtnRecibo, reciboBtn);
    newBtnRecibo.addEventListener('click', function() {
      modalInstance.hide();
      gerarReciboPDF(budget, true);
    });
  }

  modalInstance.show();
}

/* Exportação CSV */
function exportToCSV(headers, rows, filename) {
  var csvContent = "\uFEFF"; // BOM para o Excel ler caracteres acentuados corretamente (UTF-8)
  
  // Adiciona cabeçalhos
  csvContent += headers.join(";") + "\r\n";
  
  // Adiciona linhas
  rows.forEach(function(row) {
    var line = row.map(function(val) {
      var stringVal = val === null || val === undefined ? '' : String(val);
      // Escapa aspas duplas dobrando-as
      stringVal = stringVal.replace(/"/g, '""');
      // Envolve em aspas se contiver caracteres especiais
      if (stringVal.includes(';') || stringVal.includes('\n') || stringVal.includes('\r') || stringVal.includes('"')) {
        stringVal = '"' + stringVal + '"';
      }
      return stringVal;
    }).join(";");
    csvContent += line + "\r\n";
  });
  
  var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.setAttribute('download', filename || 'export.csv');
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function openPaymentRegistrationModal(budget, onSavedCallback, preSelectIdx) {
  var modalId = 'globalPaymentModal';
  var modalEl = document.getElementById(modalId);
  if (!modalEl) {
    modalEl = document.createElement('div');
    modalEl.id = modalId;
    modalEl.className = 'modal fade';
    modalEl.setAttribute('tabindex', '-1');
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML = `
      <div class="modal-dialog modal-lg modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header bg-success text-white py-2">
            <h6 class="modal-title fw-bold"><i class="fa-solid fa-credit-card"></i> Controle de Pagamento - Pedido <span id="gPayModalID"></span></h6>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <div class="d-flex justify-content-between align-items-center mb-3 p-2 bg-light rounded" style="font-size: .85rem;">
              <div><strong>Cliente:</strong> <span id="gPayModalClient"></span></div>
              <div><strong>Valor Total:</strong> <span class="fw-bold text-brand" id="gPayModalTotal"></span></div>
              <div><strong>Status:</strong> <span id="gPayModalStatus"></span></div>
            </div>
            
            <h6 class="fw-bold mb-2" style="font-size: .88rem;"><i class="fa-solid fa-list-ol"></i> Cronograma de Parcelas</h6>
            <div class="row g-2 mb-3" id="gPayInstallmentsWrapper"></div>
            
            <div class="card d-none" id="gPayFormCard">
              <div class="card-body p-3 bg-success-subtle">
                <h6 class="fw-bold text-success mb-2" style="font-size: .82rem;"><i class="fa-solid fa-cash-register"></i> Registrar Pagamento para Selecionadas</h6>
                <div class="row g-2 align-items-end">
                  <div class="col-md-5">
                    <label class="form-label fw-semibold mb-1" style="font-size: .75rem;">Forma de Pagamento</label>
                    <select id="gPaymentMethodSelect" class="form-select form-select-sm">
                      <option value="Pix">Pix</option>
                      <option value="Dinheiro">Dinheiro</option>
                      <option value="Cartão de Crédito">Cartão de Crédito</option>
                      <option value="Cartão de Débito">Cartão de Débito</option>
                      <option value="Transferência Bancária">Transferência Bancária</option>
                      <option value="Boleto">Boleto</option>
                    </select>
                  </div>
                  <div class="col-md-4">
                    <label class="form-label fw-semibold mb-1" style="font-size: .75rem;">Data do Pagamento</label>
                    <input type="date" id="gPaymentDateInput" class="form-control form-control-sm">
                  </div>
                  <div class="col-md-3">
                    <button type="button" class="btn btn-sm btn-success w-100" id="btnGPayConfirm">Confirmar</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer py-2">
            <button type="button" class="btn btn-sm btn-secondary" data-bs-dismiss="modal">Fechar</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);
  }
  
  document.getElementById('gPayModalID').innerText = '#' + budget.id;
  document.getElementById('gPayModalClient').innerText = budget.clientName || (budget.client && budget.client.name) || '-';
  var totalVal = budget.totalNumber != null ? budget.totalNumber : ((budget.valores && budget.valores.total) || 0);
  document.getElementById('gPayModalTotal').innerText = currencyBR(totalVal);
  
  var status = budget.status || 'Aberto';
  var statusBadge = '';
  if (status !== 'Aberto') {
    statusBadge = '<span class="badge-status status-' + status.toLowerCase() + '">' + status + '</span>';
  } else {
    var today = todayISO();
    var due = budget.dueISO || parseValidityToISO(budget.extras && budget.extras.validade, budget.data);
    var dleft = due ? diffDays(due, today) : NaN;
    var st = statusInfoByDleft(dleft);
    statusBadge = '<span class="badge-status ' + st.key + '">' + st.label + '</span>';
  }
  document.getElementById('gPayModalStatus').innerHTML = statusBadge;
  
  function renderGInstallments() {
    var wrapper = document.getElementById('gPayInstallmentsWrapper');
    wrapper.innerHTML = '';
    
    var parcelas = budget.parcelas || [];
    if (parcelas.length === 0) {
      wrapper.innerHTML = '<div class="col-12 text-center py-3 text-muted">Nenhum cronograma de parcelas cadastrado para este pedido. Edite o pedido para criar parcelas.</div>';
      document.getElementById('gPayFormCard').classList.add('d-none');
      return;
    }
    
    var today = todayISO();
    parcelas.forEach(function(p, idx) {
      var col = document.createElement('div');
      col.className = 'col-12 col-md-4 mb-2';
      
      var badgeHtml = '';
      var selectHtml = '';
      var detailsHtml = '';
      
      var st = getInstallmentStatus(p, today);
      
      if (p.paid) {
        badgeHtml = `<span class="badge ${st.class} rounded-pill"><i class="fa-solid fa-circle-check"></i> Pago</span>`;
        var methodStr = p.paymentMethod || 'Não informada';
        var dateStr = p.paymentDate ? fmtBR(p.paymentDate) : 'Não informada';
        detailsHtml = `<div class="text-success fw-semibold mt-1" style="font-size: .7rem; line-height: 1.1;">
                         <i class="fa-solid fa-receipt"></i> ${methodStr} em ${dateStr}
                       </div>`;
        selectHtml = `<a href="#" class="btn-gpay-estorno text-danger text-decoration-none fw-bold" style="font-size: .7rem;" data-idx="${idx}"><i class="fa-solid fa-undo"></i> Estornar</a>`;
      } else {
        var actionBtn = '';
        if (st.text === 'Vencido') {
          actionBtn = `<button type="button" class="badge badge-payment-vencido rounded-pill btn-badge-payment btn-gpay-protestar" data-idx="${idx}">Protestar</button>`;
        } else if (st.text === 'Protesto') {
          actionBtn = `<button type="button" class="badge badge-payment-estorno rounded-pill btn-badge-payment btn-gpay-cancelar-protesto" data-idx="${idx}"><i class="fa-solid fa-undo me-1"></i> Estornar</button>`;
        }

        badgeHtml = `
          <div class="d-flex align-items-center gap-0">
            <span class="badge ${st.class} rounded-pill">${st.text}</span>
            ${actionBtn}
          </div>
        `;
        var isChecked = (preSelectIdx !== undefined && idx === preSelectIdx) ? 'checked' : '';
        selectHtml = `
          <div class="form-check mb-0">
            <input class="form-check-input gpay-select-to-pay" type="checkbox" id="gsel_${idx}" data-idx="${idx}" ${isChecked}>
            <label class="form-check-label fw-semibold text-muted" for="gsel_${idx}" style="font-size: .75rem; cursor: pointer;">Selecionar</label>
          </div>
        `;
      }
      
      col.innerHTML = `
        <div class="card p-2 border-brand-50" style="background-color: var(--brand-50); border-radius: 8px;">
          <div class="d-flex align-items-center justify-content-between mb-1">
            <span class="fw-bold" style="font-size: .8rem; color: var(--brand-700);">${p.number}ª Parcela</span>
            ${selectHtml}
          </div>
          <div class="d-flex justify-content-between align-items-center mb-1">
            <span class="fw-semibold text-dark" style="font-size: .82rem;">${currencyBR(p.value)}</span>
            <span class="text-muted" style="font-size: .75rem;">Venc. ${fmtBR(p.due)}</span>
          </div>
          <div class="d-flex align-items-center justify-content-between">
            <span class="text-muted fw-semibold" style="font-size: .7rem;">Status:</span>
            ${badgeHtml}
          </div>
          ${detailsHtml}
        </div>
      `;
      
      var estornoBtn = col.querySelector('.btn-gpay-estorno');
      if (estornoBtn) {
        estornoBtn.addEventListener('click', function(e) {
          e.preventDefault();
          var index = parseInt(this.dataset.idx, 10);
          sysConfirm('Deseja estornar o pagamento desta parcela?', async function() {
            budget.parcelas[index].paid = false;
            delete budget.parcelas[index].paymentMethod;
            delete budget.parcelas[index].paymentDate;
            
            var allPaid = budget.parcelas.every(function(x) { return x.paid; });
            if (!allPaid && budget.status === 'Pago') {
              budget.status = 'Aprovado';
              if (budget.extras) budget.extras.status = 'Aprovado';
            }
            
            await BudgetDB.save(budget);
            
            var status = budget.status;
            var statusBadge = status !== 'Aberto' ? '<span class="badge-status status-' + status.toLowerCase() + '">' + status + '</span>' : '';
            document.getElementById('gPayModalStatus').innerHTML = statusBadge;
            
            renderGInstallments();
            if (onSavedCallback) onSavedCallback(budget);
            showToast('Pagamento estornado com sucesso!', 'success');
          });
        });
      }

      var gpayProtestarBtn = col.querySelector('.btn-gpay-protestar');
      if (gpayProtestarBtn) {
        gpayProtestarBtn.addEventListener('click', async function() {
          var index = parseInt(this.dataset.idx, 10);
          budget.parcelas[index].status = 'Protesto';
          await BudgetDB.save(budget);
          renderGInstallments();
          if (onSavedCallback) onSavedCallback(budget);
          showToast('Parcela protestada com sucesso!', 'success');
        });
      }

      var gpayCancelProtestoBtn = col.querySelector('.btn-gpay-cancelar-protesto');
      if (gpayCancelProtestoBtn) {
        gpayCancelProtestoBtn.addEventListener('click', async function(e) {
          e.preventDefault();
          var index = parseInt(this.dataset.idx, 10);
          delete budget.parcelas[index].status;
          await BudgetDB.save(budget);
          renderGInstallments();
          if (onSavedCallback) onSavedCallback(budget);
          showToast('Protesto cancelado com sucesso!', 'success');
        });
      }
      
      wrapper.appendChild(col);
    });
    
    updateGPayFormVisibility();
    
    wrapper.querySelectorAll('.gpay-select-to-pay').forEach(function(chk) {
      chk.addEventListener('change', updateGPayFormVisibility);
    });
  }
  
  function updateGPayFormVisibility() {
    var selected = document.querySelectorAll('.gpay-select-to-pay:checked');
    var formCard = document.getElementById('gPayFormCard');
    if (selected.length > 0) {
      formCard.classList.remove('d-none');
      document.getElementById('gPaymentDateInput').value = todayISO();
    } else {
      formCard.classList.add('d-none');
    }
  }
  
  var btnConfirm = document.getElementById('btnGPayConfirm');
  btnConfirm.replaceWith(btnConfirm.cloneNode(true));
  btnConfirm = document.getElementById('btnGPayConfirm');
  
  btnConfirm.addEventListener('click', async function() {
    var selected = document.querySelectorAll('.gpay-select-to-pay:checked');
    if (selected.length === 0) return;
    
    var method = document.getElementById('gPaymentMethodSelect').value;
    var date = document.getElementById('gPaymentDateInput').value || todayISO();
    
    selected.forEach(function(chk) {
      var idx = parseInt(chk.dataset.idx, 10);
      budget.parcelas[idx].paid = true;
      budget.parcelas[idx].paymentMethod = method;
      budget.parcelas[idx].paymentDate = date;
    });
    
    var allPaid = budget.parcelas.every(function(x) { return x.paid; });
    if (allPaid) {
      budget.status = 'Pago';
      if (budget.extras) budget.extras.status = 'Pago';
    }
    
    await BudgetDB.save(budget);
    
    var status = budget.status;
    var statusBadge = status !== 'Aberto' ? '<span class="badge-status status-' + status.toLowerCase() + '">' + status + '</span>' : '';
    document.getElementById('gPayModalStatus').innerHTML = statusBadge;
    
    renderGInstallments();
    if (onSavedCallback) onSavedCallback(budget);
    showToast('Pagamento registrado com sucesso!', 'success');
  });
  
  renderGInstallments();
  var myModal = new bootstrap.Modal(modalEl);
  myModal.show();
}

/* Registro de Service Worker para PWA */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('./sw.js')
      .then(function(reg) {
        console.log('Service Worker registrado com sucesso:', reg.scope);
      })
      .catch(function(err) {
        console.warn('Erro ao registrar o Service Worker:', err);
      });
  });
}

