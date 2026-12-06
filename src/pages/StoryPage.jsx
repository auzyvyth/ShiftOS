// Drevo Stories (STORIES-1): the public page on a dealer's own site, <sub>.drevo.my/stories/<slug>,
// and the list at /stories. Reads ONLY get_dealer_story / get_dealer_stories (the frozen snapshot built at
// publish; never a buyer name, phone, price, loan or plate). A story whose buyer took it back, whose deal
// was undone, or whose dealer went private reads as not found. Crawlers get the same words from api/og.js.
import { Suspense, lazy, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet";
import { publicClient } from "../supabaseClient";
import useTenant, { getSubdomain } from "../hooks/useTenant";
import { withTimeout } from "../config/marketplaceConfig";
import { StorefrontError } from "../components/ErrorScreen";
import { themeOf, themeCss } from "../utils/storefrontTheme";
import { accentTheme } from "../utils/liveAccent";
import { chosenPageColor, PAGE_COLOR_DEFAULT } from "../utils/pageAccent";
import { sv } from "../components/storefront/sections/shared";
import StoryView, { storyPhotoUrl } from "../components/stories/StoryView";
import { carTitle, monthLabel, storyHeadline } from "../utils/storyRules";
import Footer from "../components/Footer";

const Header = lazy(() => import("../components/Header"));

const btn = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "12px 20px", borderRadius: 4,
  fontWeight: 700, fontSize: 14, textDecoration: "none",
};

export default function StoryPage() {
  const { slug } = useParams();
  const { tenant, loading: tenantLoading, error: tenantError } = useTenant();
  const sub = getSubdomain();
  const [state, setState] = useState({ loading: true, story: null, list: null, failed: false });

  useEffect(() => {
    if (!sub) { setState({ loading: false, story: null, list: null, failed: false }); return undefined; }
    let gone = false;
    setState((s) => ({ ...s, loading: true, failed: false }));
    const call = slug
      ? publicClient.rpc("get_dealer_story", { p_subdomain: sub, p_slug: slug })
      : publicClient.rpc("get_dealer_stories", { p_subdomain: sub });
    withTimeout(call, 10000)
      .then(({ data, error }) => {
        if (gone) return;
        if (error) { setState({ loading: false, story: null, list: null, failed: true }); return; }
        setState({ loading: false, failed: false, story: slug ? data || null : null, list: slug ? null : (Array.isArray(data) ? data : []) });
      })
      .catch(() => { if (!gone) setState({ loading: false, story: null, list: null, failed: true }); });
    return () => { gone = true; };
  }, [sub, slug]);

  if (!sub || (!tenantLoading && !tenant)) return <StorefrontError failed={!!tenantError} />;

  const accent = accentTheme(chosenPageColor(tenant) || PAGE_COLOR_DEFAULT).accent;
  const themeStyle = tenant ? themeCss(themeOf(tenant.storefront_layout), accent) : "";
  const siteName = tenant?.site_name || tenant?.dealership || "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const page = { background: sv("bg", "#0C0C0E"), color: sv("text", "#F0F0F0"), minHeight: "100vh" };
  const accentBtn = { ...btn, background: `var(--sf-theme-accent, ${accent})`, color: "#fff" };
  const quietBtn = { ...btn, background: sv("card", "#111113"), color: sv("text", "#F0F0F0"), border: `1px solid ${sv("border", "rgba(255,255,255,0.09)")}` };

  const s = state.story;
  let body;
  if (state.loading || tenantLoading) {
    body = <div style={{ padding: "120px 20px", textAlign: "center", color: sv("muted", "#9AA0AA") }}>Loading...</div>;
  } else if (state.failed) {
    return <StorefrontError failed />;
  } else if (slug && !s) {
    body = (
      <div style={{ padding: "120px 20px", textAlign: "center" }}>
        <Helmet><title>Story not found</title><meta name="robots" content="noindex" /></Helmet>
        <h1 style={{ fontFamily: "'Bebas Neue',sans-serif", fontWeight: 400, fontSize: 44, margin: 0 }}>This story is not here</h1>
        <p style={{ color: sv("muted", "#9AA0AA"), margin: "8px 0 22px" }}>It may have been taken down.</p>
        <Link to="/cars" style={accentBtn}>See the cars for sale</Link>
      </div>
    );
  } else if (slug) {
    const title = `${storyHeadline(s)} | ${siteName}`;
    const desc = `How ${siteName} prepared and delivered a ${carTitle(s.car)}${s.place ? ` in ${s.place}` : ""}: inspection, preparation and handover, published with the buyer's agreement.`;
    const img = s.photos?.[0]?.path ? storyPhotoUrl(s.photos[0].path, 1200) : "";
    const url = `${origin}/stories/${s.slug}`;
    const ld = {
      "@context": "https://schema.org", "@type": "Article", headline: storyHeadline(s), description: desc,
      datePublished: s.published_at, image: img ? [img] : undefined, mainEntityOfPage: url,
      author: { "@type": "Organization", name: siteName }, publisher: { "@type": "Organization", name: siteName },
    };
    body = (
      <>
        <Helmet>
          <title>{title}</title>
          <meta name="description" content={desc} />
          <link rel="canonical" href={url} />
          <meta property="og:type" content="article" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={desc} />
          {img && <meta property="og:image" content={img} />}
          <script type="application/ld+json">{JSON.stringify(ld)}</script>
        </Helmet>
        <StoryView story={s} theme="site" after={(
          <div className="sty-wrap" style={{ padding: "8px 20px 56px", display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link to="/cars" style={accentBtn}>See the cars for sale</Link>
            <Link to="/stories" style={quietBtn}>More stories</Link>
          </div>
        )} />
      </>
    );
  } else {
    const list = state.list || [];
    body = (
      <div style={{ maxWidth: 1120, margin: "0 auto", padding: "32px 20px 64px" }}>
        <Helmet>
          <title>{`Stories | ${siteName}`}</title>
          <meta name="description" content={`Cars ${siteName} prepared and delivered, published with each buyer's agreement.`} />
          <link rel="canonical" href={`${origin}/stories`} />
          {list.length === 0 && <meta name="robots" content="noindex" />}
        </Helmet>
        <h1 style={{ fontFamily: "'Bebas Neue',sans-serif", fontWeight: 400, fontSize: "clamp(38px,6vw,60px)", margin: 0, lineHeight: 1 }}>Delivered stories</h1>
        <p style={{ color: sv("muted", "#9AA0AA"), margin: "8px 0 24px", maxWidth: "62ch" }}>
          Cars {siteName} prepared and handed over, each published with the buyer's agreement.
        </p>
        {list.length === 0 ? (
          <p style={{ color: sv("muted", "#9AA0AA") }}>No stories yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
            {list.map((x) => (
              <Link key={x.slug} to={`/stories/${x.slug}`} style={{ textDecoration: "none", color: "inherit", background: sv("card", "#111113"),
                border: `1px solid ${sv("border", "rgba(255,255,255,0.09)")}`, borderRadius: 4, overflow: "hidden", display: "block" }}>
                {x.photo
                  ? <img src={storyPhotoUrl(x.photo, 600)} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block" }} />
                  : <div style={{ aspectRatio: "4/3", background: sv("bg2", "#0F0F11") }} />}
                <div style={{ padding: "12px 14px" }}>
                  <div style={{ fontWeight: 700 }}>{carTitle(x.car)}</div>
                  <div style={{ fontSize: 13, color: sv("muted", "#9AA0AA"), marginTop: 2 }}>
                    {[x.delivered_month && `Delivered ${monthLabel(x.delivered_month)}`, Number(x.days_to_delivery) >= 1 && Number(x.days_to_delivery) <= 120 && `${x.days_to_delivery} days to the keys`].filter(Boolean).join(" · ")}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={page}>
      {themeStyle && <style>{themeStyle}</style>}
      <Suspense fallback={null}><Header /></Suspense>
      <main id="main-content" style={{ paddingTop: 64 }}>{body}</main>
      <Footer />
    </div>
  );
}
