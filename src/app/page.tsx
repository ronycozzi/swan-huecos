import { PublicHome } from '@/components/public/public-home';

/**
 * Prerenderizada, no dinámica.
 *
 * Era `force-dynamic` con el argumento de que si no, las ediciones del panel
 * no se verían sin rebuild. Ese razonamiento tenía un agujero: las doce
 * llamadas a `revalidatePath('/')` que ya existen en admin-services,
 * admin-professionals, admin-schedule, admin-add-ons y site-content invalidan
 * la entrada prerenderizada de esta ruta — sólo que sobre una ruta
 * force-dynamic no hacen absolutamente nada. O sea que la plomería de
 * invalidación estaba escrita y muerta, y a cambio cada visita pagaba 12
 * consultas a Postgres (medidas) más, en arranque en frío, el boot del
 * runtime y el handshake de conexión antes del primer byte.
 *
 * Con esto, quien sólo mira la landing —la mayoría del tráfico, que entra
 * desde el link de la bio— no invoca la función en absoluto. Quien reserva
 * paga el arranque en frío igual, pero después del primer toque y no antes
 * de ver la página.
 *
 * `revalidate` NO es una cota de cuán vieja puede ser la página servida:
 * Next sirve la versión vieja y regenera atrás (stale-while-revalidate), así
 * que la visitante que dispara la regeneración todavía ve la anterior. Está
 * para el único camino que nadie invalida: editar la base por afuera del
 * panel (seed, psql, un script). Las ediciones del panel se ven en la visita
 * siguiente, no dentro de una hora.
 */
export const revalidate = 3600;

export default function Home() {
  return <PublicHome locale="es" />;
}
