/**
 * Serialization contract between the Prisma layer and the client
 * components. These started as mock shapes before the DB existed; the
 * models are live now and `lib/queries/*` maps rows into these types,
 * deliberately narrower than the Prisma models (no timestamps, Decimal
 * already converted to number) so nothing DB-specific crosses into a
 * client component. Components read from lib/queries, not from here.
 */

export type ServiceMode = 'individual' | 'group';

export type Service = {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  benefits: string[];
  durationMinutes: number;
  mode: ServiceMode;
  capacity: number | null;
  price: number | null;
  /** Whether the selected service may show its price inside the quote flow. */
  priceVisible: boolean;
  image: string | null;
  professionalIds: string[];
  active: boolean;
  featured: boolean;
  displayOrder: number;
};

export type Professional = {
  id: string;
  slug: string;
  name: string;
  specialty: string;
  bio: string;
  image: string | null;
  active: boolean;
  visibleOnLanding: boolean;
  displayOrder: number;
};

/**
 * Lo mínimo que necesitan las superficies donde una profesional se ELIGE, no
 * donde se la presenta.
 *
 * Todo lo que un Server Component le pasa como prop a un Client Component se
 * serializa entero dentro del HTML y se lee en "ver código fuente", aunque no
 * se renderice. El array completo de `Professional` viajaba a la grilla de
 * servicios y al widget de reservas con `bio`, `slug`, `image` y
 * `displayOrder` de todas — incluidas las que la dueña marcó como ocultas.
 * Es la misma clase de fuga que ya se había cerrado con `priceVisible` y con
 * `publicFooter`, sólo que en otra prop.
 */
export type BookableProfessional = Pick<Professional, 'id' | 'name' | 'specialty' | 'active'>;
