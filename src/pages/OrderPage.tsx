import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumb } from '@/components/Breadcrumb';
import { useAuth } from '@/contexts/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { formatPrice } from '@/utils/format';
import { orderApi } from '@/api/order';
import { productApi, toProduct } from '@/api/product';
import { ApiError } from '@/api/client';
import { userApi } from '@/api/user';
import { useToast } from '@/contexts/ToastContext';
import type { Product } from '@/types';

const SHIPPING_FEE = 30000; // BE tính lại — FE chỉ hiển thị preview

interface ShippingPrefill {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}

// "Phạm Chí Nghị" → firstName (Họ) = "Phạm", lastName (Tên) = "Chí Nghị"
const splitFullName = (fullName: string): Pick<ShippingPrefill, 'firstName' | 'lastName'> => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: '', lastName: parts[0] ?? '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
};

export const OrderPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, lang } = useLang();
  const toast = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState<Record<string, number>>(() => {
    const pre = (location.state as { productId?: string; quantity?: number } | null);
    return pre?.productId ? { [pre.productId]: Math.max(1, pre.quantity ?? 1) } : {};
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    productApi.list({ page: 1, size: 100 })
      .then((res) => { if (!cancelled) setProducts(res.items.map((p) => toProduct(p, lang)).filter((p) => p.inStock)); })
      .catch(() => { if (!cancelled) toast.error(t.order.loadFailed); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Đã đăng nhập → tự điền thông tin liên hệ.
  const [prefill, setPrefill] = useState<ShippingPrefill | null>(null);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const apply = (name: string, email?: string | null, phone?: string | null) => {
      if (cancelled) return;
      setPrefill({ ...splitFullName(name), email: email ?? '', phone: phone ?? '' });
    };
    userApi.getMe()
      .then((p) => apply(p.name, p.email, p.phone))
      .catch(() => apply(user.name, user.email, user.phone));
    return () => { cancelled = true; };
  }, [user]);

  const selected = useMemo(
    () => products.filter((p) => (qty[p.id] ?? 0) > 0).map((p) => ({ product: p, quantity: qty[p.id] })),
    [products, qty],
  );
  const subtotal = selected.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const shipping = selected.length > 0 ? SHIPPING_FEE : 0;
  const total    = subtotal + shipping;

  const setQuantity = (id: string, q: number) =>
    setQty((prev) => ({ ...prev, [id]: Math.max(0, q) }));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (selected.length === 0) { toast.error(t.order.pickAtLeastOne); return; }
    const fd = new FormData(e.currentTarget);

    setSubmitting(true);
    try {
      const created = await orderApi.create({
        items: selected.map((s) => ({ productId: s.product.id, quantity: s.quantity })),
        shipping: {
          firstName: (fd.get('firstName') as string).trim(),
          lastName:  (fd.get('lastName')  as string).trim(),
          email:     ((fd.get('email')    as string) || '').trim() || undefined,
          phone:     (fd.get('phone')     as string).trim(),
          address:   (fd.get('address')   as string).trim(),
          district:  ((fd.get('district') as string) || '').trim() || undefined,
          province:  (fd.get('province')  as string).trim(),
        },
        note: ((fd.get('note') as string) || '').trim() || undefined,
      }, user !== null);
      toast.success(`${t.order.successMsg} #${created.orderNumber}`);
      navigate(user ? '/orders' : '/');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : t.order.failed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb
        title={t.order.title}
        crumbs={[{ label: t.nav.home, to: '/' }, { label: t.order.title }]}
      />
      <section className="section">
        <div className="container">
          <form onSubmit={handleSubmit} className="checkout-layout">
            <div>
              <h3>{t.order.pickProducts}</h3>
              {loading ? (
                <p>{t.common.loading}</p>
              ) : products.length === 0 ? (
                <p>{t.order.noProducts} <Link to="/shop">{t.nav.shop}</Link></p>
              ) : (
                <div style={{ display: 'grid', gap: '.75rem', marginBottom: '2rem' }}>
                  {products.map((p) => (
                    <div key={p.id} className="summary-row" style={{ alignItems: 'center', borderBottom: '1px solid var(--color-border)', gap: '1rem' }}>
                      <span style={{ flex: 1 }}>
                        <Link to={`/shop/${p.slug}`}>{p.name}</Link>
                        <br /><small>{formatPrice(p.price)}</small>
                      </span>
                      <div className="qty-control">
                        <button type="button" onClick={() => setQuantity(p.id, (qty[p.id] ?? 0) - 1)}>−</button>
                        <input
                          type="number" min={0}
                          value={qty[p.id] ?? 0}
                          onChange={(e) => setQuantity(p.id, parseInt(e.target.value) || 0)}
                        />
                        <button type="button" onClick={() => setQuantity(p.id, (qty[p.id] ?? 0) + 1)}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <h3>{t.order.contactInfo}</h3>
              <p style={{ marginBottom: '1rem' }}>{t.order.contactHint}</p>
              <div className="form-grid" key={prefill ? 'prefilled' : 'blank'}>
                <div className="form-field"><label>{t.order.firstName}</label><input name="firstName" defaultValue={prefill?.firstName} required /></div>
                <div className="form-field"><label>{t.order.lastName}</label><input name="lastName" defaultValue={prefill?.lastName} required /></div>
                <div className="form-field full"><label>{t.order.phone}</label><input name="phone" type="tel" defaultValue={prefill?.phone} required /></div>
                <div className="form-field full"><label>{t.order.email}</label><input name="email" type="email" defaultValue={prefill?.email} /></div>
                <div className="form-field full">
                  <label>{t.order.address}</label>
                  <input name="address" required placeholder={t.order.addressPlaceholder} />
                </div>
                <div className="form-field"><label>{t.order.province}</label><input name="province" required /></div>
                <div className="form-field"><label>{t.order.district}</label><input name="district" /></div>
                <div className="form-field full">
                  <label>{t.order.note}</label>
                  <textarea name="note" rows={3} placeholder={t.order.notePlaceholder} />
                </div>
              </div>
            </div>

            <aside className="summary-card">
              <h3>{t.order.yourOrder}</h3>
              {selected.length === 0 && <p>{t.order.pickAtLeastOne}</p>}
              {selected.map(({ product, quantity }) => (
                <div key={product.id} className="summary-row">
                  <span>{product.name} × {quantity}</span>
                  <span>{formatPrice(product.price * quantity)}</span>
                </div>
              ))}
              <div className="summary-row" style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1rem', marginTop: '.5rem' }}>
                <span>{t.order.subtotal}</span><span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary-row"><span>{t.order.shipping}</span><span>{formatPrice(shipping)}</span></div>
              <div className="summary-row total"><span>{t.order.total}</span><span>{formatPrice(total)}</span></div>
              <button
                type="submit"
                disabled={submitting || selected.length === 0}
                className="btn btn-primary btn-block btn-lg"
                style={{ marginTop: '1rem' }}
              >
                {submitting ? t.common.processing : t.common.orderNow}
              </button>
              <p style={{ marginTop: '.75rem', fontSize: '.85rem' }}>{t.order.confirmNote}</p>
            </aside>
          </form>
        </div>
      </section>
    </>
  );
};
