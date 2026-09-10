'use client';

import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/components/i18n/locale-provider';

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
  confirmLabel,
  cancelLabel,
  tone = 'default',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const locale = useLocale();
  const defaultConfirmLabel = locale === 'en' ? 'Confirm' : 'Confirmar';
  const defaultCancelLabel = locale === 'en' ? 'Cancel' : 'Cancelar';
  const processingLabel = locale === 'en' ? 'Processing…' : 'Procesando…';

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel ?? defaultCancelLabel}
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            disabled={loading}
            className={tone === 'danger' ? 'bg-danger hover:bg-danger/90' : undefined}
          >
            {loading ? processingLabel : (confirmLabel ?? defaultConfirmLabel)}
          </Button>
        </>
      }
    >
      {description ? <p className="text-sm text-text-secondary">{description}</p> : null}
    </Modal>
  );
}
