import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const VARIANTS = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 shadow-sm disabled:bg-slate-300',
  dark: 'bg-ink text-white hover:bg-slate-800 disabled:bg-slate-300',
  secondary: 'border border-slate-300 bg-white text-ink hover:bg-slate-50 disabled:text-slate-400',
  ghost: 'text-slate-700 hover:bg-slate-100 disabled:text-slate-400',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-slate-300',
  light: 'bg-white text-brand-800 hover:bg-brand-50 shadow-sm',
};
const SIZES = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-12 px-7 text-base' };

export const buttonClasses = ({ variant = 'primary', size = 'md', full = false } = {}) =>
  `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${full ? 'w-full' : ''}`;

// <Button> for actions, <Button to="/shop"> for navigation (renders a real link).
export default function Button({ variant, size, full, loading, disabled, to, className = '', children, ...props }) {
  const classes = `${buttonClasses({ variant, size, full })} ${className}`;
  if (to) return <Link to={to} className={classes} {...props}>{children}</Link>;
  return (
    <button className={classes} disabled={disabled || loading} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
