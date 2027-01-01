import companies from "@/data/companies";
import locations, { type Place } from "@/data/locations";

// Groups company names by their `location`, ready to plot on a map or globe
const companiesByPlace = () => {
  const namesByPlace = new Map<Place, string[]>();
  companies.forEach(({ name, location }) => {
    if (!location) return;
    if (!locations[location]) {
      throw new Error(`"${name}" uses "${location}", which is not in locations.ts`);
    }
    namesByPlace.set(location, [...(namesByPlace.get(location) ?? []), name]);
  });

  return [...namesByPlace].map(([place, names]) => ({
    place,
    names,
    ...locations[place],
  }));
};

export default companiesByPlace;
