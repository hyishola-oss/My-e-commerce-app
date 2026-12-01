import { Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE } from '../../config/site';
import Newsletter from './Newsletter';

const col = 'space-y-2.5 text-sm text-slate-300';
const a = 'hover:text-white hover:underline';

export default function Footer() {
  return (
    <footer className="mt-20 bg-slate-950 text-slate-300">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xl font-extrabold text-white">{SITE.name}</p>
          <p className="mt-3 text-sm leading-6 text-slate-400">{SITE.tagline}.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {SITE.social.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer noopener"
                className="rounded-full border border-slate-700 px-3.5 py-1.5 text-xs font-medium hover:border-brand-400 hover:text-white">{s.label}</a>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold text-white">Quick links</p>
          <ul className={col}>
            <li><Link className={a} to="/shop">Shop all products</Link></li>
            <li><Link className={a} to="/categories">Categories</Link></li>
            <li><Link className={a} to="/shop?onSale=true">Special offers</Link></li>
            <li><Link className={a} to="/about">About us</Link></li>
            <li><Link className={a} to="/contact">Contact us</Link></li>
            <li><Link className={a} to="/account">My account</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold text-white">Policies</p>
          <ul className={col}>
            <li><Link className={a} to="/policies/shipping">Shipping &amp; delivery</Link></li>
            <li><Link className={a} to="/policies/returns">Returns &amp; refunds</Link></li>
            <li><Link className={a} to="/policies/privacy">Privacy policy</Link></li>
            <li><Link className={a} to="/policies/terms">Terms of service</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-4 text-sm font-semibold text-white">Get in touch</p>
          <ul className={col}>
            <li className="flex gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />{SITE.address}</li>
            <li className="flex gap-2.5"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" /><a className={a} href={`tel:${SITE.phone.replace(/\s/g, '')}`}>{SITE.phone}</a></li>
            <li className="flex gap-2.5"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" /><a className={a} href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
          </ul>
          <p className="mb-2 mt-6 text-sm font-semibold text-white">Newsletter</p>
          <Newsletter dark />
        </div>
      </div>
      <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {SITE.name}. All rights reserved. Payments secured by Paystack.
      </div>
    </footer>
  );
}
