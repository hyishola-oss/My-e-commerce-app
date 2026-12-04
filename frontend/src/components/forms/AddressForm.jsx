import { useState } from 'react';
import Button from '../ui/Button';
import Input, { Select } from '../ui/Input';
import { useStates } from '../../hooks/useStates';

export const EMPTY_ADDRESS = {
  label: 'Home', recipientName: '', phone: '', addressLine: '', city: '', state: '', postalCode: '', instructions: '', isDefault: false,
};

// Same rules the server enforces, so people see problems before submitting.
export function validateAddress(a, { needRecipient = true } = {}) {
  const e = {};
  if (needRecipient && a.recipientName.trim().length < 2) e.recipientName = 'Enter the recipient name';
  if (needRecipient && !/^\+?[0-9]{7,15}$/.test(a.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid phone number';
  if (a.addressLine.trim().length < 5) e.addressLine = 'Enter the full street address';
  if (a.city.trim().length < 2) e.city = 'Enter the city or town';
  if (!a.state) e.state = 'Select a state';
  if (a.postalCode && !/^[0-9A-Za-z -]{3,10}$/.test(a.postalCode.trim())) e.postalCode = 'Enter a valid postal code';
  return e;
}

// Used on the address book (full form) and at checkout (delivery details only).
export default function AddressForm({ initial = EMPTY_ADDRESS, onSubmit, onCancel, submitLabel = 'Save address', loading = false,
  showRecipient = true, showLabel = true, showDefault = true }) {
  const states = useStates();
  const [values, setValues] = useState({ ...EMPTY_ADDRESS, ...initial, postalCode: initial.postalCode ?? '', instructions: initial.instructions ?? '' });
  const [touched, setTouched] = useState({});
  const errors = validateAddress(values, { needRecipient: showRecipient });
  const set = (k) => (e) => setValues({ ...values, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));
  const err = (k) => (touched[k] ? errors[k] : undefined);

  const submit = (e) => {
    e.preventDefault();
    setTouched({ recipientName: true, phone: true, addressLine: true, city: true, state: true, postalCode: true });
    if (Object.keys(errors).length) return;
    onSubmit({
      ...values,
      postalCode: values.postalCode.trim() || null,
      instructions: values.instructions.trim() || null,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {showLabel && <Input label="Label" placeholder="Home, Office…" maxLength={40} value={values.label} onChange={set('label')} />}
      {showRecipient && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Recipient name" autoComplete="name" value={values.recipientName} onChange={set('recipientName')} onBlur={blur('recipientName')} error={err('recipientName')} />
          <Input label="Phone number" type="tel" autoComplete="tel" placeholder="0801 234 5678" value={values.phone} onChange={set('phone')} onBlur={blur('phone')} error={err('phone')} />
        </div>
      )}
      <Input label="Street address" autoComplete="street-address" value={values.addressLine} onChange={set('addressLine')} onBlur={blur('addressLine')} error={err('addressLine')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="City / town" autoComplete="address-level2" value={values.city} onChange={set('city')} onBlur={blur('city')} error={err('city')} />
        <Select label="State" value={values.state} onChange={set('state')} onBlur={blur('state')} error={err('state')}>
          <option value="">Select state</option>
          {states.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Postal code (optional)" autoComplete="postal-code" value={values.postalCode} onChange={set('postalCode')} onBlur={blur('postalCode')} error={err('postalCode')} />
        <Input label="Delivery instructions (optional)" maxLength={300} placeholder="Gate code, landmark…" value={values.instructions} onChange={set('instructions')} />
      </div>
      {showDefault && (
        <label className="flex cursor-pointer items-center gap-2.5 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand-700" checked={values.isDefault} onChange={set('isDefault')} />Make this my default address</label>
      )}
      <div className="flex gap-3 pt-1">
        <Button type="submit" loading={loading}>{submitLabel}</Button>
        {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
