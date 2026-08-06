import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'default';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** For irreversible or consequential admin actions — never submit those on a single click. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'default',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            disabled={loading}
            className={tone === 'danger' ? 'bg-danger hover:bg-danger/90' : undefined}
          >
            {loading ? 'Procesando…' : confirmLabel}
          </Button>
        </>
      }
    >
      {description ? <p className="text-sm text-text-secondary">{description}</p> : null}
    </Modal>
  );
}
