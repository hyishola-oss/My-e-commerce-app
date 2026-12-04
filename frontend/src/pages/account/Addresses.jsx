import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import AddressForm, { EMPTY_ADDRESS } from '../../components/forms/AddressForm';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBox, PageSpinner } from '../../components/ui/Feedback';
import Overlay from '../../components/ui/Overlay';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/misc';
import { addressService } from '../../services';
import { toast } from '../../store/toastStore';

export default function Addresses() {
  useDocumentTitle('My addresses');
  const { data, loading, error, reload } = useApi(() => addressService.list(), []);
  const [editing, setEditing] = useState(null);       // null = closed, {} = new, address = editing it
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);     // id waiting for "yes, delete"
  const [busyId, setBusyId] = useState(null);

  const save = async (values) => {
    setSaving(true);
    try {
      const body = {
        label: values.label || 'Home', recipientName: values.recipientName.trim(), phone: values.phone, addressLine: values.addressLine.trim(),
        city: values.city.trim(), state: values.state, postalCode: values.postalCode, instructions: values.instructions, isDefault: values.isDefault,
      };
      if (editing?.id) await addressService.update(editing.id, body); else await addressService.create(body);
      toast.success(editing?.id ? 'Address updated' : 'Address saved');
      setEditing(null);
      await reload();
    } catch (err) { toast.error(err.details?.[0]?.message ?? err.message); } finally { setSaving(false); }
  };
  const act = async (id, fn, okMsg) => {
    setBusyId(id);
    try { await fn(); toast.success(okMsg); setDeleting(null); await reload(); } catch (err) { toast.error(err.message); } finally { setBusyId(null); }
  };

  if (loading && !data) return <PageSpinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const list = data.addresses;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Saved addresses</h2>
        <Button size="sm" onClick={() => setEditing({})} disabled={list.length >= 10}><Plus className="h-4 w-4" />Add address</Button></div>

      {list.length === 0 ? (
        <div className="card"><EmptyState icon={MapPin} title="No saved addresses" text="Save an address to fill in delivery details automatically at checkout."
          action={<Button onClick={() => setEditing({})}>Add your first address</Button>} /></div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className={`card flex flex-col p-5 ${busyId === a.id ? 'opacity-60' : ''}`}>
              <div className="flex items-center justify-between"><p className="font-semibold">{a.label}</p>
                {a.isDefault && <span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-semibold text-brand-800">Default</span>}</div>
              <p className="mt-3 text-sm text-slate-600"><b className="text-ink">{a.recipientName}</b><br />{a.phone}<br />{a.addressLine}<br />{a.city}, {a.state}{a.postalCode ? ` ${a.postalCode}` : ''}</p>
              {a.instructions && <p className="mt-2 text-sm text-slate-500">Note: {a.instructions}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <Button size="sm" variant="secondary" onClick={() => setEditing(a)}><Pencil className="h-3.5 w-3.5" />Edit</Button>
                {!a.isDefault && <Button size="sm" variant="ghost" disabled={busyId === a.id} onClick={() => act(a.id, () => addressService.setDefault(a.id), 'Default address updated')}>Make default</Button>}
                {deleting === a.id ? (
                  <span className="ml-auto flex items-center gap-2 text-sm">Delete?
                    <Button size="sm" variant="danger" loading={busyId === a.id} onClick={() => act(a.id, () => addressService.remove(a.id), 'Address deleted')}>Yes</Button>
                    <Button size="sm" variant="secondary" onClick={() => setDeleting(null)}>No</Button></span>
                ) : (
                  <Button size="sm" variant="ghost" className="ml-auto text-red-600" onClick={() => setDeleting(a.id)}><Trash2 className="h-3.5 w-3.5" />Delete</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Overlay label={editing.id ? 'Edit address' : 'Add address'} side="right" onClose={() => setEditing(null)}>
          <div className="flex-1 overflow-y-auto p-5">
            <h2 className="mb-5 text-lg font-bold">{editing.id ? 'Edit address' : 'Add a new address'}</h2>
            <AddressForm initial={editing.id ? editing : EMPTY_ADDRESS} onSubmit={save} onCancel={() => setEditing(null)} loading={saving}
              submitLabel={editing.id ? 'Save changes' : 'Save address'} showDefault={!editing.isDefault} />
          </div>
        </Overlay>
      )}
    </div>
  );
}
