// Stands in for src/hooks/useSavedCars.js in the harness (it needs react-query + a session).
export function useSavedCars() { return { isSaved: () => false, toggleSave: () => {} }; }
export default useSavedCars;
