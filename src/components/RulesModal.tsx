import React, { useEffect } from 'react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="How to Play For Sale" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>How to Play For Sale</h2>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            data-testid="rules-close-btn"
            onClick={onClose}
            aria-label="Close rules"
          >
            ✕ Close
          </button>
        </div>

        <div className="rules-grid">
          <div className="rules-step">
            <div className="rules-badge">Phase 1 · Buy</div>
            <h3>Bid High, or Pass for Half Back</h3>
            <p>
              Each round reveals one property per player (ranked <strong>#1</strong> to <strong>#30</strong>). On your turn,
              either <strong>Raise</strong> the current high bid or <strong>Pass</strong>.
            </p>
            <ul>
              <li>
                <strong>Pass:</strong> Take the <em>lowest</em> remaining property and get <strong>half your current bid back</strong>{' '}
                (rounded down). Example: Pass after bidding <strong>$3K</strong> → pay <strong>$2K</strong>, get{' '}
                <strong>$1K</strong> back. Pass at $0 → take it <strong>Free!</strong>
              </li>
              <li>
                <strong>Last Bidder Standing:</strong> Pays their <em>full</em> bid, claims the highest property, and opens the next auction.
              </li>
            </ul>
          </div>

          <div className="rules-step">
            <div className="rules-badge rules-badge--gold">Phase 2 · Sell</div>
            <h3>Secret Showdown for Checks</h3>
            <p>
              Once every property is bought, currency checks (<strong>$0</strong> and <strong>$2K–$15K</strong>) appear on the table.
            </p>
            <ul>
              <li>Everyone secretly picks <strong>1 property</strong> from their hand and taps <strong>Lock</strong>.</li>
              <li>All cards flip together: <strong>highest property</strong> wins the highest check, down to lowest property taking the lowest check (including <strong>$0</strong>!).</li>
              <li><strong>Winning:</strong> Total Checks + Leftover Cash = Final Net Worth. Ties break by most leftover cash.</li>
            </ul>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Got It — Let’s Bid!
          </button>
        </div>
      </div>
    </div>
  );
};
