/**
 * Outbound delivery for notifications.
 *
 * Everything upstream of this file already worked: `logNotification` wrote
 * a row for every booking, confirmation and cancellation. Nothing ever read
 * those rows. A client could book, be told "Reserva confirmada", and the
 * salon would find out only if somebody happened to open the panel.
 *
 * Email over HTTP rather than SMTP, deliberately: SMTP means a new
 * dependency (nodemailer) and a long-lived socket in a request handler,
 * while this is one `fetch`. Resend's REST API is the concrete
 * implementation because its request shape is trivial; swapping in another
 * provider means editing `sendEmail` alone.
 *
 * With nothing configured, `resolveTransport()` returns null and the
 * dispatcher leaves rows pending — which is what makes the panel's
 * "reservas sin avisar" block the fallback channel rather than a
 * decoration. There is no silent failure mode here: either a provider is
 * configured and rows move to `sent`, or they stay visibly pending.
 */
export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export type EmailTransport = {
  name: string;
  send: (message: EmailMessage) => Promise<void>;
};

export type TransportStatus =
  | { configured: true; provider: string; from: string; staffInbox: string | null }
  | { configured: false; missing: string[] };

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** The salon's own inbox — where "te reservaron un turno" goes. */
export function staffInbox(): string | null {
  return env('NOTIFY_EMAIL_TO') ?? null;
}

/**
 * Read at call time, not at module scope: these are plain server env vars
 * (no NEXT_PUBLIC_ prefix, so nothing is inlined at build), and reading
 * them lazily means adding the key to a running container takes effect on
 * the next dispatch instead of the next deploy.
 */
export function resolveTransport(): EmailTransport | null {
  const apiKey = env('RESEND_API_KEY');
  const from = env('NOTIFY_EMAIL_FROM');
  if (!apiKey || !from) return null;

  return {
    name: 'resend',
    async send({ to, subject, text }) {
      const response = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to, subject, text }),
        // Without a timeout a hung provider would hold the dispatch open
        // indefinitely; the caller runs this after the booking has already
        // committed, so slowness here must never become the client's
        // problem.
        signal: AbortSignal.timeout(10_000),
      });

      if (!response.ok) {
        // The body carries the provider's actual reason (bad key,
        // unverified sender domain, invalid recipient). Surfacing it is the
        // difference between a debuggable failure and "no llegó el mail".
        const detail = await response.text().catch(() => '');
        throw new Error(
          `resend respondió ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`,
        );
      }
    },
  };
}

/** Shown in /admin/publicacion so the operator can see whether this is live. */
export function transportStatus(): TransportStatus {
  const missing: string[] = [];
  if (!env('RESEND_API_KEY')) missing.push('RESEND_API_KEY');
  if (!env('NOTIFY_EMAIL_FROM')) missing.push('NOTIFY_EMAIL_FROM');
  if (missing.length > 0) return { configured: false, missing };

  return {
    configured: true,
    provider: 'resend',
    from: env('NOTIFY_EMAIL_FROM')!,
    staffInbox: staffInbox(),
  };
}
