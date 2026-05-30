const CHF = new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF' });
const CATEGORIES = ['Kleider', 'Accessoires', 'Schmuck', 'Krimskrams'];
const STORAGE_KEY = 'flohmarktKasseDataV1';

let state = loadState();

const $ = (id) => document.getElementById(id);
const els = {
  cashBalance: $('cashBalance'), dailyRevenue: $('dailyRevenue'), salesCount: $('salesCount'), avgSale: $('avgSale'),
  categoryCards: $('categoryCards'), saleForm: $('saleForm'), editSaleId: $('editSaleId'), amount: $('amount'),
  category: $('category'), description: $('description'), saveSaleBtn: $('saveSaleBtn'), startCash: $('startCash'),
  saveStartCash: $('saveStartCash'), depositAmount: $('depositAmount'), addDeposit: $('addDeposit'),
  withdrawAmount: $('withdrawAmount'), addWithdraw: $('addWithdraw'), actualCash: $('actualCash'), cashDifference: $('cashDifference'),
  statistics: $('statistics'), salesList: $('salesList'), salesListHint: $('salesListHint'), stickyAdd: $('stickyAdd'),
  exportCsvBtn: $('exportCsvBtn'), downloadJsonBtn: $('downloadJsonBtn'), exportJsonBtn: $('exportJsonBtn'), importJson: $('importJson'), resetBtn: $('resetBtn')
};

function loadState() {
  const fallback = { startCash: 0, sales: [], deposits: [], withdrawals: [], actualCash: '' };
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) }; }
  catch { return fallback; }
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function money(value) { return CHF.format(Number(value || 0)); }
function num(value) { return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
function totalSales() { return num(state.sales.reduce((sum, s) => sum + Number(s.amount), 0)); }
function totalDeposits() { return num(state.deposits.reduce((sum, d) => sum + Number(d.amount), 0)); }
function totalWithdrawals() { return num(state.withdrawals.reduce((sum, w) => sum + Number(w.amount), 0)); }
function cashBalance() { return num(Number(state.startCash) + totalSales() + totalDeposits() - totalWithdrawals()); }

function render() {
  const revenue = totalSales();
  const count = state.sales.length;
  const avg = count ? revenue / count : 0;
  els.cashBalance.textContent = money(cashBalance());
  els.dailyRevenue.textContent = money(revenue);
  els.salesCount.textContent = count;
  els.avgSale.textContent = money(avg);
  els.startCash.value = state.startCash || '';
  els.actualCash.value = state.actualCash ?? '';
  renderCategories();
  renderStats();
  renderSales();
  renderDifference();
  saveState();
}

function categorySummary(category) {
  const items = state.sales.filter(s => s.category === category);
  return { amount: num(items.reduce((sum, s) => sum + Number(s.amount), 0)), count: items.length };
}
function renderCategories() {
  els.categoryCards.innerHTML = CATEGORIES.map(cat => {
    const s = categorySummary(cat);
    return `<div class="category-card cat-${cat}"><b>${cat}</b><strong>${money(s.amount)}</strong><small>${s.count} Verkäufe</small></div>`;
  }).join('');
}
function renderStats() {
  const amounts = state.sales.map(s => Number(s.amount));
  const max = amounts.length ? Math.max(...amounts) : 0;
  const min = amounts.length ? Math.min(...amounts) : 0;
  const rows = [
    ['Soll-Kassenbestand', money(cashBalance())],
    ['Höchster Verkauf', money(max)],
    ['Niedrigster Verkauf', money(min)],
    ['Durchschnittlicher Verkauf', money(amounts.length ? totalSales() / amounts.length : 0)],
    ['Einlagen total', money(totalDeposits())],
    ['Entnahmen total', money(totalWithdrawals())],
    ...CATEGORIES.map(cat => {
      const s = categorySummary(cat); return [`${cat}: Umsatz / Anzahl`, `${money(s.amount)} · ${s.count}`];
    })
  ];
  els.statistics.innerHTML = rows.map(([a,b]) => `<div class="stat-row"><span>${a}</span><strong>${b}</strong></div>`).join('');
}
function renderSales() {
  els.salesListHint.textContent = `${state.sales.length} Einträge`;
  if (!state.sales.length) { els.salesList.innerHTML = '<div class="stat-row"><span>Noch keine Verkäufe erfasst.</span></div>'; return; }
  els.salesList.innerHTML = [...state.sales].reverse().map(s => `
    <div class="sale-item">
      <div class="sale-left">
        <strong>${money(s.amount)} <span class="badge cat-${s.category}">${s.category}</span></strong>
        <small>${new Date(s.time).toLocaleTimeString('de-CH', {hour:'2-digit', minute:'2-digit'})}${s.description ? ' · ' + escapeHtml(s.description) : ''}</small>
      </div>
      <div class="sale-actions">
        <button onclick="editSale('${s.id}')">✎</button>
        <button class="delete" onclick="deleteSale('${s.id}')">×</button>
      </div>
    </div>`).join('');
}
function renderDifference() {
  const actual = Number(state.actualCash || 0);
  const diff = num(actual - cashBalance());
  els.cashDifference.textContent = `Differenz: ${money(diff)}`;
  els.cashDifference.className = 'difference ' + (diff > 0 ? 'positive' : diff < 0 ? 'negative' : 'neutral');
}
function escapeHtml(text) { return String(text).replace(/[&<>'"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m])); }

els.saleForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = num(els.amount.value);
  if (amount <= 0) return alert('Bitte einen Betrag grösser als 0 eingeben.');
  const payload = { amount, category: els.category.value, description: els.description.value.trim() };
  const editId = els.editSaleId.value;
  if (editId) {
    state.sales = state.sales.map(s => s.id === editId ? { ...s, ...payload } : s);
    els.saveSaleBtn.textContent = 'Verkauf hinzufügen';
  } else {
    state.sales.push({ id: uid(), time: new Date().toISOString(), ...payload });
  }
  els.saleForm.reset(); els.editSaleId.value = ''; render();
});

document.querySelectorAll('[data-add]').forEach(btn => btn.addEventListener('click', () => {
  els.amount.value = num(Number(els.amount.value || 0) + Number(btn.dataset.add));
  els.amount.focus();
}));

window.editSale = (id) => {
  const s = state.sales.find(x => x.id === id); if (!s) return;
  els.editSaleId.value = s.id; els.amount.value = s.amount; els.category.value = s.category; els.description.value = s.description || '';
  els.saveSaleBtn.textContent = 'Änderung speichern'; els.amount.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
window.deleteSale = (id) => {
  if (!confirm('Diesen Verkauf wirklich löschen?')) return;
  state.sales = state.sales.filter(s => s.id !== id); render();
};

els.saveStartCash.addEventListener('click', () => { state.startCash = num(els.startCash.value); render(); });
els.addDeposit.addEventListener('click', () => addCashMovement('deposits', els.depositAmount));
els.addWithdraw.addEventListener('click', () => addCashMovement('withdrawals', els.withdrawAmount));
function addCashMovement(type, input) {
  const amount = num(input.value); if (amount <= 0) return alert('Bitte einen Betrag grösser als 0 eingeben.');
  state[type].push({ id: uid(), amount, time: new Date().toISOString() }); input.value = ''; render();
}
els.actualCash.addEventListener('input', () => { state.actualCash = els.actualCash.value; renderDifference(); saveState(); });
els.stickyAdd.addEventListener('click', () => els.amount.scrollIntoView({ behavior: 'smooth', block: 'center' }));

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
els.exportCsvBtn.addEventListener('click', () => {
  const header = 'Zeit,Betrag,Kategorie,Beschreibung\n';
  const rows = state.sales.map(s => [s.time, s.amount, s.category, `"${String(s.description || '').replaceAll('"','""')}"`].join(',')).join('\n');
  download('flohmarkt-verkaeufe.csv', header + rows, 'text/csv;charset=utf-8');
});
function exportJson() { download('flohmarkt-kasse-backup.json', JSON.stringify(state, null, 2), 'application/json'); }
els.downloadJsonBtn.addEventListener('click', exportJson); els.exportJsonBtn.addEventListener('click', exportJson);
els.importJson.addEventListener('change', async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try { state = { ...loadState(), ...JSON.parse(await file.text()) }; render(); alert('Backup importiert.'); }
  catch { alert('JSON konnte nicht importiert werden.'); }
});
els.resetBtn.addEventListener('click', () => {
  if (!confirm('Wirklich alle Daten löschen?')) return;
  if (!confirm('Sicher? Diese Aktion kann nicht rückgängig gemacht werden.')) return;
  localStorage.removeItem(STORAGE_KEY); state = loadState(); render();
});

render();
