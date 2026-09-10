-- Los adicionales ahora suman tiempo al turno.
--
-- Sin esto, una clienta podia sumar tres adicionales y el turno se agendaba
-- con la duracion del servicio pelado: la profesional figuraba libre a una
-- hora en la que todavia estaba atendiendo, y el turno siguiente se
-- superponia. El default 0 deja el catalogo existente exactamente como
-- estaba: hasta que la duena cargue los minutos de cada adicional, nada
-- cambia de comportamiento.
ALTER TABLE "AddOn" ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 0;

-- Congelado en el turno junto al precio, por el mismo motivo que el nombre y
-- el importe: si manana el adicional cambia de duracion, un turno ya
-- agendado tiene que seguir midiendo lo que midio al reservarse.
ALTER TABLE "AppointmentAddOn" ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 0;
