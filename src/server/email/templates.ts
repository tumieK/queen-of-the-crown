import "server-only";
import { formatZAR } from "@/lib/money";
import { ORDER_STATUS_LABELS, PROVINCE_LABELS } from "@/lib/constants";
import type { OrderStatus, Province } from "@prisma/client";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#faf6f1;font-family:Helvetica,Arial,sans-serif;color:#1c1719">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #eadfce">
  <tr><td style="background:#140f12;padding:28px;text-align:center;color:#d9bb84;font-family:Georgia,serif;font-size:24px;letter-spacing:4px">QUEEN OF THE CROWN</td></tr>
  <tr><td style="padding:32px"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:0 0 16px">${esc(title)}</h1>${body}</td></tr>
  <tr><td style="padding:20px;text-align:center;font-size:12px;color:#7a6e68;border-top:1px solid #eadfce">Queen of the Crown · Luxury hair, South Africa</td></tr>
  </table></td></tr></table></body></html>`;
}

interface OrderEmailData {
  reference: string;
  customerName: string;
  items: { productName: string; variantLabel: string; quantity: number; lineTotalCents: number }[];
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  addressLine1: string;
  addressLine2: string | null;
  suburb: string;
  city: string;
  province: Province;
  postalCode: string;
}

function itemsTable(o: OrderEmailData): string {
  const rows = o.items
    .map((i) => `<tr><td style="padding:8px 0;border-bottom:1px solid #f0e8dc">${esc(i.productName)}<br><span style="color:#7a6e68;font-size:13px">${esc(i.variantLabel)} × ${i.quantity}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid #f0e8dc">${formatZAR(i.lineTotalCents)}</td></tr>`)
    .join("");
  return `<table width="100%" style="font-size:14px">${rows}
  <tr><td style="padding-top:12px">Subtotal</td><td align="right" style="padding-top:12px">${formatZAR(o.subtotalCents)}</td></tr>
  <tr><td>Delivery</td><td align="right">${o.deliveryFeeCents ? formatZAR(o.deliveryFeeCents) : "Free"}</td></tr>
  <tr><td style="font-weight:bold;padding-top:8px">Order total</td><td align="right" style="font-weight:bold;padding-top:8px">${formatZAR(o.totalCents)}</td></tr></table>`;
}

export function orderConfirmationEmail(o: OrderEmailData, links: { view: string; track: string }, instructions?: string | null) {
  const body = `<p>Dear ${esc(o.customerName)},</p>
  <p>Thank you for your order request. Your order reference is <strong>${esc(o.reference)}</strong>.</p>
  <p style="background:#fbf3e6;border-left:3px solid #c6a26b;padding:12px">
  <strong>No payment has been taken.</strong> Our team will contact you to confirm availability, delivery and payment arrangements before your order is processed.</p>
  ${instructions ? `<p>${esc(instructions)}</p>` : ""}
  ${itemsTable(o)}
  <p style="margin-top:20px"><strong>Delivery address</strong><br>${esc(o.addressLine1)}${o.addressLine2 ? `<br>${esc(o.addressLine2)}` : ""}<br>${esc(o.suburb)}, ${esc(o.city)}<br>${PROVINCE_LABELS[o.province]}, ${esc(o.postalCode)}</p>
  <p><a href="${links.view}" style="display:inline-block;background:#140f12;color:#f3e2c2;padding:12px 24px;text-decoration:none">View your order</a></p>
  <p style="font-size:13px;color:#7a6e68">You can also track your order at ${links.track} using your reference and email address.</p>`;
  const text = `Thank you for your order request, ${o.customerName}.
Order reference: ${o.reference}
NO PAYMENT HAS BEEN TAKEN. We will contact you to confirm availability, delivery and payment.
${o.items.map((i) => `- ${i.productName} (${i.variantLabel}) x${i.quantity}: ${formatZAR(i.lineTotalCents)}`).join("\n")}
Total: ${formatZAR(o.totalCents)}
View your order: ${links.view}
Track: ${links.track}`;
  return { subject: `Order request received — ${o.reference}`, html: layout("We've received your order", body), text };
}

export function adminNewOrderEmail(o: OrderEmailData & { customerEmail: string; customerPhone: string }, adminUrl: string) {
  const body = `<p>A new order request has been submitted.</p>
  <p><strong>${esc(o.reference)}</strong> — ${formatZAR(o.totalCents)}<br>${esc(o.customerName)} · ${esc(o.customerPhone)} · ${esc(o.customerEmail)}</p>
  ${itemsTable(o)}
  <p><a href="${adminUrl}" style="display:inline-block;background:#140f12;color:#f3e2c2;padding:12px 24px;text-decoration:none">Open in dashboard</a></p>`;
  return { subject: `New order ${o.reference} — ${formatZAR(o.totalCents)}`, html: layout("New order request", body), text: `New order ${o.reference} (${formatZAR(o.totalCents)}). Open: ${adminUrl}` };
}

export function orderStatusEmail(name: string, reference: string, status: OrderStatus, trackUrl: string, note?: string | null, tracking?: { courier?: string | null; number?: string | null }) {
  const label = ORDER_STATUS_LABELS[status];
  const trackingLine = tracking?.number ? `<p>Courier: ${esc(tracking.courier ?? "")} — tracking number <strong>${esc(tracking.number)}</strong></p>` : "";
  const body = `<p>Dear ${esc(name)},</p><p>Your order <strong>${esc(reference)}</strong> is now: <strong>${label}</strong>.</p>${note ? `<p>${esc(note)}</p>` : ""}${trackingLine}
  <p><a href="${trackUrl}" style="display:inline-block;background:#140f12;color:#f3e2c2;padding:12px 24px;text-decoration:none">Track your order</a></p>`;
  return { subject: `Your order ${reference} is ${label.toLowerCase()}`, html: layout(`Order ${label}`, body), text: `Your order ${reference} is now ${label}. ${note ?? ""}\nTrack: ${trackUrl}` };
}

export function passwordResetEmail(name: string, url: string) {
  const body = `<p>Hi ${esc(name)},</p><p>We received a request to reset your password. This link expires in 30 minutes and can only be used once.</p>
  <p><a href="${url}" style="display:inline-block;background:#140f12;color:#f3e2c2;padding:12px 24px;text-decoration:none">Reset password</a></p>
  <p style="font-size:13px;color:#7a6e68">If you did not request this, you can safely ignore this email.</p>`;
  return { subject: "Reset your Queen of the Crown password", html: layout("Reset your password", body), text: `Reset your password (expires in 30 minutes): ${url}` };
}

export function verifyEmailEmail(name: string, url: string) {
  const body = `<p>Welcome, ${esc(name)} 👑</p><p>Please confirm your email address to finish setting up your account.</p>
  <p><a href="${url}" style="display:inline-block;background:#140f12;color:#f3e2c2;padding:12px 24px;text-decoration:none">Verify email</a></p>`;
  return { subject: "Confirm your email — Queen of the Crown", html: layout("Confirm your email", body), text: `Verify your email: ${url}` };
}

export function lowStockEmail(items: { name: string; sku: string; available: number }[], adminUrl: string) {
  const rows = items.map((i) => `<li>${esc(i.name)} (${esc(i.sku)}): <strong>${i.available}</strong> available</li>`).join("");
  return {
    subject: `Low stock alert — ${items.length} item${items.length === 1 ? "" : "s"}`,
    html: layout("Low stock alert", `<ul>${rows}</ul><p><a href="${adminUrl}">Manage inventory</a></p>`),
    text: items.map((i) => `${i.name} (${i.sku}): ${i.available} available`).join("\n") + `\n${adminUrl}`,
  };
}
