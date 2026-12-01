// Edit this file to rebrand the shop. Nothing else needs to change.
export const SITE = {
  name: 'ShopHub',
  tagline: 'Quality products, delivered across Nigeria',
  email: 'support@shophub.example',
  phone: '+234 800 000 0000',
  address: '12 Allen Avenue, Ikeja, Lagos, Nigeria',
  hours: 'Mon - Sat, 8am - 6pm',
  social: [
    { label: 'Facebook', href: 'https://facebook.com' },
    { label: 'Instagram', href: 'https://instagram.com' },
    { label: 'X', href: 'https://x.com' },
  ],
};

// Must match FREE_DELIVERY_THRESHOLD in backend/src/config/delivery.js (the server is the real authority).
export const FREE_DELIVERY_FROM = 100000;

// Shown on the home page. Replace these with real customer feedback once you have it.
export const TESTIMONIALS = [
  { name: 'Adaeze O.', city: 'Lagos', text: 'My order arrived in two days and everything was exactly as described. Easy checkout too.' },
  { name: 'Ibrahim M.', city: 'Abuja', text: 'Great prices and genuinely helpful support when I needed to change my delivery address.' },
  { name: 'Funke A.', city: 'Ibadan', text: 'I love that I can track my order at every step. I will definitely shop here again.' },
];
