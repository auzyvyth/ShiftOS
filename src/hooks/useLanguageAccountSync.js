import { useEffect } from "react";
import i18n from "../i18n/config";
import { supabase } from "../supabaseClient";
import { getChosenLang, normalizeLang } from "../i18n/langPrefs";

// Carries the BM/EN choice onto the account, so a buyer or seller who signs up
// or signs in keeps reading in the language they picked, on any device.
//
//  - This device has an explicit choice  -> it wins; copied to the account.
//  - This device has none, account has one -> the account's language is applied.
//  - Neither -> stays Malay (the default).
//
// Stored in auth user_metadata.lang ("ms" | "en"): no database change. It is a
// display preference only. It is user-editable, so nothing may ever trust it for
// access, and it is read through normalizeLang, which accepts only ms or en.
export function useLanguageAccountSync() {
  useEffect(() => {
    let uid = null;
    let remote = null;
    let anon = false;

    const push = async (lang) => {
      if (!uid || anon || remote === lang) return;
      remote = lang;
      try {
        await supabase.auth.updateUser({ data: { lang } });
      } catch {
        remote = null; // try again on the next change
      }
    };

    const apply = (session) => {
      const user = session?.user || null;
      uid = user?.id || null;
      anon = !!user?.is_anonymous;
      remote = normalizeLang(user?.user_metadata?.lang);
      if (!uid || anon) return;
      const local = getChosenLang();
      if (local) {
        if (local !== remote) push(local);
      } else if (remote && remote !== normalizeLang(i18n.language)) {
        i18n.changeLanguage(remote);
      }
    };

    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => { if (!cancelled) apply(data?.session); });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") { uid = null; remote = null; return; }
      // Deferred: never call back into supabase from inside its own auth callback.
      if (event === "SIGNED_IN" || event === "INITIAL_SESSION") setTimeout(() => apply(session), 0);
    });

    // A button press while signed in updates the account straight away. Only an
    // explicit choice is copied: ?lng= or an automatic call is a view, not a pick.
    const onLang = (lng) => {
      const c = normalizeLang(lng);
      if (c && getChosenLang() === c) push(c);
    };
    i18n.on("languageChanged", onLang);

    return () => {
      cancelled = true;
      sub?.subscription?.unsubscribe();
      i18n.off("languageChanged", onLang);
    };
  }, []);
}
