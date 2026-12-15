// Dashboard checklist: what is still missing for Google (agentSeoIssues), as STEPS. Each step says what the thing is, why it
// helps, what to do, and has its own button that opens the exact Settings screen and highlights the field (onGo(section, fieldId)).
// It only LISTS the gaps; it never writes a bio or any text for the seller. Hidden when nothing is missing.
// Every field named here exists: name, social media name and bio in Settings > Public Profile; city and state in Settings > Contact & Location.
// The "page title" is not a field: Drevo builds it from the name, business, social media name and city, so its step points at the city.
import { useTranslation } from 'react-i18next';
import { premiumDark as PD } from '../theme/tokens';
import { agentSeoIssues, agentPageTitle, TITLE_LIMIT, DESC_LIMIT } from '../utils/agentSeo';
import { cleanNickname, nicknameProblem } from '../utils/nickname';

// issue -> [copy key, Settings section, field id]
const WHERE = {
  name: ['name', 'profile', 'sp-name-field'],
  nickname: ['nickname', 'profile', 'sp-nick-field'],
  bio: ['bio', 'profile', 'sp-bio-field'],
  location: ['location', 'contact', 'sp-city-field'],
  title: ['title', 'contact', 'sp-city-field'],
};

export default function SeoChecklist({ profile, onGo, lang = 'ms' }) {
  const { t } = useTranslation();
  if (!profile) return null;
  const typed = { ...profile, nickname: nicknameProblem(profile.nickname) ? '' : cleanNickname(profile.nickname) };
  const issues = agentSeoIssues(typed).filter((i) => WHERE[i.key]);
  if (!issues.length) return null;
  const title = agentPageTitle({ ...typed, slug: profile.slug }, undefined, lang);
  return (
    <div style={{ padding: 18, background: PD.card, borderRadius: PD.radius.card, minWidth: 0 }}>
      <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: PD.text }}>{t('seo2.h')}</p>
      <p style={{ margin: '4px 0 0', fontSize: 12.5, lineHeight: 1.5, color: PD.textMuted }}>{t('seo2.intro')}</p>
      <ol style={{ margin: '14px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {issues.map((i, n) => {
          const [ck, section, field] = WHERE[i.key];
          const k = i.kind ? `${ck}${i.kind[0].toUpperCase()}${i.kind.slice(1)}` : ck; // nameMissing, bioLong ...
          const vars = { title, len: title.length, max: TITLE_LIMIT, desc: DESC_LIMIT };
          return (
            <li key={`${i.key}-${i.kind || ''}`} style={{ display: 'flex', gap: 10, minWidth: 0 }}>
              <span aria-hidden style={{ width: 22, height: 22, borderRadius: '50%', background: PD.raised, color: PD.textSec, fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>{n + 1}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: PD.text, overflowWrap: 'anywhere' }}>{t(`seo2.${k}.t`, vars)}</p>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, lineHeight: 1.5, color: PD.textSec, overflowWrap: 'anywhere' }}>{t(`seo2.${k}.w`, vars)}</p>
                <p style={{ margin: '3px 0 0', fontSize: 12.5, lineHeight: 1.5, color: PD.text, overflowWrap: 'anywhere' }}>{t(`seo2.${k}.d`, vars)}</p>
                {onGo && (
                  <button type="button" onClick={() => onGo(section, field)}
                    style={{ marginTop: 8, minHeight: 36, padding: '0 14px', borderRadius: PD.radius.pill, border: 'none', background: PD.raised, color: PD.text, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                    {t(`seo2.go.${section}`)}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
