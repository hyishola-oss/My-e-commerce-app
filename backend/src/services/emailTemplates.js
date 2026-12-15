import { env } from '../config/env.js';

const shop = env.SHOP_NAME;
const site = env.allowedOrigins[0];
const BRAND = '#047857';

// Anything that came from a customer (names, addresses, messages) is escaped before it goes into HTML,
// otherwise someone could type <script> or a fake link as their name and have it appear in our emails.
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const naira = (n) => new Intl.NumberFormat('en-NG', {
  style: 'currency', currency: 'NGN', minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2,
}).format(Number(n));

function layout({ preheader, title, body, button, footer }) {
  return `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<span style="display:none;max-height:0;overflow:hidden">${esc(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${BRAND};padding:20px 28px;color:#ffffff;font-size:20px;font-weight:bold">${esc(shop)}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 14px;font-size:22px">${esc(title)}</h1>
${body}
${button ? `<p style="margin:26px 0 4px"><a href="${esc(button.url)}" style="background:${BRAND};color:#ffffff;text-decoration:none;padding:13px 24px;border-radius:10px;font-weight:bold;display:inline-block">${esc(button.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:18px 28px;background:#f8fafc;color:#64748b;font-size:12px;line-height:18px">${footer ?? `You are receiving this because of your activity on ${esc(shop)}.`}</td></tr>
</table></td></tr></table></body></html>`;
}

const p = (html) => `<p style="margin:0 0 12px;font-size:15px;line-height:23px;color:#334155">${html}</p>`;

function orderBlock(order) {
  const rows = order.items.map((i) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;font-size:14px">${esc(i.product_name)} <span style="color:#64748b">× ${i.quantity}</span></td><td align="right" style="padding:8px 0;border-bottom:1px solid #e2e8f0;font-size:14px">${naira(i.line_total)}</td></tr>`).join('');
  const line = (label, value, bold) => `<tr><td style="padding:4px 0;font-size:14px;${bold ? 'font-weight:bold;font-size:16px' : 'color:#475569'}">${label}</td><td align="right" style="padding:4px 0;font-size:14px;${bold ? 'font-weight:bold;font-size:16px' : ''}">${value}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0">${rows}</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${line('Subtotal', naira(order.subtotal))}
${Number(order.discount_amount) > 0 ? line(`Discount${order.coupon_code ? ` (${esc(order.coupon_code)})` : ''}`, `-${naira(order.discount_amount)}`) : ''}
${line('Delivery', Number(order.delivery_fee) === 0 ? 'Free' : naira(order.delivery_fee))}
${line('Total', naira(order.total_amount), true)}</table>
${p(`<b>Delivering to:</b><br>${esc(order.customer_name)}<br>${esc(order.delivery_address)}, ${esc(order.delivery_city)}, ${esc(order.delivery_state)}`)}`;
}

const orderText = (order) => [
  `Order ${order.reference}`,
  ...order.items.map((i) => `- ${i.product_name} x ${i.quantity}: ${naira(i.line_total)}`),
  `Total: ${naira(order.total_amount)}`,
  `Deliver to: ${order.delivery_address}, ${order.delivery_city}, ${order.delivery_state}`,
].join('\n');
const orderUrl = (order) => `${site}/account/orders/${order.id}`;

export function welcomeEmail({ name }) {
  const first = String(name || '').split(' ')[0] || 'there';
  return {
    subject: `Welcome to ${shop}`,
    html: layout({ preheader: 'Your account is ready', title: `Welcome, ${first}!`,
      body: p('Thanks for creating an account. Please confirm your email address using the separate verification email we just sent, then you can log in, save favourites and track your orders.'),
      button: { label: 'Start shopping', url: `${site}/shop` } }),
    text: `Welcome to ${shop}, ${first}!\n\nPlease confirm your email using the verification email we sent, then log in.\n${site}/shop`,
  };
}

export function orderPlacedEmail(order) {
  return {
    subject: `We received your order ${order.reference}`,
    html: layout({ preheader: 'Complete your payment to confirm it', title: 'We received your order',
      body: p(`Thanks for shopping with ${esc(shop)}. Your order <b>${esc(order.reference)}</b> is waiting for payment. It is confirmed as soon as your payment goes through.`) + orderBlock(order),
      button: { label: 'View order', url: orderUrl(order) } }),
    text: `We received your order ${order.reference}. It is waiting for payment.\n\n${orderText(order)}\n\n${orderUrl(order)}`,
  };
}

export function paymentReceivedEmail(order) {
  return {
    subject: `Payment received for order ${order.reference}`,
    html: layout({ preheader: 'Thank you! Your payment was successful', title: 'Payment received',
      body: p(`Thank you! We received your payment for order <b>${esc(order.reference)}</b> and we are getting it ready.`) + orderBlock(order),
      button: { label: 'Track your order', url: orderUrl(order) } }),
    text: `Payment received for order ${order.reference}. Thank you!\n\n${orderText(order)}\n\nTrack it: ${orderUrl(order)}`,
  };
}

const STATUS_COPY = {
  confirmed: ['Order confirmed', 'Good news! We have confirmed your order and are preparing it for dispatch.'],
  shipped: ['Your order has shipped', 'Your order is on its way to you.'],
  out_for_delivery: ['Out for delivery', 'Your order is out for delivery today. Please keep your phone close so the courier can reach you.'],
  delivered: ['Order delivered', 'Your order has been delivered. We hope you love it! You can now leave a review for the items you bought.'],
  cancelled: ['Order cancelled', 'Your order has been cancelled.'],
};
export const statusCopy = (status) => STATUS_COPY[status];

export function orderStatusEmail(order, status) {
  const [title, text] = STATUS_COPY[status];
  const extra = [
    order.tracking_number ? p(`<b>Tracking number:</b> ${esc(order.tracking_number)}${order.carrier ? ` (${esc(order.carrier)})` : ''}`) : '',
    status === 'cancelled' && order.cancelled_reason ? p(`<b>Reason:</b> ${esc(order.cancelled_reason)}`) : '',
    status === 'cancelled' && order.payment_status === 'success' ? p('You already paid for this order, so we will refund you. Refunds usually reach your account within a few working days.') : '',
  ].join('');
  return {
    subject: `${title}: ${order.reference}`,
    html: layout({ preheader: text, title, body: p(`${esc(text)}<br>Order <b>${esc(order.reference)}</b>`) + extra + orderBlock(order), button: { label: 'View order', url: orderUrl(order) } }),
    text: `${title}\n${text}\n\n${orderText(order)}\n\n${orderUrl(order)}`,
  };
}

export function refundNeededEmail(order) {
  return {
    subject: `Payment received for cancelled order ${order.reference}`,
    html: layout({ preheader: 'We will refund you', title: 'We will refund your payment',
      body: p(`Your order <b>${esc(order.reference)}</b> had already been cancelled when your payment arrived. Don't worry: we will refund the full amount. If you have questions, just reply to this email or contact us.`) }),
    text: `Your order ${order.reference} had already been cancelled when your payment arrived. We will refund the full amount.`,
  };
}

export function refundIssuedEmail(order) {
  return {
    subject: `Your refund for order ${order.reference}`,
    html: layout({ preheader: 'Your refund has been issued', title: 'Your refund has been issued',
      body: p(`We have issued a refund of <b>${naira(order.total_amount)}</b> for order <b>${esc(order.reference)}</b>. Depending on your bank it can take a few working days to show in your account.`) }),
    text: `We have issued a refund of ${naira(order.total_amount)} for order ${order.reference}. It can take a few working days to show in your account.`,
  };
}

export function newsletterEmail({ code, unsubscribeUrl }) {
  return {
    subject: code ? `Welcome! Here is your ${shop} discount code` : `You're subscribed to ${shop} updates`,
    html: layout({ preheader: code ? `Use code ${code} at checkout` : 'Thanks for subscribing', title: "You're subscribed!",
      body: p('Thanks for joining our newsletter. You will be the first to hear about new arrivals and special offers.') +
        (code ? `<p style="margin:18px 0;text-align:center"><span style="display:inline-block;border:2px dashed ${BRAND};border-radius:12px;padding:14px 26px;font-size:24px;font-weight:bold;letter-spacing:3px;color:${BRAND}">${esc(code)}</span></p>${p('Enter this code at checkout to claim your discount. Terms of the offer are shown when you apply it.')}` : ''),
      button: { label: 'Start shopping', url: `${site}/shop` },
      footer: `You are receiving this because this email address was used to subscribe to ${esc(shop)} updates. <a href="${esc(unsubscribeUrl)}" style="color:#64748b">Unsubscribe</a>` }),
    text: `You're subscribed to ${shop} updates.${code ? `\n\nYour discount code: ${code}` : ''}\n\nUnsubscribe: ${unsubscribeUrl}`,
  };
}

export function contactEmail({ name, email, subject, message }) {
  return {
    subject: `[Contact form] ${subject || `Message from ${name}`}`.slice(0, 200),
    html: layout({ preheader: `From ${name}`, title: 'New contact form message',
      body: p(`<b>From:</b> ${esc(name)} &lt;${esc(email)}&gt;`) + `<div style="white-space:pre-wrap;border-left:3px solid ${BRAND};padding-left:14px;font-size:15px;line-height:23px;color:#334155">${esc(message)}</div>` + p('<br>Reply to this email to answer them directly.'),
      footer: 'Sent from the contact form on your website.' }),
    text: `From: ${name} <${email}>\n\n${message}`,
  };
}
