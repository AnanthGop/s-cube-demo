/**
 * Normalizes the city input and derives the state that should be stored for it.
 * This keeps location-master behavior predictable: city is the source of truth.
 *
 * @param {string} rawCity
 * @param {(city: string) => string} lookupState
 * @returns {{ city: string; state: string; autoFilled: boolean }}
 */
export function resolveCityStateChange(rawCity, lookupState) {
  const city = rawCity.trim().toUpperCase();

  if (!city) {
    return {
      city: '',
      state: '',
      autoFilled: false,
    };
  }

  const state = lookupState(city);

  return {
    city,
    state,
    autoFilled: Boolean(state),
  };
}
