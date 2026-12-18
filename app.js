const $ = (id) => document.getElementById(id);
const DRAFT_KEY = "billbook.draft.v1";
const SHOP_KEY = "billbook.shop.v1";
const CATALOG_KEY = "billbook.catalog.v1";
const BILLS_KEY = "billbook.bills.v1";
const COUNTER_KEY = "billbook.counter.v1";

let items = [{ name: "", price: "", qty: 1 }];
let catalog = []; // [{ name, price }]
let bills = [];   // saved bills
let counter = 1;  // number of the bill being made now

const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

/* ---------- Shop profile ---------- */
function saveShop() {
  write(SHOP_KEY, {
    name: $("shopName").value,
    phone: $("shopPhone").value,
    address: $("shopAddress").value,
    upi: $("shopUpi").value.trim(),
  });
  renderHeader();
}

function loadShop() {
  const s = read(SHOP_KEY);
  if (!s) return;
  $("shopName").value = s.name || "";
  $("shopPhone").value = s.phone || "";
  $("shopAddress").value = s.address || "";
  $("shopUpi").value = s.upi || "";
}

function renderHeader() {
  $("shopTitle").textContent = $("shopName").value.trim() || "Bill Book";
  const bits = [$("shopPhone").value.trim(), $("shopAddress").value.trim()].filter(Boolean);
  $("shopSub").textContent = bits.join(" · ");
}

/* ---------- Saved items (catalog) ---------- */
function saveCatalog() { write(CATALOG_KEY, catalog); }

function renderCatalog() {
  $("catalogCount").textContent = catalog.length;
  const box = $("catalog");
  box.innerHTML = "";
  if (!catalog.length) {
    box.innerHTML = '<div class="empty">No saved items yet. Add your first one below.</div>';
  }
  catalog.forEach((it, i) => {
    const row = document.createElement("div");
    row.className = "crow";
    row.innerHTML = `
      <input value="${esc(it.name)}" aria-label="Item name">
      <input type="number" min="0" step="any" inputmode="decimal" value="${esc(it.price)}" aria-label="Price">
      <button class="del" aria-label="Delete saved item">✕</button>`;
    const [name, price, del] = row.children;
    name.oninput = () => { catalog[i].name = name.value; saveCatalog(); renderPicker(); };
    price.oninput = () => { catalog[i].price = price.value; saveCatalog(); };
    del.onclick = () => { catalog.splice(i, 1); saveCatalog(); renderCatalog(); };
    box.appendChild(row);
  });
  renderPicker();
}

function renderPicker() {
  const sel = $("pickSaved");
  sel.innerHTML = "";
  const first = document.createElement("option");
  first.value = "";
  first.textContent = catalog.length ? "Choose a saved item…" : "No saved items yet";
  sel.appendChild(first);
  catalog.forEach((it, i) => {
    const o = document.createElement("option");
    o.value = String(i);
    o.textContent = `${it.name || "(unnamed)"} · ₹${it.price || 0}`;
    sel.appendChild(o);
  });
}

$("saveItem").onclick = () => {
  const name = $("newItemName").value.trim();
  const price = $("newItemPrice").value;
  if (!name || price === "" || Number(price) < 0) {
    alert("Please enter an item name and a price.");
    return;
  }
  catalog.push({ name, price });
  saveCatalog();
  $("newItemName").value = "";
  $("newItemPrice").value = "";
  renderCatalog();
};

$("pickSaved").onchange = () => {
  const i = $("pickSaved").value;
  if (i === "") return;
  const saved = catalog[Number(i)];
  const blank = items.length === 1 && !items[0].name && !items[0].price;
  const line = { name: saved.name, price: saved.price, qty: 1 };
  if (blank) items = [line]; else items.push(line);
  $("pickSaved").value = "";
  renderItems();
  update();
};

/* ---------- Bill ---------- */
function saveDraft() {
  write(DRAFT_KEY, {
    items,
    discountValue: $("discountValue").value,
    discountType: $("discountType").value,
    taxPercent: $("taxPercent").value,
  });
}

function loadDraft() {
  const d = read(DRAFT_KEY);
  if (!d) return;
  items = d.items && d.items.length ? d.items : items;
  $("discountValue").value = d.discountValue ?? 0;
  $("discountType").value = d.discountType || "percent";
  $("taxPercent").value = d.taxPercent ?? 0;
}

function renderItems() {
  const box = $("items");
  box.innerHTML = "";
  items.forEach((it, i) => {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `
      <input placeholder="Item name" value="${esc(it.name)}">
      <input type="number" min="0" step="any" inputmode="decimal" placeholder="0" value="${esc(it.price)}">
      <input type="number" min="0" step="any" inputmode="decimal" value="${esc(it.qty)}">
      <button class="del" aria-label="Remove item">✕</button>`;
    const [name, price, qty, del] = row.children;
    name.oninput = () => { items[i].name = name.value; update(); };
    price.oninput = () => { items[i].price = price.value; update(); };
    qty.oninput = () => { items[i].qty = qty.value; update(); };
    del.onclick = () => {
      items.splice(i, 1);
      if (!items.length) items.push({ name: "", price: "", qty: 1 });
      renderItems(); update();
    };
    box.appendChild(row);
  });
}

function update() {
  const bill = calculateBill(
    items,
    { type: $("discountType").value, value: Number($("discountValue").value) },
    Number($("taxPercent").value)
  );
  const f = formatINR;
  $("summary").innerHTML = `
    <h2>Bill summary</h2>
    <div><span>Subtotal</span><span>${f(bill.subtotal)}</span></div>
    <div><span>Discount</span><span>− ${f(bill.discountAmount)}</span></div>
    <div><span>Tax</span><span>${f(bill.tax)}</span></div>
    <div class="total"><span>Total</span><span>${f(bill.total)}</span></div>`;
  renderQr(bill.total);
  saveDraft();
}

/* ---------- UPI QR code ---------- */
function renderQr(totalPaise) {
  const box = $("qrBox");
  const upi = $("shopUpi").value.trim();
  if (!upi) {
    box.innerHTML = '<div class="empty">Add your UPI ID in <b>Shop profile</b> to show a payment QR code.</div>';
    return;
  }
  if (!isValidUpiId(upi)) {
    box.innerHTML = '<div class="empty">That UPI ID doesn\'t look right. It should look like <b>name@bank</b>.</div>';
    return;
  }
  const link = buildUpiLink(upi, $("shopName").value, totalPaise, "Bill #" + counter);
  if (!link) {
    box.innerHTML = '<div class="empty">Add items to the bill to show the QR code.</div>';
    return;
  }
  const qr = qrcode(0, "M");
  qr.addData(link);
  qr.make();
  box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true }) +
    `<div class="pay">Scan to pay ${formatINR(totalPaise)}</div>
     <div class="hint">${esc(upi)}</div>`;
}

$("addItem").onclick = () => { items.push({ name: "", price: "", qty: 1 }); renderItems(); update(); };
/* ---------- Save bill, new bill, history ---------- */
function dateKey(d) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function prettyDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  const text = new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
  return key === dateKey(new Date()) ? "Today, " + text : text;
}

function timeOf(iso) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

let toastTimer;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
}

function renderBillNo() { $("billNo").textContent = "#" + counter; }

function resetBill() {
  items = [{ name: "", price: "", qty: 1 }];
  $("discountValue").value = 0;
  $("discountType").value = "percent";
  $("taxPercent").value = 0;
  renderItems();
  update();
}

function billHasContent() {
  return items.some((it) => it.name || it.price) ||
    Number($("discountValue").value) > 0 || Number($("taxPercent").value) > 0;
}

$("newBill").onclick = () => {
  if (billHasContent() && !confirm("Discard this bill and start a new one?")) return;
  resetBill();
};

$("saveBill").onclick = () => {
  const used = items.filter((it) => Number(it.price) > 0 && Number(it.qty) > 0);
  if (!used.length) { toast("Add at least one item with a price first."); return; }
  const discount = { type: $("discountType").value, value: Number($("discountValue").value) };
  const taxPercent = Number($("taxPercent").value);
  const c = calculateBill(used, discount, taxPercent);
  const now = new Date();
  bills.push({
    no: counter,
    date: dateKey(now),
    time: now.toISOString(),
    shop: $("shopName").value.trim(),
    lines: c.lines,
    subtotal: c.subtotal,
    discountAmount: c.discountAmount,
    tax: c.tax,
    total: c.total,
  });
  write(BILLS_KEY, bills);
  const savedNo = counter;
  counter += 1;
  write(COUNTER_KEY, counter);
  resetBill();
  renderBillNo();
  renderHistory();
  toast(`Bill #${savedNo} saved: ${formatINR(c.total)}`);
};

/* ---------- Share as image ---------- */
function shopInfo() {
  return {
    name: $("shopName").value.trim(),
    phone: $("shopPhone").value.trim(),
    address: $("shopAddress").value.trim(),
    upi: $("shopUpi").value.trim(),
  };
}

// On a phone this opens the share sheet (WhatsApp etc.). Elsewhere it downloads the picture.
async function shareBillImage(data, filename) {
  try {
    const canvas = drawBillImage(data);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) { toast("Could not make the image. Please try again."); return; }
    const file = new File([blob], filename, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Bill #" + data.no });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return; // you closed the share sheet
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast("Image saved to your Downloads: " + filename);
  } catch (e) {
    toast("Sorry, sharing failed. Please try again.");
  }
}

$("shareBill").onclick = () => {
  const used = items.filter((it) => Number(it.price) > 0 && Number(it.qty) > 0);
  if (!used.length) { toast("Add at least one item with a price first."); return; }
  const c = calculateBill(
    used,
    { type: $("discountType").value, value: Number($("discountValue").value) },
    Number($("taxPercent").value)
  );
  shareBillImage({
    shop: shopInfo(), no: counter, time: new Date().toISOString(), lines: c.lines,
    subtotal: c.subtotal, discountAmount: c.discountAmount, tax: c.tax, total: c.total,
  }, `bill-${counter}.png`);
};

function renderHistory() {
  const days = groupByDay(bills);
  const today = days.find((d) => d.date === dateKey(new Date()));
  const n = today ? today.bills.length : 0;
  $("todayTotal").textContent = formatINR(today ? today.total : 0);
  $("todayCount").textContent = n + (n === 1 ? " bill" : " bills");

  const box = $("history");
  box.innerHTML = "";
  if (!days.length) {
    box.innerHTML = '<div class="empty">No saved bills yet. Make a bill and press Save bill.</div>';
    return;
  }
  days.forEach((day) => {
    const head = document.createElement("div");
    head.className = "day";
    head.innerHTML = `<span>${esc(prettyDate(day.date))}</span><span>${formatINR(day.total)}</span>`;
    box.appendChild(head);

    day.bills.forEach((b) => {
      const lines = b.lines
        .map((l) => `<div class="bl"><span>${esc(l.name || "Item")} × ${esc(l.qty)}</span><span>${formatINR(l.amount)}</span></div>`)
        .join("");
      const d = document.createElement("details");
      d.className = "bill";
      d.innerHTML = `
        <summary><span>#${b.no} · ${esc(timeOf(b.time))}</span><b>${formatINR(b.total)}</b></summary>
        ${lines}
        <div class="bl"><span>Subtotal</span><span>${formatINR(b.subtotal)}</span></div>
        <div class="bl"><span>Discount</span><span>− ${formatINR(b.discountAmount)}</span></div>
        <div class="bl"><span>Tax</span><span>${formatINR(b.tax)}</span></div>
        <div class="btns"><button class="ghost delbill sharebill">Share as image</button><button class="del delbill removebill">Delete bill</button></div>`;
      d.querySelector(".sharebill").onclick = () => shareBillImage({
        shop: shopInfo(), no: b.no, time: b.time, lines: b.lines, subtotal: b.subtotal,
        discountAmount: b.discountAmount, tax: b.tax, total: b.total,
      }, `bill-${b.no}.png`);
      d.querySelector(".removebill").onclick = () => {
        if (!confirm(`Delete bill #${b.no}?`)) return;
        bills = bills.filter((x) => x.no !== b.no);
        write(BILLS_KEY, bills);
        renderHistory();
      };
      box.appendChild(d);
    });
  });
}
["discountValue", "discountType", "taxPercent"].forEach((id) =>
  $(id).addEventListener("input", update)
);
["shopName", "shopPhone", "shopAddress", "shopUpi"].forEach((id) =>
  $(id).addEventListener("input", () => { saveShop(); update(); })
);

/* ---------- Start ---------- */
loadShop();
catalog = read(CATALOG_KEY) || [];
bills = read(BILLS_KEY) || [];
counter = Math.max(Number(read(COUNTER_KEY)) || 1, bills.reduce((m, b) => Math.max(m, b.no), 0) + 1);
loadDraft();
renderHeader();
renderCatalog();
renderItems();
update();
renderBillNo();
renderHistory();
