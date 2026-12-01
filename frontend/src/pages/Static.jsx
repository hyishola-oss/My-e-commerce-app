import { Heart, Mail, MapPin, Phone, ShieldCheck, Truck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import Button, { buttonClasses } from '../components/ui/Button';
import { SITE } from '../config/site';
import { useDocumentTitle } from '../hooks/misc';
import NotFound from './NotFound';

export function About() {
  useDocumentTitle('About us');
  const values = [
    { icon: ShieldCheck, title: 'Trust first', text: 'Honest descriptions, secure payments and clear policies, so you always know what to expect.' },
    { icon: Truck, title: 'Reliable delivery', text: 'We pack carefully and ship quickly across Nigeria, with tracking at every step.' },
    { icon: Heart, title: 'Customers at heart', text: 'Real people answer your questions and fix problems fast.' },
  ];
  return (
    <>
      <section className="bg-gradient-to-br from-brand-900 to-brand-700 py-16 text-white sm:py-20">
        <div className="container-page max-w-3xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">About {SITE.name}</h1>
          <p className="mt-4 text-lg text-brand-100">{SITE.tagline}. We started with a simple idea: shopping online in Nigeria should be easy, safe and dependable.</p>
        </div>
      </section>
      <div className="container-page max-w-4xl py-14">
        <h2 className="text-2xl font-bold">Our story</h2>
        <p className="mt-4 leading-7 text-slate-600">{SITE.name} brings together quality products from trusted suppliers and delivers them to your door. We keep prices fair, stock honest and checkout simple. You pay securely online, follow your order from payment to delivery, and reach a real person whenever you need help.</p>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {values.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6"><span className="inline-flex rounded-xl bg-brand-50 p-3 text-brand-700"><Icon className="h-6 w-6" /></span>
              <h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></div>
          ))}
        </div>
        <div className="mt-12 text-center"><Button to="/shop" size="lg">Start shopping</Button></div>
      </div>
    </>
  );
}

export function Contact() {
  useDocumentTitle('Contact us');
  const rows = [
    { icon: Phone, label: 'Phone', value: SITE.phone, href: `tel:${SITE.phone.replace(/\s/g, '')}` },
    { icon: Mail, label: 'Email', value: SITE.email, href: `mailto:${SITE.email}` },
    { icon: MapPin, label: 'Address', value: SITE.address },
  ];
  return (
    <div className="container-page max-w-4xl py-10 sm:py-14">
      <h1 className="text-3xl font-bold">Contact us</h1>
      <p className="mt-2 text-slate-500">Questions about an order or a product? We're happy to help. Opening hours: {SITE.hours}.</p>
      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        {rows.map(({ icon: Icon, label, value, href }) => (
          <div key={label} className="card p-6">
            <span className="inline-flex rounded-xl bg-brand-50 p-3 text-brand-700"><Icon className="h-5 w-5" /></span>
            <p className="mt-4 text-sm font-semibold text-slate-500">{label}</p>
            {href ? <a href={href} className="mt-1 block break-words font-medium hover:text-brand-700">{value}</a> : <p className="mt-1 font-medium">{value}</p>}
          </div>
        ))}
      </div>
      <div className="card mt-8 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div><h2 className="font-semibold">Need help with an order?</h2><p className="text-sm text-slate-500">Include your order reference (starts with ORD-) so we can find it quickly.</p></div>
        <a href={`mailto:${SITE.email}?subject=Order%20enquiry`} className={buttonClasses()}>Email us</a>
      </div>
    </div>
  );
}

const POLICIES = {
  shipping: { title: 'Shipping & delivery', body: [
    ['Where we deliver', 'We deliver to all 36 states and the FCT. Delivery fees depend on your state and are shown in your cart before you pay.'],
    ['Delivery times', 'Orders in Lagos usually arrive within 1 to 3 working days. Other states usually take 3 to 7 working days. You can follow every step on the order tracking page.'],
    ['Free delivery', 'Orders above the free-delivery amount shown in the header ship free.'],
    ['Failed deliveries', 'If nobody is available to receive your order, our courier will contact you to arrange another attempt.'],
  ] },
  returns: { title: 'Returns & refunds', body: [
    ['Our promise', 'If your item arrives damaged, faulty or different from its description, contact us within 7 days of delivery and we will arrange a replacement or refund.'],
    ['How to return', 'Email us your order reference and photos of the problem. Keep the item and its packaging until we reply.'],
    ['Refunds', 'Approved refunds are sent back to your original payment method. Your bank may take several working days to show it.'],
  ] },
  privacy: { title: 'Privacy policy', body: [
    ['What we collect', 'We collect the details you give us (name, email, phone, delivery addresses) and your order history so we can process and deliver your orders.'],
    ['Payments', 'Card and bank details are entered on Paystack\'s secure page. We never see or store them.'],
    ['How we use it', 'We use your information to fulfil orders, send order updates and, if you subscribe, our newsletter. We do not sell your data.'],
    ['Your choices', 'You can update your details in your account, unsubscribe from emails at any time, or contact us to request deletion of your account.'],
  ] },
  terms: { title: 'Terms of service', body: [
    ['Orders', 'An order is confirmed once payment is verified. We may cancel an order if an item is unavailable or priced incorrectly, and will refund any payment made.'],
    ['Prices', 'Prices are in Nigerian Naira (NGN) and may change without notice. The price you pay is the price shown at checkout.'],
    ['Accounts', 'You are responsible for keeping your password safe and for activity on your account.'],
    ['Changes', 'We may update these terms from time to time. Continued use of the site means you accept the updated terms.'],
  ] },
};

export function Policy() {
  const { slug } = useParams();
  const policy = POLICIES[slug];
  useDocumentTitle(policy?.title);
  if (!policy) return <NotFound />;
  return (
    <div className="container-page max-w-3xl py-10 sm:py-14">
      <h1 className="text-3xl font-bold">{policy.title}</h1>
      <div className="mt-8 space-y-7">
        {policy.body.map(([h, p]) => <section key={h}><h2 className="font-semibold">{h}</h2><p className="mt-2 leading-7 text-slate-600">{p}</p></section>)}
      </div>
      <p className="mt-10 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Questions? <Link className="link" to="/contact">Contact us</Link>.</p>
    </div>
  );
}
