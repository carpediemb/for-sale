import React from 'react';
import { PROPERTY_BY_ID, PropertyDef, TIER_LABELS } from '../game/properties';

interface PropertyCardProps {
  propertyId: number;
  isPassTarget?: boolean;
  isTopLot?: boolean;
  selected?: boolean;
  selectable?: boolean;
  compact?: boolean;
  costPaid?: number;
  onClick?: () => void;
  testId?: string;
}

const PropertyIllustration: React.FC<{ prop: PropertyDef }> = ({ prop }) => {
  const { sky, ground, accent, roof, motif } = prop;
  const isNight = motif === 'penthouse' || motif === 'space';

  return (
    <svg viewBox="0 0 160 96" className="prop-card__svg" aria-hidden="true">
      {/* Sky */}
      <rect width="160" height="96" fill={sky} />
      {/* Mid-century sun / moon / stars */}
      {isNight ? (
        <>
          <circle cx="26" cy="20" r="1.6" fill="#FAF4E6" opacity="0.9" />
          <circle cx="52" cy="14" r="1.2" fill="#F0C76E" opacity="0.8" />
          <circle cx="130" cy="18" r="9" fill="#F5DF98" opacity="0.9" />
          <circle cx="134" cy="16" r="8" fill={sky} />
        </>
      ) : (
        <circle cx="132" cy="22" r="12" fill="#FFF4D4" opacity="0.85" />
      )}

      {/* Ground */}
      <rect y="68" width="160" height="28" fill={ground} />
      <ellipse cx="80" cy="70" rx="56" ry="5" fill="#000000" opacity="0.12" />

      {/* Bespoke mid-century architectural motifs */}
      {motif === 'box' && (
        <g>
          <polygon points="44,38 116,38 112,72 48,72" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <polygon points="44,38 30,28 58,28 66,38" fill="#C48F5C" stroke="#3B2618" strokeWidth="2" />
          <polygon points="116,38 130,28 102,28 94,38" fill="#C48F5C" stroke="#3B2618" strokeWidth="2" />
          <rect x="64" y="47" width="32" height="25" rx="2" fill="#3B2618" opacity="0.7" />
          <path d="M52 54 L60 54 M102 60 L109 60" stroke="#FAF4E6" strokeWidth="1.8" opacity="0.6" />
        </g>
      )}

      {motif === 'outhouse' && (
        <g>
          <rect x="60" y="28" width="40" height="44" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <polygon points="54,28 106,24 106,32 54,34" fill={roof} stroke="#3B2618" strokeWidth="2" />
          <rect x="67" y="34" width="26" height="38" fill="#A67652" stroke="#3B2618" strokeWidth="1.5" />
          <path d="M82 42 A5 5 0 1 0 82 52 A3.5 3.5 0 1 1 82 42Z" fill="#FAF4E6" />
        </g>
      )}

      {motif === 'sewer' && (
        <g>
          <rect x="34" y="36" width="82" height="36" rx="16" fill={accent} stroke="#283533" strokeWidth="2" />
          <ellipse cx="112" cy="54" rx="14" ry="18" fill={roof} stroke="#283533" strokeWidth="2" />
          <ellipse cx="112" cy="54" rx="9" ry="12" fill="#182120" />
          <rect x="46" y="42" width="44" height="5" rx="2" fill="#FAF4E6" opacity="0.28" />
        </g>
      )}

      {motif === 'doghouse' && (
        <g>
          <rect x="52" y="42" width="56" height="30" fill="#FAF4E6" stroke="#3B2618" strokeWidth="2" />
          <polygon points="44,44 80,22 116,44" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <path d="M68 72 V53 A12 12 0 0 1 92 53 V72 Z" fill="#3B2618" />
          <circle cx="80" cy="34" r="3.5" fill="#FAF4E6" />
        </g>
      )}

      {motif === 'tent' && (
        <g>
          <polygon points="34,72 80,22 126,72" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <polygon points="65,72 80,42 95,72" fill="#3B2618" />
          <line x1="80" y1="22" x2="80" y2="14" stroke="#3B2618" strokeWidth="2" />
          <polygon points="80,14 92,18 80,22" fill="#C94A32" />
        </g>
      )}

      {motif === 'igloo' && (
        <g>
          <path d="M40 72 A40 40 0 0 1 120 72 Z" fill="#FFFFFF" stroke={roof} strokeWidth="2" />
          <path d="M48 54 H112 M43 63 H117 M64 36 V72 M96 36 V72" stroke="#B6D3E2" strokeWidth="1.5" />
          <path d="M68 72 V58 A12 12 0 0 1 92 58 V72 Z" fill={accent} stroke={roof} strokeWidth="2" />
        </g>
      )}

      {motif === 'cave' && (
        <g>
          <path d="M24 72 Q42 22 82 20 Q124 22 138 72 Z" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <path d="M58 72 Q62 42 80 42 Q98 42 102 72 Z" fill="#261910" />
          <circle cx="76" cy="58" r="2.2" fill="#F0C76E" />
          <circle cx="84" cy="58" r="2.2" fill="#F0C76E" />
        </g>
      )}

      {motif === 'treehouse' && (
        <g>
          <rect x="73" y="42" width="14" height="32" fill="#6A4226" />
          <circle cx="52" cy="40" r="18" fill="#477D4E" />
          <circle cx="108" cy="40" r="18" fill="#477D4E" />
          <circle cx="80" cy="26" r="20" fill="#58945D" />
          <rect x="60" y="34" width="40" height="24" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <polygon points="55,35 80,20 105,35" fill={roof} stroke="#3B2618" strokeWidth="2" />
          <rect x="74" y="42" width="12" height="10" fill="#FFF3C4" />
        </g>
      )}

      {motif === 'trailer' && (
        <g>
          <rect x="34" y="36" width="92" height="30" rx="14" fill="#EAE6DC" stroke="#3B2618" strokeWidth="2" />
          <rect x="36" y="49" width="88" height="8" fill={accent} />
          <rect x="48" y="41" width="16" height="10" rx="2" fill="#315966" />
          <rect x="72" y="41" width="16" height="10" rx="2" fill="#315966" />
          <rect x="98" y="41" width="14" height="23" rx="2" fill={roof} />
          <circle cx="66" cy="68" r="7" fill="#3B2618" />
          <circle cx="66" cy="68" r="3" fill="#FAF4E6" />
        </g>
      )}

      {motif === 'houseboat' && (
        <g>
          <polygon points="30,64 130,64 120,76 40,76" fill={roof} stroke="#233742" strokeWidth="2" />
          <rect x="46" y="36" width="64" height="28" fill="#FAF4E6" stroke="#233742" strokeWidth="2" />
          <rect x="42" y="32" width="72" height="6" rx="2" fill={accent} />
          <rect x="54" y="44" width="14" height="11" fill="#3B7D96" />
          <rect x="74" y="44" width="14" height="11" fill="#3B7D96" />
          <path d="M18 78 Q36 73 54 78 T90 78 T126 78 T148 78" fill="none" stroke="#FAF4E6" strokeWidth="2" opacity="0.65" />
        </g>
      )}

      {motif === 'cabin' && (
        <g>
          <rect x="44" y="40" width="72" height="32" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <line x1="44" y1="48" x2="116" y2="48" stroke="#5C321A" strokeWidth="2" />
          <line x1="44" y1="56" x2="116" y2="56" stroke="#5C321A" strokeWidth="2" />
          <line x1="44" y1="64" x2="116" y2="64" stroke="#5C321A" strokeWidth="2" />
          <polygon points="36,42 80,18 124,42" fill={roof} stroke="#3B2618" strokeWidth="2" />
          <rect x="96" y="20" width="9" height="16" fill="#6E473B" />
          <rect x="72" y="50" width="16" height="22" fill="#4A2714" />
          <rect x="52" y="48" width="12" height="11" fill="#FFF3C4" />
        </g>
      )}

      {motif === 'cottage' && (
        <g>
          <rect x="46" y="42" width="68" height="30" fill="#FAF4E6" stroke="#3B2618" strokeWidth="2" />
          <path d="M36 45 Q80 12 124 45 Z" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <path d="M72 72 V54 A8 8 0 0 1 88 54 V72 Z" fill={roof} />
          <circle cx="58" cy="54" r="5" fill="#6EA0B5" stroke="#3B2618" strokeWidth="1.5" />
          <circle cx="102" cy="54" r="5" fill="#6EA0B5" stroke="#3B2618" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'bungalow' && (
        <g>
          <rect x="30" y="42" width="100" height="30" fill="#FAF4E6" stroke="#3B2618" strokeWidth="2" />
          <polygon points="22,42 138,34 138,44 22,46" fill={roof} stroke="#3B2618" strokeWidth="2" />
          <rect x="38" y="49" width="32" height="16" fill="#6CC2BA" stroke="#3B2618" strokeWidth="1.5" />
          <rect x="80" y="50" width="14" height="22" fill={accent} />
          <rect x="104" y="48" width="18" height="24" fill="#E6D8BD" stroke="#3B2618" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'adobe' && (
        <g>
          <rect x="36" y="38" width="58" height="34" rx="4" fill="#E6B98A" stroke="#592C19" strokeWidth="2" />
          <rect x="86" y="46" width="38" height="26" rx="3" fill="#DCA570" stroke="#592C19" strokeWidth="2" />
          <rect x="52" y="52" width="14" height="20" rx="6" fill={accent} />
          <rect x="98" y="54" width="14" height="10" fill="#2A5866" />
          <circle cx="44" cy="43" r="2" fill="#592C19" />
          <circle cx="54" cy="43" r="2" fill="#592C19" />
          <circle cx="64" cy="43" r="2" fill="#592C19" />
        </g>
      )}

      {motif === 'aframe' && (
        <g>
          <polygon points="34,72 80,14 126,72" fill={roof} stroke="#2A1C12" strokeWidth="2" />
          <polygon points="48,72 80,28 112,72" fill={accent} />
          <polygon points="62,72 80,46 98,72" fill="#FFF2C2" />
          <line x1="80" y1="46" x2="80" y2="72" stroke="#3B2618" strokeWidth="2" />
        </g>
      )}

      {motif === 'townhouse' && (
        <g>
          <rect x="36" y="24" width="44" height="48" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <rect x="80" y="30" width="44" height="42" fill="#D49B35" stroke="#3B2618" strokeWidth="2" />
          <rect x="44" y="32" width="11" height="12" fill="#FAF4E6" />
          <rect x="61" y="32" width="11" height="12" fill="#FAF4E6" />
          <rect x="52" y="54" width="12" height="18" fill={roof} />
          <rect x="88" y="38" width="11" height="12" fill="#FAF4E6" />
          <rect x="105" y="38" width="11" height="12" fill="#FAF4E6" />
          <rect x="96" y="54" width="12" height="18" fill="#3B2618" />
        </g>
      )}

      {motif === 'ranch' && (
        <g>
          <rect x="24" y="44" width="112" height="28" fill="#FAF4E6" stroke="#3B2618" strokeWidth="2" />
          <polygon points="18,45 80,26 142,45" fill={roof} stroke="#3B2618" strokeWidth="2" />
          <rect x="32" y="50" width="28" height="14" fill="#639EB5" stroke="#3B2618" strokeWidth="1.5" />
          <rect x="72" y="52" width="14" height="20" fill={accent} />
          <rect x="96" y="50" width="32" height="22" fill="#E3D9C4" stroke="#3B2618" strokeWidth="1.5" />
        </g>
      )}

      {motif === 'brownstone' && (
        <g>
          <rect x="44" y="18" width="72" height="54" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <rect x="40" y="16" width="80" height="6" fill={roof} />
          {[28, 44].map((y) => (
            <g key={y}>
              <rect x="54" y={y} width="12" height="11" fill="#FAF4E6" />
              <rect x="74" y={y} width="12" height="11" fill="#FAF4E6" />
              <rect x="94" y={y} width="12" height="11" fill="#FAF4E6" />
            </g>
          ))}
          <rect x="72" y="58" width="16" height="14" fill="#2F1B15" />
        </g>
      )}

      {motif === 'colonial' && (
        <g>
          <rect x="36" y="30" width="88" height="42" fill="#FAF4E6" stroke="#2A343E" strokeWidth="2" />
          <polygon points="30,31 80,14 130,31" fill={roof} />
          <rect x="52" y="32" width="5" height="40" fill="#E5DDD0" />
          <rect x="103" y="32" width="5" height="40" fill="#E5DDD0" />
          <rect x="71" y="49" width="18" height="23" fill={accent} />
          <rect x="42" y="38" width="8" height="11" fill={accent} />
          <rect x="110" y="38" width="8" height="11" fill={accent} />
        </g>
      )}

      {motif === 'victorian' && (
        <g>
          <rect x="42" y="34" width="54" height="38" fill="#FAF4E6" stroke={roof} strokeWidth="2" />
          <polygon points="36,35 69,16 102,35" fill={accent} stroke={roof} strokeWidth="2" />
          <rect x="92" y="28" width="24" height="44" fill="#F2DCE8" stroke={roof} strokeWidth="2" />
          <polygon points="88,28 104,10 120,28" fill={roof} />
          <rect x="58" y="48" width="16" height="24" fill={accent} />
          <rect x="99" y="36" width="10" height="14" fill="#4C738A" />
        </g>
      )}

      {motif === 'lighthouse' && (
        <g>
          <polygon points="66,72 72,22 88,22 94,72" fill="#FAF4E6" stroke="#213B4F" strokeWidth="2" />
          <polygon points="69,56 91,56 90,46 70,46" fill={accent} />
          <polygon points="71,36 89,36 88,28 72,28" fill={accent} />
          <rect x="70" y="16" width="20" height="8" fill="#FFF3B0" stroke="#213B4F" strokeWidth="1.5" />
          <polygon points="68,16 80,8 92,16" fill={roof} />
          <polygon points="90,20 156,8 156,34" fill="#FFF3B0" opacity="0.45" />
        </g>
      )}

      {motif === 'villa' && (
        <g>
          <rect x="34" y="36" width="92" height="36" fill="#F7E5C1" stroke="#6E351A" strokeWidth="2" />
          <polygon points="28,37 80,20 132,37" fill={roof} />
          <path d="M46 72 V54 A8 8 0 0 1 62 54 V72 Z" fill={accent} />
          <path d="M72 72 V54 A8 8 0 0 1 88 54 V72 Z" fill="#3B2618" />
          <path d="M98 72 V54 A8 8 0 0 1 114 54 V72 Z" fill={accent} />
          <ellipse cx="22" cy="54" rx="5" ry="18" fill="#3E6B3A" />
          <ellipse cx="138" cy="54" rx="5" ry="18" fill="#3E6B3A" />
        </g>
      )}

      {motif === 'chalet' && (
        <g>
          <rect x="40" y="38" width="80" height="34" fill={accent} stroke="#3B2618" strokeWidth="2" />
          <polygon points="24,42 80,14 136,42" fill="#FFFFFF" stroke={roof} strokeWidth="2.5" />
          <rect x="44" y="48" width="72" height="5" fill="#3B2618" />
          <rect x="52" y="38" width="14" height="10" fill="#FFF2B8" />
          <rect x="94" y="38" width="14" height="10" fill="#FFF2B8" />
          <rect x="72" y="54" width="16" height="18" fill="#3B2618" />
        </g>
      )}

      {motif === 'penthouse' && (
        <g>
          <rect x="42" y="16" width="76" height="56" fill="#3C5A73" stroke="#182836" strokeWidth="2" />
          <rect x="36" y="14" width="88" height="6" fill={accent} />
          {[26, 40, 54].map((y) => (
            <g key={y}>
              <rect x="50" y={y} width="16" height="8" fill="#F8DE8C" />
              <rect x="72" y={y} width="16" height="8" fill="#F8DE8C" />
              <rect x="94" y={y} width="16" height="8" fill="#7AC7D4" />
            </g>
          ))}
        </g>
      )}

      {motif === 'manor' && (
        <g>
          <rect x="24" y="38" width="112" height="34" fill="#FAF4E6" stroke="#1E4D3B" strokeWidth="2" />
          <rect x="52" y="24" width="56" height="48" fill="#FAF4E6" stroke="#1E4D3B" strokeWidth="2" />
          <polygon points="46,25 80,10 114,25" fill={accent} />
          <rect x="72" y="48" width="16" height="24" fill="#D49B35" />
          <rect x="32" y="46" width="12" height="14" fill="#467A65" />
          <rect x="116" y="46" width="12" height="14" fill="#467A65" />
        </g>
      )}

      {motif === 'palace' && (
        <g>
          <rect x="32" y="38" width="96" height="34" fill="#FAF4E6" stroke="#7A5212" strokeWidth="2" />
          <path d="M56 38 A24 24 0 0 1 104 38 Z" fill={accent} stroke="#7A5212" strokeWidth="2" />
          <line x1="80" y1="8" x2="80" y2="16" stroke={roof} strokeWidth="2.5" />
          <path d="M68 72 V50 A12 12 0 0 1 92 50 V72 Z" fill="#2B7D74" />
          <circle cx="44" cy="34" r="6" fill={accent} />
          <circle cx="116" cy="34" r="6" fill={accent} />
        </g>
      )}

      {motif === 'chateau' && (
        <g>
          <rect x="40" y="34" width="80" height="38" fill="#FAF4E6" stroke="#243654" strokeWidth="2" />
          <rect x="28" y="28" width="18" height="44" fill="#EDE4D2" stroke="#243654" strokeWidth="2" />
          <rect x="114" y="28" width="18" height="44" fill="#EDE4D2" stroke="#243654" strokeWidth="2" />
          <polygon points="24,28 37,10 50,28" fill={accent} />
          <polygon points="110,28 123,10 136,28" fill={accent} />
          <polygon points="56,34 80,14 104,34" fill={roof} />
          <rect x="72" y="50" width="16" height="22" fill="#3B2618" />
        </g>
      )}

      {motif === 'yacht' && (
        <g>
          <polygon points="20,56 144,56 130,74 34,74" fill="#FAF4E6" stroke="#1A3E59" strokeWidth="2" />
          <rect x="44" y="36" width="66" height="20" rx="6" fill="#FAF4E6" stroke="#1A3E59" strokeWidth="2" />
          <rect x="54" y="24" width="38" height="14" rx="4" fill={accent} stroke="#1A3E59" strokeWidth="2" />
          <rect x="52" y="42" width="48" height="7" rx="3" fill="#2C7A9E" />
          <path d="M16 76 Q44 71 72 76 T144 76" fill="none" stroke="#FAF4E6" strokeWidth="2" opacity="0.7" />
        </g>
      )}

      {motif === 'castle' && (
        <g>
          <rect x="34" y="34" width="92" height="38" fill="#E6DEC8" stroke="#3F2438" strokeWidth="2" />
          <rect x="34" y="26" width="14" height="10" fill="#E6DEC8" stroke="#3F2438" strokeWidth="1.5" />
          <rect x="58" y="22" width="44" height="50" fill="#EDE5D2" stroke="#3F2438" strokeWidth="2" />
          <rect x="112" y="26" width="14" height="10" fill="#E6DEC8" stroke="#3F2438" strokeWidth="1.5" />
          <polygon points="54,22 80,8 106,22" fill={accent} />
          <path d="M70 72 V52 A10 10 0 0 1 90 52 V72 Z" fill={roof} />
        </g>
      )}

      {motif === 'space' && (
        <g>
          <circle cx="34" cy="24" r="10" fill="#4CC4B8" />
          <path d="M24 24 Q34 19 44 24" fill="none" stroke="#FAF4E6" strokeWidth="1.5" opacity="0.8" />
          <ellipse cx="80" cy="54" rx="52" ry="12" fill="#D7E2EE" stroke="#182438" strokeWidth="2" />
          <path d="M50 50 A30 26 0 0 1 110 50 Z" fill="#4CC4B8" opacity="0.72" stroke="#FAF4E6" strokeWidth="2" />
          <rect x="66" y="42" width="28" height="10" rx="2" fill={accent} />
          <circle cx="46" cy="54" r="3" fill={accent} />
          <circle cx="80" cy="57" r="3.5" fill={accent} />
          <circle cx="114" cy="54" r="3" fill={accent} />
        </g>
      )}
    </svg>
  );
};

export const PropertyCard: React.FC<PropertyCardProps> = ({
  propertyId,
  isPassTarget = false,
  isTopLot = false,
  selected = false,
  selectable = false,
  compact = false,
  costPaid,
  onClick,
  testId,
}) => {
  const prop = PROPERTY_BY_ID[propertyId] ?? PROPERTY_BY_ID[1];
  const InteractiveTag = onClick ? 'button' : 'div';

  return (
    <InteractiveTag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      data-testid={testId}
      className={[
        'prop-card',
        `prop-card--${prop.tier}`,
        compact ? 'prop-card--compact' : '',
        isPassTarget ? 'prop-card--pass-target' : '',
        isTopLot ? 'prop-card--top-lot' : '',
        selected ? 'prop-card--selected' : '',
        selectable ? 'prop-card--selectable' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {isPassTarget && <span className="prop-card__pill prop-card__pill--pass">Pass takes this</span>}
      {isTopLot && !isPassTarget && <span className="prop-card__pill prop-card__pill--top">Top Lot</span>}
      {selected && <span className="prop-card__pill prop-card__pill--selected">Selected</span>}

      <div className="prop-card__top">
        <span className="prop-card__rank">#{prop.id}</span>
        <span className="prop-card__tier">{TIER_LABELS[prop.tier]}</span>
      </div>

      <div className="prop-card__art">
        <PropertyIllustration prop={prop} />
      </div>

      <div className="prop-card__meta">
        <div className="prop-card__name">{prop.name}</div>
        {!compact && <div className="prop-card__blurb">{prop.blurb}</div>}
        {costPaid !== undefined && (
          <div className="prop-card__cost">Bought: {costPaid === 0 ? 'Free' : `$${costPaid}K`}</div>
        )}
      </div>
    </InteractiveTag>
  );
};
