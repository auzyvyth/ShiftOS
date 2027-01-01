// CMP-PAIRS: the list of comparison pages, on /compare and at the foot of each /compare/<slug>. Pairs:
// config/comparePairs.js. Its own styles, so it sits right on either page.
import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { COMPARE_PAIRS, comparePairPath, pairName } from '../config/comparePairs';

export default function ComparePairLinks({ title, exclude }) {
  return (
    <nav className="cpl" aria-label={title}>
      <h2>{title}</h2>
      <ul>
        {COMPARE_PAIRS.filter((p) => p.slug !== exclude).map((p) => (
          <li key={p.slug}>
            <Link to={comparePairPath(p.slug)}><span>{pairName(p)}</span><ChevronRight size={18} aria-hidden="true" /></Link>
          </li>
        ))}
      </ul>
      <style>{CSS}</style>
    </nav>
  );
}

const CSS = `
  .cpl h2 { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 28px; letter-spacing: 1px; line-height: 1.05; margin: 0; padding: 34px 0 12px; border-bottom: 1px solid var(--cp-text, #0f1115); color: var(--cp-text, #0f1115); }
  .cpl h2::after { content: ''; display: block; width: 24px; height: 2px; background: #dc2626; margin-top: 6px; }
  .cpl ul { list-style: none; margin: 0; padding: 0; }
  .cpl a { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; border-bottom: 1px solid var(--cp-line, #eceef1); font-size: 15px; font-weight: 600; color: var(--cp-text, #0f1115); text-decoration: none; }
  .cpl svg { color: #6b7280; flex-shrink: 0; }
`;
