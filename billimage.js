// Draws a bill as a picture on a canvas. Used by "Share as image".
// data: { shop: {name, phone, address, upi}, no, time (ISO), lines: [{name, qty, price, amount}],
//         subtotal, discountAmount, tax, total }   (all money in paise)
// createCanvas(w, h) is optional. The browser makes its own; tests pass another one in.
function drawBillImage(data, createCanvas) {
  const W = 720, PAD = 40;
  const BRAND = "#0f766e", INK = "#1f2937", MUTED = "#6b7280", LINE = "#d1d5db";
  const FONT = "'Segoe UI', system-ui, -apple-system, Arial, sans-serif";
  const make = createCanvas || function (w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  };
  const shop = data.shop || {};
  const f = formatINR;
  const link = buildUpiLink(shop.upi, shop.name, data.total, "Bill #" + data.no);
  const sub = [shop.phone, shop.address].filter(Boolean).join(" · ");
  const rows = [["Subtotal", data.subtotal]];
  if (data.discountAmount > 0) rows.push(["Discount", -data.discountAmount]);
  if (data.tax > 0) rows.push(["Tax", data.tax]);

  const QR = 280;
  const tall = 700 + data.lines.length * 44 + (link ? QR + 200 : 0);
  const tmp = make(W, tall);
  const ctx = tmp.getContext("2d");

  function fit(text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + "…").width > maxW) text = text.slice(0, -1);
    return text + "…";
  }
  function hline(y, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 1;
    ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
  }

  // background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, tall);

  // header band
  const headH = sub ? 130 : 100;
  ctx.fillStyle = BRAND;
  ctx.fillRect(0, 0, W, headH);
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `bold 36px ${FONT}`;
  ctx.fillText(fit((shop.name || "").trim() || "Bill Book", W - 2 * PAD), PAD, 62);
  if (sub) {
    ctx.fillStyle = "#d1fae5";
    ctx.font = `20px ${FONT}`;
    ctx.fillText(fit(sub, W - 2 * PAD), PAD, 100);
  }

  // bill number and date
  let y = headH + 50;
  ctx.fillStyle = INK;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText("Bill #" + data.no, PAD, y);
  const when = new Date(data.time).toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
  ctx.textAlign = "right";
  ctx.fillStyle = MUTED;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(when, W - PAD, y);
  ctx.textAlign = "left";
  y += 24;
  hline(y, LINE, 1);
  y += 12;

  // item lines
  data.lines.forEach((l) => {
    ctx.fillStyle = INK;
    ctx.font = `22px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(fit(l.name || "Item", 320), PAD, y + 30);
    ctx.textAlign = "right";
    ctx.fillStyle = MUTED;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`${l.qty} × ${f(l.price)}`, W - PAD - 130, y + 30);
    ctx.fillStyle = INK;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(f(l.amount), W - PAD, y + 30);
    y += 44;
  });
  y += 4;
  hline(y, LINE, 1);
  y += 12;

  // subtotal, discount, tax
  rows.forEach(([label, value]) => {
    ctx.textAlign = "left";
    ctx.fillStyle = MUTED;
    ctx.font = `22px ${FONT}`;
    ctx.fillText(label, PAD, y + 26);
    ctx.textAlign = "right";
    ctx.fillText((value < 0 ? "− " : "") + f(Math.abs(value)), W - PAD, y + 26);
    y += 38;
  });
  y += 6;
  hline(y, INK, 2);
  y += 12;

  // total
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText("Total", PAD, y + 40);
  ctx.textAlign = "right";
  ctx.fillText(f(data.total), W - PAD, y + 40);
  y += 70;

  // UPI QR code
  if (link) {
    const qr = qrcode(0, "M");
    qr.addData(link);
    qr.make();
    const n = qr.getModuleCount();
    const quiet = 2;
    const cell = Math.floor(QR / (n + quiet * 2));
    const size = cell * (n + quiet * 2);
    const x0 = Math.round((W - size) / 2);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x0, y, size, size);
    ctx.fillStyle = "#000000";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(x0 + (c + quiet) * cell, y + (r + quiet) * cell, cell, cell);
      }
    }
    y += size + 36;
    ctx.textAlign = "center";
    ctx.fillStyle = INK;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText("Scan to pay " + f(data.total), W / 2, y);
    y += 30;
    ctx.fillStyle = MUTED;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(shop.upi.trim(), W / 2, y);
    y += 24;
  }

  // footer
  y += 40;
  ctx.textAlign = "center";
  ctx.fillStyle = MUTED;
  ctx.font = `20px ${FONT}`;
  ctx.fillText("Thank you! Visit again.", W / 2, y);
  y += 40;

  // crop to the height we actually used
  const out = make(W, y);
  out.getContext("2d").drawImage(tmp, 0, 0);
  return out;
}

if (typeof module !== "undefined") {
  module.exports = { drawBillImage };
}
