-- Índice para las dos consultas calientes de Notification.
--
-- El único índice era (status, attemptedAt). Las dos consultas que más
-- corren filtran ADEMÁS por channel, que no estaba en ninguno:
--
--   * el despachador, después de CADA reserva pública, pide
--     `channel IN ('staff','email') AND status ... ORDER BY createdAt LIMIT 25`;
--   * el badge del nav, en CADA carga de CADA página del panel, pide
--     `channel = 'staff' AND status IN (...)`.
--
-- Como `logNotification` escribe una fila `whatsapp`/`pending` por reserva y
-- no hay proveedor de WhatsApp conectado, ese conjunto crece para siempre.
-- Postgres entraba por status='pending', recorría todas las filas de WhatsApp
-- que existieron alguna vez, iba al heap a mirar channel y descartaba casi
-- todas. Con ~20 reservas por día son unas 7.200 filas al año, y el costo
-- sube solo.
CREATE INDEX IF NOT EXISTS "Notification_channel_status_createdAt_idx"
  ON "Notification" ("channel", "status", "createdAt");

-- Índice redundante desde la migración 20260806180000, que agregó el UNIQUE
-- sobre la misma columna. Un índice único ya sirve para todo lo que servía
-- éste, así que lo único que aportaba era costo de escritura en cada
-- `client.upsert` del flujo de reserva. Además `schema.prisma` declara
-- `phone String @unique` sin `@@index([phone])`, o sea que la base y el
-- schema estaban desincronizados y el próximo `prisma migrate dev` lo iba a
-- proponer como drift, en un diff que puede arrastrar los índices parciales
-- escritos a mano.
DROP INDEX IF EXISTS "Client_phone_idx";
