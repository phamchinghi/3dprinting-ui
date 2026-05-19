import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Breadcrumb } from '@/components/Breadcrumb';
import { authApi, ApiError } from '@/api/client';

export const ForgotPassword = () => {
  const [email, setEmail]       = useState('');
  const [submitting, setSubmitting] = useState(false);
  // 3 states: `idle` form, `sent` confirmation, `error`
  const [phase, setPhase] = useState<'idle' | 'sent' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true); setErrMsg('');
    try {
      await authApi.forgotPassword(email.trim());
      setPhase('sent');
    } catch (err) {
      setPhase('error');
      setErrMsg(err instanceof ApiError ? err.message : 'Có lỗi xảy ra — thử lại sau');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb title="Quên mật khẩu" crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Quên mật khẩu' }]} />
      <section className="section">
        <div className="container" style={{ maxWidth: 480 }}>
          {phase === 'sent' ? (
            <div className="empty-state">
              <div className="icon">✉️</div>
              <h2>Đã gửi email!</h2>
              <p>
                Nếu email <strong>{email}</strong> tồn tại trong hệ thống, chúng tôi đã gửi link đặt
                lại mật khẩu. Vui lòng kiểm tra hộp thư (cả thư rác).
              </p>
              <Link to="/auth" className="btn btn-primary">Quay lại đăng nhập</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="auth-card" style={{ marginTop: '2rem' }}>
              <h2>Quên mật khẩu</h2>
              <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
                Nhập email đã đăng ký. Chúng tôi sẽ gửi link đặt lại mật khẩu (hiệu lực 1 giờ).
              </p>
              {errMsg && (
                <div style={{ marginBottom: '1rem', padding: '.75rem 1rem', background: 'rgba(220,38,38,.08)', color: '#dc2626', borderRadius: 6 }}>
                  ⚠️ {errMsg}
                </div>
              )}
              <div className="form-field full">
                <label>Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                />
              </div>
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
                {submitting ? 'Đang gửi...' : 'Gửi link đặt lại'}
              </button>
              <p style={{ textAlign: 'center', marginTop: '1rem' }}>
                <Link to="/auth" style={{ color: 'var(--color-primary)' }}>← Quay lại đăng nhập</Link>
              </p>
            </form>
          )}
        </div>
      </section>
    </>
  );
};
