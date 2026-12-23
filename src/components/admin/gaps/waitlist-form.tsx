'use client';

import { useRef, useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { useLocale } from '@/components/i18n/locale-provider';
import { messageOf, request, RequestError } from '@/lib/gaps/client';
import {
  createdSchema,
  fieldErrors,
  newWaitlistEntrySchema,
  type NewWaitlistEntry,
} from '@/lib/gaps/schema';
import { getAdminMessages, localizeAdminActionError } from '@/lib/i18n/admin-messages';

type WaitlistFormProps = {
  open: boolean;
  onClose: () => void;
  onAdded: (entry: NewWaitlistEntry) => void;
  services: { id: string; name: string }[];
  simulateFailure: boolean;
};

const FORM_ID = 'sumar-a-la-espera';

export function WaitlistForm({
  open,
  onClose,
  onAdded,
  services,
  simulateFailure,
}: WaitlistFormProps) {
  const locale = useLocale();
  const { text: t } = getAdminMessages(locale);
  const formRef = useRef<HTMLFormElement>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const errorOf = (name: string) =>
    fields[name] ? localizeAdminActionError(fields[name], locale) : undefined;

  function showFieldErrors(next: Record<string, string>) {
    setFields(next);
    const first = Object.keys(next)[0];
    formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(undefined);

    // Mismo esquema que valida el servidor: acá evita el viaje, allá decide.
    const parsed = newWaitlistEntrySchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );
    if (!parsed.success) {
      showFieldErrors(fieldErrors(parsed.error));
      return;
    }

    setFields({});
    setSaving(true);
    try {
      await request('/api/admin/espera', createdSchema, {
        method: 'POST',
        body: parsed.data,
        simulateFailure,
      });
      formRef.current?.reset();
      onAdded(parsed.data);
    } catch (cause) {
      if (cause instanceof RequestError && Object.keys(cause.fields).length > 0) {
        showFieldErrors(cause.fields);
      } else {
        setError(messageOf(cause));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('Sumar a la espera', 'Add to the waiting list')}
      footer={
        <>
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('Cerrar', 'Close')}
          </Button>
          <Button type="submit" form={FORM_ID} size="sm" disabled={saving}>
            {saving ? t('Guardando…', 'Saving…') : t('Sumar', 'Add')}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        ref={formRef}
        onSubmit={submit}
        noValidate
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        {error ? (
          <ErrorState className="sm:col-span-2" title={localizeAdminActionError(error, locale)} />
        ) : null}
        <Input
          label={t('Nombre', 'First name')}
          name="firstName"
          autoComplete="off"
          required
          error={errorOf('firstName')}
        />
        <Input
          label={t('Apellido', 'Last name')}
          name="lastName"
          autoComplete="off"
          required
          error={errorOf('lastName')}
        />
        <Input
          className="sm:col-span-2"
          label={t('Teléfono', 'Phone')}
          name="phone"
          type="tel"
          autoComplete="off"
          required
          hint={t('Con código de área.', 'Include the area code.')}
          error={errorOf('phone')}
        />
        <Select
          label={t('Qué quiere hacerse', 'Service')}
          name="serviceId"
          defaultValue=""
          required
          error={errorOf('serviceId')}
        >
          <option value="">{t('Elegir', 'Choose')}</option>
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </Select>
        <Select
          label={t('Cuándo puede', 'When')}
          name="window"
          defaultValue="any"
          error={errorOf('window')}
        >
          <option value="any">{t('Cualquier horario', 'Any time')}</option>
          <option value="morning">{t('A la mañana', 'Mornings')}</option>
          <option value="afternoon">{t('A la tarde', 'Afternoons')}</option>
        </Select>
      </form>
    </Modal>
  );
}
