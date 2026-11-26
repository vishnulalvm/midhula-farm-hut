/**
 * Business details — the single place to edit contact information.
 *
 * Anything left as `null` is shown on the site as "to be confirmed"
 * rather than guessed. Fill these in and the whole site updates.
 */
export const business = {
  name: 'Midhula Farm Hut',
  tagline: 'Discover the beauty beneath the water.',
  instagramHandle: 'midhula_farm_hut',
  instagramUrl: 'https://www.instagram.com/midhula_farm_hut/',

  /** WhatsApp number in international format, digits only, e.g. "919876543210". */
  whatsappNumber: null as string | null,
  /** Phone number as you want it displayed, e.g. "+91 98765 43210". */
  phoneDisplay: null as string | null,
  email: null as string | null,
  /** Short address or area, e.g. "Town, District, Kerala". */
  location: null as string | null,
  /** Google Maps link for the location. */
  mapsUrl: null as string | null,
  /** e.g. "Mon–Sat, 9 am – 7 pm". */
  hours: null as string | null,
};

export type Business = typeof business;
