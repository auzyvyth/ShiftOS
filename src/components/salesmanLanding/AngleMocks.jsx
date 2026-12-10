import React from "react";
import { Star, MessageCircle, Link2 } from "lucide-react";
import { monthlyPayment, DEFAULT_EIR } from "../../utils/financing";

// Pictures for the three pain-first blocks on /for-salesmen (2026-12-10).
// Drawn in markup on sample data, labelled as a sample (copy.mock.sample):
// they show the idea, they are not screenshots of a real seller's account.
// The only numbers are the instalments, worked out by the app's own formula
// (financing.js monthlyPayment, EIR) so the picture can never quote a
// different figure than the product would.

const rm = (n) => `RM ${Math.round(n).toLocaleString("en-MY")}`;

function Sample({ children }) {
  return <p className="sll-mock-sample">{children}</p>;
}

// 1. One link replaces a chat full of screenshots.
export function PageMock({ copy }) {
  return (
    <figure className="sll-mock sll-mock-page" aria-label={copy.sample}>
      <div className="sll-mock-bar"><Link2 size={13} /> drevo.my/s/<strong>ahmad</strong></div>
      <div className="sll-mock-cars">
        {["Myvi 2021", "Saga 2023"].map((n, i) => (
          <div key={n} className="sll-mock-car">
            <div className="sll-mock-thumb" />
            <span>{n}</span>
          </div>
        ))}
      </div>
      <div className="sll-mock-review">
        <span className="sll-mock-stars">{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={13} fill="currentColor" />)}</span>
        <p>{copy.review}</p>
      </div>
      <div className="sll-mock-sold"><span>Vios 2019</span><b>{copy.sold}</b></div>
      <Sample>{copy.sample}</Sample>
    </figure>
  );
}

// 2. The morning list: who to call today.
export function TodayMock({ copy }) {
  return (
    <figure className="sll-mock sll-mock-today" aria-label={copy.sample}>
      <div className="sll-mock-head">{copy.today}</div>
      <ul>
        {copy.rows.map((r) => (
          <li key={r.who} className="sll-mock-row">
            <span className="sll-mock-av">{r.who[0]}</span>
            <span className="sll-mock-who"><b>{r.who}</b><small>{r.car}</small></span>
            <span className={`sll-mock-why${r.hot ? " is-hot" : ""}`}>{r.why}</span>
          </li>
        ))}
      </ul>
      <Sample>{copy.sample}</Sample>
    </figure>
  );
}

// 3. A viewer's question answered at once, worked out by the real formula.
const SAMPLE_PRICE = 60000;
const SAMPLE_DEPOSIT = 5000;
export function ViewerMock({ copy }) {
  const loan = SAMPLE_PRICE - SAMPLE_DEPOSIT;
  return (
    <figure className="sll-mock sll-mock-viewer" aria-label={copy.sample}>
      <div className="sll-mock-comment"><MessageCircle size={14} /> {copy.comment}</div>
      <div className="sll-mock-calc">
        <div className="sll-mock-calc-top">
          <span>{copy.carName}</span>
          <b>{rm(SAMPLE_PRICE)}</b>
        </div>
        <div className="sll-mock-calc-sub">{rm(SAMPLE_DEPOSIT)} / {copy.loan} {rm(loan)}</div>
        <div className="sll-mock-tiles">
          {[9, 7, 5].map((y) => (
            <div key={y} className="sll-mock-tile">
              <b>{rm(monthlyPayment(loan, DEFAULT_EIR, y * 12))}</b>
              <small>{y} {copy.years}</small>
            </div>
          ))}
        </div>
        <p className="sll-mock-note">{copy.note}</p>
      </div>
      <Sample>{copy.sample}</Sample>
    </figure>
  );
}

export const ANGLE_MOCKS = { page: PageMock, followup: TodayMock, live: ViewerMock };
