-- Swan's presentation catalog keeps prices out of the landing cards and
-- shows them only inside the booking quote. The pre-launch demo rows used
-- the old "hide everywhere" policy, so enable their existing stored values
-- for that quote. Future administrators can turn each service off again in
-- /admin/servicios without exposing a price on the landing.
UPDATE "Service"
SET "priceVisible" = true
WHERE "price" IS NOT NULL
  AND "priceVisible" = false;
