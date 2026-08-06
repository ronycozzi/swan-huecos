/**
 * Shapes mirror the future Prisma models (see project brief §MODELO DE DATOS
 * INICIAL) so this mock layer is a drop-in replacement target, not a
 * throwaway shortcut. Components must read from lib/data, never hardcode
 * service/professional content inline.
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
  active: boolean;
  visibleOnLanding: boolean;
  displayOrder: number;
};
