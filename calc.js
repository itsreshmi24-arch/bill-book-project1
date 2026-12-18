// All money is stored in paise (integers) so there are no rounding errors.
// 1 rupee = 100 paise.

function toPaise(rupees) {
  return Math.round(Number(rupees || 0) * 100);
}

function formatINR(paise) {
  const rupees = paise / 100;
  return "₹" + rupees.toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

// items: [{ name, price (rupees), qty }]
// discount: { type: "percent" | "flat", value: number }
// taxPercent: number (e.g. 5 for 5% GST), applied AFTER discount
function calculateBill(items, discount, taxPercent) {
  const lines = items.map((it) => {
    const amount = toPaise(it.price) * Number(it.qty || 0);
    return { name: it.name, qty: Number(it.qty || 0), price: toPaise(it.price), amount };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0);

  let discountAmount = 0;
  if (discount && discount.value > 0) {
    discountAmount =
      discount.type === "percent"
        ? Math.round((subtotal * discount.value) / 100)
        : toPaise(discount.value);
  }
  discountAmount = Math.min(discountAmount, subtotal);

  const afterDiscount = subtotal - discountAmount;
  const tax = Math.round((afterDiscount * Number(taxPercent || 0)) / 100);
  const total = afterDiscount + tax;

  return { lines, subtotal, discountAmount, afterDiscount, tax, total };
}

// A UPI ID looks like name@bank (letters, digits, dot, dash, underscore).
function isValidUpiId(id) {
  return /^[A-Za-z0-9._-]{2,}@[A-Za-z0-9.-]{2,}$/.test(String(id || "").trim());
}

// Builds the payment link that UPI apps understand. The QR code holds this text.
// totalPaise: amount in paise (integer). Returns "" if it can't make a valid link.
function buildUpiLink(upiId, shopName, totalPaise, note) {
  if (!isValidUpiId(upiId) || !(totalPaise > 0)) return "";
  const amount = (totalPaise / 100).toFixed(2);
  const parts = [
    "pa=" + encodeURIComponent(upiId.trim()).replace(/%40/g, "@"),
    "pn=" + encodeURIComponent((shopName || "").trim() || "Shop"),
    "am=" + amount,
    "cu=INR",
  ];
  if (note) parts.push("tn=" + encodeURIComponent(note));
  return "upi://pay?" + parts.join("&");
}

// bills: [{ no, date: "YYYY-MM-DD", total (paise), ... }]
// Returns days newest first. Each day has its total and its bills (newest first).
function groupByDay(bills) {
  const map = {};
  bills.forEach((b) => {
    if (!map[b.date]) map[b.date] = { date: b.date, total: 0, bills: [] };
    map[b.date].total += b.total;
    map[b.date].bills.push(b);
  });
  const days = Object.values(map);
  days.forEach((d) => d.bills.sort((a, b) => b.no - a.no));
  return days.sort((a, b) => (a.date < b.date ? 1 : -1));
}

if (typeof module !== "undefined") {
  module.exports = { toPaise, formatINR, calculateBill, groupByDay, isValidUpiId, buildUpiLink };
}
