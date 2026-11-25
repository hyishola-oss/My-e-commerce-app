import { supabaseAdmin } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

const COLUMNS =
  'id, label, recipient_name, phone, address_line, city, state, postal_code, instructions, is_default, created_at';
const MAX_ADDRESSES = 10;

const FIELD_TO_COLUMN = {
  label: 'label', recipientName: 'recipient_name', phone: 'phone', addressLine: 'address_line',
  city: 'city', state: 'state', postalCode: 'postal_code', instructions: 'instructions',
};
function toRow(input) {
  const row = {};
  for (const [field, column] of Object.entries(FIELD_TO_COLUMN)) {
    if (input[field] !== undefined) row[column] = input[field];
  }
  return row;
}

// Every query below is scoped by user_id, so one customer can never touch another's address.
export async function listAddresses(userId) {
  const { data, error } = await supabaseAdmin
    .from('addresses').select(COLUMNS).eq('user_id', userId)
    .order('is_default', { ascending: false }).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

async function getOwned(userId, id) {
  const { data, error } = await supabaseAdmin
    .from('addresses').select(COLUMNS).eq('id', id).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!data) throw AppError.notFound('Address not found', 'ADDRESS_NOT_FOUND');
  return data;
}

// The database allows only ONE default per user (a unique index), so: clear, then set.
export async function setDefault(userId, id) {
  await getOwned(userId, id);
  const { error: clearError } = await supabaseAdmin
    .from('addresses').update({ is_default: false }).eq('user_id', userId).eq('is_default', true);
  if (clearError) throw clearError;
  const { data, error } = await supabaseAdmin
    .from('addresses').update({ is_default: true }).eq('id', id).eq('user_id', userId).select(COLUMNS).single();
  if (error) throw error;
  return data;
}

export async function createAddress(userId, input) {
  const existing = await listAddresses(userId);
  if (existing.length >= MAX_ADDRESSES) {
    throw AppError.badRequest(`You can save at most ${MAX_ADDRESSES} addresses`, 'ADDRESS_LIMIT');
  }
  const first = existing.length === 0; // the first address is always the default

  const { data, error } = await supabaseAdmin
    .from('addresses').insert({ ...toRow(input), user_id: userId, is_default: first }).select(COLUMNS).single();
  if (error) throw error;

  // Insert as non-default, THEN switch: if the switch fails the old default is untouched.
  return !first && input.isDefault ? setDefault(userId, data.id) : data;
}

export async function updateAddress(userId, id, input) {
  const current = await getOwned(userId, id);
  const row = toRow(input);
  if (Object.keys(row).length > 0) {
    const { error } = await supabaseAdmin.from('addresses').update(row).eq('id', id).eq('user_id', userId);
    if (error) throw error;
  }
  // isDefault:false on the current default is ignored: there must always be one default.
  if (input.isDefault === true && !current.is_default) return setDefault(userId, id);
  return getOwned(userId, id);
}

export async function deleteAddress(userId, id) {
  const address = await getOwned(userId, id);
  const { error } = await supabaseAdmin.from('addresses').delete().eq('id', id).eq('user_id', userId);
  if (error) throw error;

  if (address.is_default) {
    const { data: next } = await supabaseAdmin
      .from('addresses').select('id').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (next) await supabaseAdmin.from('addresses').update({ is_default: true }).eq('id', next.id);
  }
}
