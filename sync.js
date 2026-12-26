// Sync with the Google Sheet: automatic and by button
let syncNote = '', timer = null, busy = false, again = false;
function cloudPush() { clearTimeout(timer); timer = setTimeout(() => sync(false), 4000); }
async function sync(manual) {
  if (!db.url || !db.key) { if (manual) alert(t('Url') + ' + ' + t('Key') + '?'); return; }
  if (!navigator.onLine) { if (manual) alert('📴'); return; }
  if (busy) { again = true; return; }
  busy = true;
  const data = {}, sent = db.deleted.slice(), bills = {};
  Object.keys(F).forEach(k => data[k] = db[k].map(r => {
    const o = { ...r };
    if (o.ProductID && k !== 'Products') o.ProductName = nameOf('ProductID', o.ProductID);
    if (o.CustomerID && k !== 'Customers') o.CustomerName = nameOf('CustomerID', o.CustomerID);
    if (o.SupplierID && k !== 'Suppliers') o.SupplierName = nameOf('SupplierID', o.SupplierID);
    if (k === 'Products') o.StockQty = stock(r);
    if (k === 'Customers') o.Balance = owes(r);
    if (k === 'Suppliers') o.Balance = owed(r);
    return o;
  }));
  data.Sales.forEach(x => {
    const b = bills[x.BillNo] ||= { BillID: x.SaleID, Date: x.Date, BillNo: x.BillNo, CustomerName: x.CustomerName || 'Walk-in',
      TotalItems: 0, SubTotal: 0, Discount: 0, VAT: 0, GrandTotal: 0, PaymentMode: x.PaymentMode, Status: 'Completed' };
    b.TotalItems += +x.Quantity; b.SubTotal += x.Total - x.VAT; b.Discount += +x.Discount || 0; b.VAT += x.VAT; b.GrandTotal += x.Total;
  });
  data.Bills = Object.values(bills);
  try {
    const res = await fetch(db.url, { method: 'POST', body: JSON.stringify({ key: db.key, data, deleted: sent }) });
    const msg = await res.text();
    if (msg !== 'ok') throw new Error(msg.slice(0, 200));
    db.deleted = db.deleted.filter(d => !sent.includes(d));
    localStorage.setItem('shop', JSON.stringify(db));
    syncNote = '✅ ' + new Date().toLocaleTimeString();
    if (manual) alert(syncNote);
  } catch (e) {
    syncNote = '⚠️';
    if (manual) alert(e.message);
  }
  busy = false;
  if (again) { again = false; cloudPush(); }
}
addEventListener('online', cloudPush);
addEventListener('load', cloudPush);

// ---------- Update the same backup file ----------
function handleStore(value) {
  return new Promise((done, fail) => {
    const open = indexedDB.open('backup', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('h');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const store = open.result.transaction('h', 'readwrite').objectStore('h');
      const req = value ? store.put(value, 'file') : store.get('file');
      req.onsuccess = () => done(req.result);
      req.onerror = () => fail(req.error);
    };
  });
}
async function updateBackup() {
  if (!window.showSaveFilePicker) {
    alert('This browser cannot overwrite a file. A new copy will be downloaded.');
    return backup();
  }
  try {
    let file = await handleStore();
    if (file && await file.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
    if (!file) {
      file = await showSaveFilePicker({ suggestedName: 'shop-backup.json' });
      await handleStore(file);
    }
    const out = await file.createWritable();
    await out.write(JSON.stringify(db));
    await out.close();
    alert('✅ ' + file.name);
  } catch (e) { alert(e.message); }
}
