import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Breadcrumb } from '@/components/Breadcrumb';
import { useAuth } from '@/contexts/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { formatPrice } from '@/utils/format';
import { orderApi, type ApiPaymentMethod } from '@/api/order';
import { ApiError } from '@/api/client';
import { userApi } from '@/api/user';
import { useToast } from '@/contexts/ToastContext';
import type { CartItem, PaymentMethod } from '@/types';

const PAYMENT_FE_TO_BE: Record<PaymentMethod, ApiPaymentMethod> = {
  cod:     'COD',
  bank:    'BANK',
  ewallet: 'EWALLET',
};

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

export const Checkout = () => {
  const location = useLocation();
  const items = ((location.state as { items?: CartItem[] } | null)?.items) ?? [];
  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useLang();
  const [submitting, setSubmitting] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cod');
  const toast = useToast();

  // Đã đăng nhập → tự động điền thông tin user vào form giao hàng.
  // Ưu tiên profile từ BE (có phone); fallback dữ liệu trong AuthContext nếu API lỗi (vd. tài khoản phone mock).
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

  // Shipping fee — BE compute lại nhưng FE hiển thị preview cùng giá trị (flat 30k)
  const shipping = items.length > 0 ? 30000 : 0;
  const total    = subtotal + shipping;

  if (items.length === 0) {
    return (
      <section className="section">
        <div className="container empty-state">
          <div className="icon">📦</div>
          <h2>{t.checkout.emptyCart}</h2>
          <p>{t.checkout.emptyCartDesc}</p>
          <Link to="/shop" className="btn btn-primary">{t.checkout.goShopping}</Link>
        </div>
      </section>
    );
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const fd = new FormData(e.currentTarget);

    setSubmitting(true);
    try {
      const created = await orderApi.create({
        items: items.map((ci) => ({ productId: ci.product.id, quantity: ci.quantity })),
        shipping: {
          firstName: (fd.get('firstName') as string).trim(),
          lastName:  (fd.get('lastName')  as string).trim(),
          email:     ((fd.get('email')    as string) || '').trim() || undefined,
          phone:     (fd.get('phone')     as string).trim(),
          address:   (fd.get('address')   as string).trim(),
          district:  ((fd.get('district') as string) || '').trim() || undefined,
          province:  (fd.get('province')  as string).trim(),
        },
        paymentMethod: PAYMENT_FE_TO_BE[payMethod],
        note: ((fd.get('note') as string) || '').trim() || undefined,
      }, user !== null);
      toast.success(`${t.checkout.successMsg} #${created.orderNumber}`);
      navigate('/orders');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không thể đặt đơn — vui lòng thử lại');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb
        title={t.checkout.title}
        crumbs={[
          { label: t.nav.home, to: '/' },
          { label: t.checkout.title },
        ]}
      />
      <section className="section">
        <div className="container">
          <form onSubmit={handleSubmit} className="checkout-layout">
            <div>
              <h3>{t.checkout.shippingInfo}</h3>
              <div className="form-grid" key={prefill ? 'prefilled' : 'blank'}>
                <div className="form-field"><label>{t.checkout.firstName}</label><input name="firstName" defaultValue={prefill?.firstName} required /></div>
                <div className="form-field"><label>{t.checkout.lastName}</label><input name="lastName" defaultValue={prefill?.lastName} required /></div>
                <div className="form-field full"><label>{t.checkout.email}</label><input name="email" type="email" defaultValue={prefill?.email} /></div>
                <div className="form-field full"><label>{t.checkout.phone}</label><input name="phone" type="tel" defaultValue={prefill?.phone} required /></div>
                <div className="form-field full">
                  <label>{t.checkout.address}</label>
                  <input name="address" required placeholder={t.checkout.addressPlaceholder} />
                </div>
                <div className="form-field"><label>{t.checkout.province}</label><input name="province" required /></div>
                <div className="form-field"><label>{t.checkout.district}</label><input name="district" /></div>
                <div className="form-field full">
                  <label>{t.checkout.note}</label>
                  <textarea name="note" rows={3} placeholder={t.checkout.notePlaceholder} />
                </div>
              </div>

              <h3 style={{ marginTop: '2rem' }}>{t.checkout.paymentMethod}</h3>
              <div className="form-field"><label><input type="radio" name="pay" checked={payMethod === 'cod'}     onChange={() => setPayMethod('cod')}     /> {t.checkout.cod}</label></div>
              <div className="form-field"><label><input type="radio" name="pay" checked={payMethod === 'bank'}    onChange={() => setPayMethod('bank')}    /> {t.checkout.bankTransfer}</label></div>
              <div className="form-field"><label><input type="radio" name="pay" checked={payMethod === 'ewallet'} onChange={() => setPayMethod('ewallet')} /> {t.checkout.eWallet}</label></div>
            </div>

            <aside className="summary-card">
              <h3>{t.checkout.yourOrder}</h3>
              {items.map(({ product, quantity }) => (
                <div key={product.id} className="summary-row">
                  <span>{product.name} × {quantity}</span>
                  <span>{formatPrice(product.price * quantity)}</span>
                </div>
              ))}
              <div className="summary-row" style={{ borderTop: '1px solid var(--color-border)', paddingTop: '1rem', marginTop: '.5rem' }}>
                <span>{t.cart.subtotal}</span><span>{formatPrice(subtotal)}</span>
              </div>
              <div className="summary-row"><span>{t.cart.shipping}</span><span>{formatPrice(shipping)}</span></div>
              <div className="summary-row total"><span>{t.cart.total}</span><span>{formatPrice(total)}</span></div>
              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary btn-block btn-lg"
                style={{ marginTop: '1rem' }}
              >
                {submitting ? t.common.processing : t.common.orderNow}
              </button>
            </aside>
          </form>
        </div>
      </section>
    </>
  );
};
