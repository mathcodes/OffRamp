declare module "zipcodes" {
  interface ZipInfo { zip: string; latitude: number; longitude: number; city: string; state: string; country: string }
  export function lookup(zip: string | number): ZipInfo | undefined;
  export function lookupByName(city: string, state: string): ZipInfo[];
  export function distance(a: string | number, b: string | number): number | null;
}
