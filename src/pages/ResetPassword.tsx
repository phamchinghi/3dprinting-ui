import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Breadcrumb } from '@/components/Breadcrumb';
import { authApi, ApiError } from '@/api/client';

export const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm]         = useState('');
  const [submitting, setSubmitting]   = useState(false);
  const [errMsg, setErrMsg]           = useState('');
  const [done, setDone]               = useState(false);

  if (!token) {
    return (
      <section className="section">
        <div className="container empty-state">
          <div className="icon">⚠️</div>
          <h2>Link không hợp lệ</h2>
          <p>Thiếu token reset password. Yêu cầu gửi lại link.</p>
          <Link to="/forgot-password" className="btn btn-primary">Quên mật khẩu</Link>
        </div>
      </section>
    );
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (newPassword.length < 6) { setErrMsg('Mật khẩu phải tối thiểu 6 ký tự'); return; }
    if (newPassword !== confirm) { setErrMsg('Mật khẩu xác nhận không khớp'); return; }
    setSubmitting(true); setErrMsg('');
    try {
      await authApi.resetPassword(token, newPassword);
      setDone(true);
      setTimeout(() => navigate('/auth'), 2000);
    } catch (err) {
      setErrMsg(err instanceof ApiError ? err.message : 'Token không hợp lệ hoặc đã hết hạn');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Breadcrumb title="Đặt lại mật khẩu" crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Đặt lại mật khẩu' }]} />
      <section className="section">
        <div className="container" style={{ maxWidth: 480 }}>
          {done ? (
            <div className="empty-state">
              <div className="icon">✓</div>
              <h2>Mật khẩu đã được cập nhật</h2>
              <p>Đang chuyển về trang đăng nhập...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="auth-card" style={{ marginTop: '2rem' }}>
              <h2>Đặt lại mật khẩu</h2>
              <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
                Nhập mật khẩu mới (tối thiểu 6 ký tự).
              </p>
              {errMsg && (
                <div style={{ marginBottom: '1rem', padding: '.75rem 1rem', background: 'rgba(220,38,38,.08)', color: '#dc2626', borderRadius: 6 }}>
                  ⚠️ {errMsg}
                </div>
              )}
              <div className="form-field full">
                <label>Mật khẩu mới</label>
                <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} />
              </div>
              <div className="form-field full">
                <label>Xác nhận mật khẩu</label>
                <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6} />
              </div>
              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
                {submitting ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
              </button>
            </form>
          )}
        </div>
      </section>
    </>
  );
};
