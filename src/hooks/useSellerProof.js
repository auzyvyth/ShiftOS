import { useState, useEffect } from "react";
import { publicClient } from "../supabaseClient";

// Two public counts for /for-salesmen (SELLER-PROOF): sellers on Drevo and how
// many pay. Counts only, from get_seller_proof(). null until the real numbers
// land, and stays null on any failure: the page then shows nothing, never a 0.
let _cache = null;
let _promise = null;

export default function useSellerProof() {
  const [proof, setProof] = useState(_cache);
  useEffect(() => {
    let active = true;
    if (_cache) return undefined;
    if (!_promise) {
      _promise = publicClient.rpc("get_seller_proof").then(({ data, error }) => {
        const ok = !error && data && Number.isFinite(data.sellers) && Number.isFinite(data.paying);
        if (ok) _cache = { sellers: data.sellers, paying: data.paying, cars: Number.isFinite(data.cars) ? data.cars : null };
        else _promise = null;
        return _cache;
      }).catch(() => { _promise = null; return null; });
    }
    _promise.then((v) => { if (active && v) setProof(v); });
    return () => { active = false; };
  }, []);
  return proof;
}
