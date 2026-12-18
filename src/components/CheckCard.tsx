import React from 'react';

interface CheckCardProps {
  value: number; // integer $1K units (0..17)
  isTop?: boolean;
  isLowest?: boolean;
  isBoosted?: boolean;
}

export const CheckCard: React.FC<CheckCardProps> = ({ value, isTop, isLowest, isBoosted }) => {
  const isZero = value === 0;
  const isGold = value >= 12;

  return (
    <div
      className={[
        'check-card',
        isZero ? 'check-card--zero' : '',
        isGold ? 'check-card--gold' : '',
        isTop ? 'check-card--top' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="check-card__inner">
        <div className="check-card__header">
          <span className="check-card__bank">MID-CENTURY TRUST</span>
          <span className="check-card__serial">NO. {String(value * 137 + 104).slice(0, 4)}</span>
        </div>

        <div className="check-card__amount-row">
          <span className="check-card__value">{isZero ? '$0' : `$${value}K`}</span>
          {isBoosted && <span className="check-card__boost">+$2K BOOM</span>}
        </div>

        <div className="check-card__footer">
          <span>
            {isZero ? 'BOUNCED CHECK!' : isTop ? 'Highest Card Wins' : isLowest ? 'Lowest Card Takes' : 'Pay to the Bearer'}
          </span>
        </div>
      </div>
    </div>
  );
};
