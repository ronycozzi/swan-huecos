# Huecos

Parte del panel de Swan Estética que ayuda a volver a vender los turnos que se
cancelan. El uso está explicado en [`MANUAL.md`](../MANUAL.md).

## Arrancar

Con Node 22 o más nuevo y Docker abierto:

```bash
npm install && npm run demo
```

Crea un `.env` con claves al azar si no hay, levanta Postgres, crea las tablas,
carga una agenda inventada y abre el panel en <http://localhost:3100/admin/huecos>.
Se entra con `admin@swanestetica.dev` / `swan-admin-dev-2026`.

## El problema

Cuando alguien cancela, la dueña se entera por WhatsApp, y para llenar ese lugar
tiene que acordarse de quién le había pedido un turno, si ese servicio entra en
el tiempo que quedó y si la persona puede a esa hora. Muchas veces el lugar
queda vacío.

## Qué se hizo

- **Huecos:** los turnos cancelados de los próximos 30 días que siguen libres,
  dibujados sobre el día de cada profesional, con quién de la espera entra ahí.
- **Dar el turno** en un paso: crea el turno, lo une al cancelado y saca a la
  persona de la espera.
- **Lista de espera** con búsqueda por nombre.
- **Reservas:** filtros por estado y día, y páginas.
- **Panel principal:** aviso de cuántos lugares quedaron libres.

**Lo que ya existía.** El sitio público, el inicio de sesión, los servicios, las
profesionales, los horarios, el calendario, el motor que decide si un horario
está libre y los componentes visuales son del proyecto Swan Estética, anteriores
a este trabajo. Lo nuevo empieza en el commit «modelo de lista de espera y
vínculo de turno recuperado».

## Dónde se ve cada punto

| Punto del núcleo | Dónde se demuestra |
|---|---|
| 1. TypeScript estricto, sin `any` | `tsconfig.json` (`strict`), `npm run typecheck`, `npm run lint` |
| 2. Misma validación en formulario y API | `src/lib/gaps/schema.ts`, usado en `waitlist-form.tsx` y en `http.ts`. Prueba «rechaza datos inválidos con el mismo mensaje que muestra el formulario» en `api.test.ts` |
| 3. Cambio adelantado que se deshace | `assign` en `gaps-board.tsx`. Para provocarlo: abrir `/admin/huecos?fallar=1` y dar un turno. Prueba «si el servidor falla…» en `tests/huecos.spec.ts` |
| 4. Filtros y página en la URL | `use-url-state.ts`. Prueba «los filtros y la página quedan en el link…» |
| 5. Se descartan respuestas viejas | `use-request.ts`, usado por el buscador de la espera. Prueba «si las respuestas llegan en desorden…» en `use-request.test.ts` |
| 6. Carga, error y vacío | `gaps-board.tsx` y `waitlist-panel.tsx`. Prueba «cuando no hay resultados o falla la carga…» |
| 7. Sólo con teclado | Prueba «sólo con teclado…», que llega a cada control con Tab y comprueba que el foco se vea |
| 8. Punta a punta y un comando | `tests/huecos.spec.ts` y `npm run demo` |

`?fallar=1` no hace nada en producción: el servidor ignora ese pedido.

## Pruebas

```bash
npm test                                                   # unidad e integración, usa la base local
npx playwright install chromium                            # una sola vez
npx playwright test tests/huecos.spec.ts --project=chromium
```

Playwright levanta su propio servidor: antes hay que cerrar `npm run demo`.

## Decisiones

- **Un hueco no se guarda, se calcula.** Es un turno cancelado cuyo horario sigue
  libre según el mismo motor que autoriza las reservas. Si alguien reserva ese
  horario desde la web, el hueco desaparece solo.
- **Dar el turno es una transacción `Serializable`** que vuelve a revisar todo.
  Además `recoveredFromId` es único en la base. Con dos pedidos a la vez gana uno.
- **No hace falta que sea el mismo servicio.** Alcanza con que esa profesional lo
  haga y con que entre en el tiempo libre.
- **El cambio adelantado se anota aparte** y no sobre la lista que mandó el
  servidor. Deshacerlo es borrar la anotación.
- **Rutas HTTP y no Server Actions**, que es lo que usa el resto del panel: acá
  hay que cortar búsquedas viejas y poder probar la API sola. Corren en Node.js
  dentro de Next.
- **Los datos de la persona no se copian** en la lista de espera, así el borrado
  a pedido que ya tenía el sistema también los alcanza.

## Para más adelante

WhatsApp automático (hoy abre el chat con el mensaje escrito), que la clienta
acepte el lugar sola, señas, clases grupales con varios cupos, varias sucursales
y reportes de plata recuperada.

## Uso de IA

- **Herramienta:** Claude (Anthropic).
- **Para qué:** escribió la mayor parte del código, las pruebas y estos
  documentos, a partir de la idea, las decisiones de alcance y las correcciones
  de Rony. Los commits hechos con su ayuda la nombran como coautora.
- **Algo que propuso y se corrigió:** la primera versión era una aplicación
  aparte, con un diseño genérico y sin relación con nada. Rony la rechazó y pidió
  hacerla con la estética de Swan y adentro de su CRM. Eso cambió también lo
  técnico: en vez de una base propia, usa la agenda real y el motor de horarios
  que ya existía.

<!-- PENDIENTE (Rony): sumar un ejemplo de código que hayas revisado y cambiado vos. -->
