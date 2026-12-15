import { useTranslation } from 'react-i18next';
import useSellerProof from '../hooks/useSellerProof';
import { roundSellers, roundCars } from '../utils/sellerProof';

// SELLER-PROOF: one honest line, counted from the database and rounded down.
// Nothing renders until the numbers are real (no 0, no guess).
export default function SellerProofLine({ style, className }) {
  const { t } = useTranslation();
  const proof = useSellerProof();
  const n = roundSellers(proof?.sellers);
  if (n == null) return null;
  const c = roundCars(proof?.cars);
  return (
    <p className={className} style={{ minWidth: 0, overflowWrap: 'anywhere', ...style }}>
      {c != null ? t('sp2.line', { n, c }) : t('sp.home', { n })}
    </p>
  );
}
