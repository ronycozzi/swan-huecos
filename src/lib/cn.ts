import clsx, { type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * clsx for conditionals, then tailwind-merge to resolve conflicts.
 *
 * The merge step is not cosmetic. Every component here appends the caller's
 * `className` after its own defaults, but with clsx alone BOTH conflicting
 * utilities survive into the class attribute and the winner is decided by
 * byte order in the generated stylesheet — invisible from the call site and
 * dependent on Tailwind's alphabetical emission.
 *
 * That produced a real, shipped bug: the header's CTA is
 * `<Button className="hidden sm:inline-flex">`, but Button's own base
 * already contains `inline-flex`. `.inline-flex` is emitted after `.hidden`,
 * so `hidden` lost and the button rendered on every phone — beside the
 * hamburger, duplicating the CTA already inside the mobile menu.
 *
 * It also silently protected an unrelated landmine: ConfirmDialog's
 * `tone="danger"` overrides a primary Button's `bg-champagne-dark` only
 * because "champagne" happens to sort before "danger". Renaming that token
 * to anything after `d` would have reverted every destructive confirmation
 * button to champagne, with no type error and no visual warning.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
