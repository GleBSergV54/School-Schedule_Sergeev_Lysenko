import { useState } from 'react';
import { Modal } from './Modal';

type TeacherLoginProps = {
  onClose: () => void;
  onSuccess: (teacher: { login: string; name: string }) => void;
  onSubmit: (login: string, password: string) => Promise<{ login: string; name: string }>;
};

export function TeacherLogin({ onClose, onSuccess, onSubmit }: TeacherLoginProps) {
  const [login, setLogin] = useState('teacher');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  return (
    <Modal title="Вход для учителя" titleId="teacher-login-title" onClose={onClose}>
      <p className="hint">
        Учебный аккаунт прототипа: логин <strong>teacher</strong>, пароль <strong>demo</strong>. Это не вход на сайт лицея.
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          setError('');
          try {
            const teacher = await onSubmit(login, password);
            onSuccess(teacher);
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Не удалось войти.');
          } finally {
            setPending(false);
          }
        }}
      >
        <label className="field">
          <span>Логин</span>
          <input value={login} onChange={(event) => setLogin(event.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            Войти
          </button>
        </div>
      </form>
    </Modal>
  );
}
