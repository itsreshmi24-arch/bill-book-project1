// Run with: node test-calc.js
// Each case is worked out by hand first, then compared with the code.
const { calculateBill, groupByDay, isValidUpiId, buildUpiLink } = require("./calc.js");
let failed = 0;

function check(label, bill, expected) {
  const ok = Object.keys(expected).every((k) => bill[k] === expected[k]);
  console.log((ok ? "PASS " : "FAIL ") + label + (ok ? "" : "  got " + JSON.stringify(bill)));
  if (!ok) failed++;
}

// 1. Brief's example: Rice 2 kg ₹120 + Oil 1 L ₹165 = ₹285
check("plain bill", calculateBill(
  [{ name: "Rice 2 kg", price: 120, qty: 1 }, { name: "Oil 1 L", price: 165, qty: 1 }],
  { type: "percent", value: 0 }, 0),
  { subtotal: 28500, total: 28500 });

// 2. 3 x ₹40 = 120, 10% off = 12 -> 108
check("10% discount", calculateBill(
  [{ price: 40, qty: 3 }], { type: "percent", value: 10 }, 0),
  { subtotal: 12000, discountAmount: 1200, total: 10800 });

// 3. ₹500 - ₹50 flat = 450, +5% GST = 22.50 -> 472.50
check("flat discount + 5% GST", calculateBill(
  [{ price: 250, qty: 2 }], { type: "flat", value: 50 }, 5),
  { afterDiscount: 45000, tax: 2250, total: 47250 });

// 4. Decimal prices: 19.99 x 3 = 59.97
check("decimal price", calculateBill(
  [{ price: 19.99, qty: 3 }], { type: "percent", value: 0 }, 0),
  { subtotal: 5997, total: 5997 });

// 5. Discount can never exceed the subtotal
check("discount capped", calculateBill(
  [{ price: 100, qty: 1 }], { type: "flat", value: 999 }, 18),
  { discountAmount: 10000, total: 0 });

// 6. Empty bill
check("empty bill", calculateBill([], { type: "percent", value: 0 }, 0), { total: 0 });

// 7. Daily totals: 22950 + 14700 = 37650 on 18 Dec, newest bill first
const days = groupByDay([
  { no: 1, date: "2026-12-17", total: 28500 },
  { no: 2, date: "2026-12-18", total: 22950 },
  { no: 3, date: "2026-12-18", total: 14700 },
]);
const daysOk = days.length === 2 && days[0].date === "2026-12-18" &&
  days[0].total === 37650 && days[0].bills[0].no === 3 && days[1].total === 28500;
console.log((daysOk ? "PASS " : "FAIL ") + "daily totals");
if (!daysOk) failed++;

// 8. UPI link carries the exact total, always with 2 decimals
const link1 = buildUpiLink("test@upi", "Sharma Stores", 50085, "Bill #4");
const link1Ok = link1 === "upi://pay?pa=test@upi&pn=Sharma%20Stores&am=500.85&cu=INR&tn=Bill%20%234";
console.log((link1Ok ? "PASS " : "FAIL ") + "upi link " + (link1Ok ? "" : "got " + link1));
if (!link1Ok) failed++;

const link2Ok = buildUpiLink("test@upi", "", 28500).includes("am=285.00&") &&
  buildUpiLink("test@upi", "", 28500).includes("pn=Shop");
console.log((link2Ok ? "PASS " : "FAIL ") + "upi link whole rupees + default name");
if (!link2Ok) failed++;

// 9. Bad UPI ID or zero total gives no link
const badOk = buildUpiLink("not a upi id", "X", 1000) === "" &&
  buildUpiLink("test@upi", "X", 0) === "" &&
  isValidUpiId("name.1@okbank") && !isValidUpiId("name@") && !isValidUpiId("");
console.log((badOk ? "PASS " : "FAIL ") + "upi validation");
if (!badOk) failed++;

console.log(failed ? `\n${failed} test(s) failed` : "\nAll tests passed");
process.exit(failed ? 1 : 0);
