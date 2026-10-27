// Server-only ZIP geocoding (offline dataset from the `zipcodes` package).
import * as zipcodes from "zipcodes";

export interface Point { lat: number; lng: number; city: string; state: string; zip: string }

export function lookupZip(zip: string | null | undefined): Point | null {
  if (!zip) return null;
  const z = zipcodes.lookup(String(zip).slice(0, 5));
  return z ? { lat: z.latitude, lng: z.longitude, city: z.city, state: z.state, zip: z.zip } : null;
}

export function lookupCity(city: string | null | undefined, state: string | null | undefined): Point | null {
  if (!city || !state) return null;
  const hits = zipcodes.lookupByName(city.trim(), state.trim().toUpperCase());
  const z = hits?.[0];
  return z ? { lat: z.latitude, lng: z.longitude, city: z.city, state: z.state, zip: z.zip } : null;
}

export function milesBetween(a: Point, b: Point): number {
  const R = 3958.8;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
