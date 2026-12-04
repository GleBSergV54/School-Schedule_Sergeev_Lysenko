import { Modal } from './Modal';
import type { ConfirmState, StorageWhere } from '../types';

type ConfirmDialogProps = {
  state: ConfirmState;
  where: StorageWhere;
  onCancel: () => void;
  onAccept: () => void;
};

export function ConfirmDialog({ state, where, onCancel, onAccept }: ConfirmDialogProps) {
  const place =
    where === 'sqlite' ? 'локальной базы SQLite' : where === 'browser' ? 'этого браузера' : 'этого окна';
  const title = state.kind === 'delete' ? 'Удалить задание?' : 'Вернуть примеры?';
  const body =
    state.kind === 'delete'
      ? `Задание по предмету «${state.subject}» будет удалено из ${place}. Восстановить его будет нельзя.`
      : `Текущие записи из ${place} будут заменены демонстрационными заданиями.`;
  const accept = state.kind === 'delete' ? 'Удалить' : 'Вернуть примеры';
  const decline = state.kind === 'delete' ? 'Оставить' : 'Не менять';

  return (
    <Modal title={title} titleId="confirm-dialog-title" describedBy="confirm-dialog-text" onClose={onCancel}>
      <p id="confirm-dialog-text">{body}</p>
      {state.kind === 'delete' ? <p className="confirm-preview">«{state.preview}»</p> : null}
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {decline}
        </button>
        <button type="button" className={state.kind === 'delete' ? 'btn btn-danger' : 'btn btn-primary'} onClick={onAccept}>
          {accept}
        </button>
      </div>
    </Modal>
  );
}
