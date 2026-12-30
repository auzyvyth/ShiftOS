import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

// The opt-out every notification email links to. No sign-in required — the
// person clicking it is in their inbox, not in the app, and an unsubscribe that
// demands a password is an unsubscribe that turns into a spam report.
//
// The token is checked by email_unsubscribe(p_token), a SECURITY DEFINER
// function that takes it as an ARGUMENT. It is deliberately not a policy or a
// view: those can only describe the token's SHAPE, which matches every row for
// anybody. See CLAUDE.md "A share token is a PASSWORD". Nothing here ever
// renders the token back, so the link cannot be replayed off the page.

export default function UnsubscribePage() {
  const [params] = useSearchParams();
  const token = params.get('t');
  // kind=alerts: a saved-search (price alert) email. Its token lives on the
  // alert row, so it goes through its own definer function.
  const isAlerts = params.get('kind') === 'alerts';
  // kind=news: a Drevo News email. Subscribers have no account, so the token
  // lives on news_subscribers and news_unsubscribe(p_token) checks it.
  const isNews = params.get('kind') === 'news';
  // kind=saved: a "your saved car was sold" email (saved_sold_prefs).
  const isSaved = params.get('kind') === 'saved';
  const [state, setState] = useState('working'); // working | done | bad

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!token) { setState('bad'); return; }
      const { data, error } = isNews
        ? await supabase.rpc('news_unsubscribe', { p_token: token })
        : isAlerts
        ? await supabase.rpc('price_alert_unsubscribe', { p_token: token })
        : isSaved
        ? await supabase.rpc('saved_sold_unsubscribe', { p_token: token })
        : await supabase.rpc('email_unsubscribe', { p_token: token });
      if (!alive) return;
      setState(!error && data === true ? 'done' : 'bad');
    })();
    return () => { alive = false; };
  }, [token, isAlerts, isNews, isSaved]);

  return (
    <div style={{ minHeight:'100vh', background:'#080C14', display:'flex', alignItems:'center', justifyContent:'center', padding:'24px 16px', fontFamily:'system-ui,sans-serif' }}>
      <div style={{ width:'100%', maxWidth:420, background:'#0f1420', border:'1px solid rgba(255,255,255,0.10)', borderRadius:16, padding:'28px 24px', textAlign:'center' }}>
        {state === 'working' && (
          <p style={{ margin:0, fontSize:14, color:'rgba(255,255,255,0.65)' }}>Turning these emails off…</p>
        )}
        {state === 'done' && (
          <>
            <p style={{ margin:'0 0 8px', fontSize:17, fontWeight:700, color:'#f3f4f6' }}>Done</p>
            <p style={{ margin:'0 0 20px', fontSize:13.5, lineHeight:1.6, color:'rgba(255,255,255,0.60)' }}>
              {isNews
                ? 'You are off the Drevo News list. We will not send you car news emails again.'
                : isAlerts
                ? 'We will not email you about new cars matching your saved searches again.'
                : isSaved
                ? 'We will not email you when a car you saved is sold.'
                : 'We will not email you about unread messages or waiting leads again. You will still see everything when you open the app.'}
            </p>
          </>
        )}
        {state === 'bad' && (
          <>
            <p style={{ margin:'0 0 8px', fontSize:17, fontWeight:700, color:'#f3f4f6' }}>That link did not work</p>
            <p style={{ margin:'0 0 20px', fontSize:13.5, lineHeight:1.6, color:'rgba(255,255,255,0.60)' }}>
              {isNews
                ? 'It may have already been used. If you still get Drevo News, reply to any of our emails and we will take you off the list.'
                : isSaved
                ? 'It may be an old link. You can remove the car from your saved cars, or write to legal@drevo.my.'
                : 'It may have already been used. You can turn these emails off from your account settings instead.'}
            </p>
          </>
        )}
        <Link to="/" style={{ display:'inline-block', padding:'10px 18px', borderRadius:9, background:'#dc2626', color:'#fff', fontSize:13.5, fontWeight:700, textDecoration:'none' }}>
          Back to Drevo
        </Link>
      </div>
    </div>
  );
}
