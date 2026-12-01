import { beforeEach, describe, expect, it } from 'vitest';
import { formatNaira, plural, roundMoney } from '../src/lib/format';
import { validateRegister } from '../src/pages/Register';
import { useCartStore } from '../src/store/cartStore';

const product = (over = {}) => ({
  id: 'p1', name: 'Test Phone', slug: 'test-phone', image: null, price: 100000, discountPercent: 10,
  salePrice: 90000, stockQuantity: 5, ...over,
});

describe('formatting', () => {
  it('formats Naira without decimals when whole', () => {
    expect(formatNaira(49000)).toBe('₦49,000');
    expect(formatNaira(1250.5)).toBe('₦1,250.50');
    expect(formatNaira(0)).toBe('₦0');
  });
  it('rounds money safely', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
    expect(roundMoney(18500 * 3)).toBe(55500);
  });
  it('pluralises', () => {
    expect(plural(1, 'item')).toBe('1 item');
    expect(plural(3, 'item')).toBe('3 items');
  });
});

describe('guest cart (no login, kept in the browser)', () => {
  beforeEach(() => {
    localStorage.clear();
    useCartStore.setState({ guestItems: [], couponCode: '', stateName: '' });
    return useCartStore.getState().load();
  });

  it('adds items and calculates totals', async () => {
    await useCartStore.getState().add(product(), 2);
    const { cart } = useCartStore.getState();
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotal).toBe(180000);
    expect(cart.canCheckout).toBe(false); // guests must log in to check out
  });

  it('merges repeated adds into one line', async () => {
    await useCartStore.getState().add(product(), 1);
    await useCartStore.getState().add(product(), 2);
    expect(useCartStore.getState().cart.items).toHaveLength(1);
    expect(useCartStore.getState().cart.items[0].quantity).toBe(3);
  });

  it('refuses to go past the stock', async () => {
    await expect(useCartStore.getState().add(product({ stockQuantity: 2 }), 3)).rejects.toThrow('Only 2 in stock');
    await expect(useCartStore.getState().add(product({ stockQuantity: 0 }), 1)).rejects.toThrow('out of stock');
  });

  it('changes quantity and removes lines', async () => {
    await useCartStore.getState().add(product(), 1);
    const line = useCartStore.getState().cart.items[0];
    await useCartStore.getState().setQuantity(line, 4);
    expect(useCartStore.getState().cart.subtotal).toBe(360000);
    await useCartStore.getState().remove(line);
    expect(useCartStore.getState().cart.items).toHaveLength(0);
  });

  it('survives a page refresh (persisted in localStorage)', async () => {
    await useCartStore.getState().add(product(), 2);
    const saved = JSON.parse(localStorage.getItem('shop.cart'));
    expect(saved.state.guestItems[0].quantity).toBe(2);
  });
});

describe('registration form rules', () => {
  const ok = { fullName: 'Ada Obi', email: 'ada@example.com', phone: '', password: 'Secret123', confirm: 'Secret123' };
  it('accepts a good form', () => expect(validateRegister(ok)).toEqual({}));
  it('catches each problem', () => {
    expect(validateRegister({ ...ok, fullName: 'A' }).fullName).toBeTruthy();
    expect(validateRegister({ ...ok, email: 'nope' }).email).toBeTruthy();
    expect(validateRegister({ ...ok, phone: 'abc' }).phone).toBeTruthy();
    expect(validateRegister({ ...ok, password: 'short1', confirm: 'short1' }).password).toBeTruthy();
    expect(validateRegister({ ...ok, password: 'onlyletters', confirm: 'onlyletters' }).password).toBeTruthy();
    expect(validateRegister({ ...ok, confirm: 'Different1' }).confirm).toBeTruthy();
  });
  it('accepts a Nigerian number with spaces', () => expect(validateRegister({ ...ok, phone: '+234 801 234 5678' }).phone).toBeUndefined());
});
