// Dashboard checklist: what is still missing for Google (agentSeoIssues). It only LISTS
// the gaps; it never writes a bio or any text for the seller. Hidden when nothing is missing.
import { useTranslation } from 'react-i18next';
import { premiumDark as PD } from '../theme/tokens';
import { agentSeoIssues } from '../utils/agentSeo';
import { cleanNickname, nicknameProblem } from '../utils/nickname';

const KEYS = ['name', 'nickname', 'bio', 'location', 'title'];

export default function SeoChecklist({ profile, onFix }) {
  const { t } = useTranslation();
  if (!profile) return null;
  const typed = { ...profile, nickname: nicknameProblem(profile.nickname) ? '' : cleanNickname(profile.nickname) };
  const issues = agentSeoIssues(typed).filter((i) => KEYS.includes(i.key));
  if (!issues.length) return null;
  return (
    <div style={{ padding: 18, background: PD.card, borderRadius: PD.radius.card, minWidth: 0 }}>
      <p style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 600, color: PD.text }}>{t('sp2.seo.h')}</p>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {issues.map((i) => (
          <li key={i.key} style={{ display: 'flex', gap: 8, fontSize: 13, color: PD.textSec, lineHeight: 1.5, minWidth: 0 }}>
            <span aria-hidden style={{ width: 14, height: 14, border: `1.5px solid ${PD.textMuted}`, borderRadius: 4, marginTop: 3, flexShrink: 0 }} />
            <span style={{ overflowWrap: 'anywhere' }}>{t(`sp2.seo.${i.key}`)}</span>
          </li>
        ))}
      </ul>
      {onFix && (
        <button type="button" onClick={onFix} style={{ marginTop: 12, background: 'none', border: 'none', padding: 0, color: PD.text, fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
          {t('sp2.seo.fix')}
        </button>
      )}
    </div>
  );
}
