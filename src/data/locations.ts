// Places that can be used as `location` in projects.ts and companies.ts.
// Only places used by a company appear on the map. To add one, give it a name and the
// latitude/longitude where its marker should sit.
const locations = {
  "California, USA": { lat: 37.8, lng: -122.4 },
  "Minnesota, USA": { lat: 45, lng: -93.3 },
  "New Mexico, USA": { lat: 35.7, lng: -105.9 },
  "New York, USA": { lat: 40.7, lng: -74 },
  "Tennessee, USA": { lat: 36.2, lng: -86.8 },
  "Texas, USA": { lat: 31, lng: -99 },
  Australia: { lat: -25, lng: 134 },
  "Sydney, Australia": { lat: -33.9, lng: 151.2 },
  Canada: { lat: 43.7, lng: -79.4 },
  Germany: { lat: 51, lng: 10 },
  Hungary: { lat: 47.5, lng: 19 },
  India: { lat: 21, lng: 78 },
  Singapore: { lat: 1.35, lng: 103.8 },
  "United Arab Emirates": { lat: 25.2, lng: 55.3 },
  "United Kingdom": { lat: 51.5, lng: -0.1 },
};

export type Place = keyof typeof locations;

/** Where you work from; the globe draws an arc from here to each company */
export const home: Place = "India";

export default locations;
