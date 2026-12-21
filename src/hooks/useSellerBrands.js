import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabaseClient";
import { sellerBrands } from "../utils/newCars";

// MULTI-BRAND (owner, 2026-12-21): the new-car brands a seller sells, for Settings > New cars
// (components/newcar/MyNewModels.jsx) and Add car > New (components/newcar/CarKindChooser.jsx).
//
// Where this connects: profiles.new_car_brands (migration 20261227a). Not every page loads that
// column with the profile (Lite selects named columns), so when the profile object has no list
// this reads it once. If the column does not exist yet (migration not run) the read fails and the
// main brand, profiles.new_car_brand, is the whole list, which is how the app worked before.
// Returns [brands, setBrands]: call setBrands after saving so the screen updates at once.
export default function useSellerBrands(profile) {
  const [brands, setBrandsState] = useState(() => sellerBrands(profile));
  const hasList = Array.isArray(profile?.new_car_brands);

  useEffect(() => {
    setBrandsState(sellerBrands(profile));
    if (hasList || !profile?.id) return undefined;
    let alive = true;
    supabase.from("profiles").select("new_car_brands").eq("id", profile.id).maybeSingle()
      .then(({ data, error }) => {
        if (!alive || error || !Array.isArray(data?.new_car_brands)) return;
        setBrandsState(sellerBrands({ ...profile, new_car_brands: data.new_car_brands }));
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.new_car_brand, hasList, hasList ? profile.new_car_brands.join("|") : ""]);

  const setBrands = useCallback((list) => setBrandsState(sellerBrands({ new_car_brands: list })), []);
  return [brands, setBrands];
}
