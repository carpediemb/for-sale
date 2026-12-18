export type PropertyTier = 'shack' | 'starter' | 'suburban' | 'luxury' | 'landmark';

export interface PropertyDef {
  id: number;
  name: string;
  blurb: string;
  tier: PropertyTier;
  sky: string;
  ground: string;
  accent: string;
  roof: string;
  motif:
    | 'box'
    | 'outhouse'
    | 'sewer'
    | 'doghouse'
    | 'tent'
    | 'igloo'
    | 'cave'
    | 'treehouse'
    | 'trailer'
    | 'houseboat'
    | 'cabin'
    | 'cottage'
    | 'bungalow'
    | 'adobe'
    | 'aframe'
    | 'townhouse'
    | 'ranch'
    | 'brownstone'
    | 'colonial'
    | 'victorian'
    | 'lighthouse'
    | 'villa'
    | 'chalet'
    | 'penthouse'
    | 'manor'
    | 'palace'
    | 'chateau'
    | 'yacht'
    | 'castle'
    | 'space';
}

export const PROPERTIES: PropertyDef[] = [
  { id: 1, name: 'Soggy Cardboard Box', blurb: 'Open-air loft! Slightly damp in spring.', tier: 'shack', sky: '#D9C7B0', ground: '#8F7B66', accent: '#A66F42', roof: '#7D4E2A', motif: 'box' },
  { id: 2, name: 'Backyard Outhouse', blurb: 'Private crescent-moon ventilation.', tier: 'shack', sky: '#D5D8C5', ground: '#7D8E62', accent: '#8E6240', roof: '#5A3A24', motif: 'outhouse' },
  { id: 3, name: 'City Sewer Pipe', blurb: 'Direct subway acoustics, zero HOA!', tier: 'shack', sky: '#B7C7C2', ground: '#596C68', accent: '#758A84', roof: '#3D4D4A', motif: 'sewer' },
  { id: 4, name: 'Deluxe Doghouse', blurb: 'Great bones. Needs minor flea dip.', tier: 'shack', sky: '#CFE3D3', ground: '#6A9466', accent: '#C94A32', roof: '#8E2D1C', motif: 'doghouse' },
  { id: 5, name: 'Canvas Pup Tent', blurb: '360-degree sunrise views, portable!', tier: 'shack', sky: '#DFD2B8', ground: '#708E5C', accent: '#D48A35', roof: '#9E5D1A', motif: 'tent' },
  { id: 6, name: 'Arctic Igloo', blurb: 'Naturally cooled! Bring warm socks.', tier: 'shack', sky: '#C2DCE8', ground: '#E4EFF5', accent: '#4C89A8', roof: '#2F6580', motif: 'igloo' },

  { id: 7, name: 'Cozy Mountain Cave', blurb: 'Rock-solid foundation, echoy foyer.', tier: 'starter', sky: '#DFC7A8', ground: '#8F6A4A', accent: '#6E5038', roof: '#4A3321', motif: 'cave' },
  { id: 8, name: 'Maple Treehouse', blurb: 'Elevated commute via rope ladder.', tier: 'starter', sky: '#C7E2D4', ground: '#5B8A55', accent: '#B86B35', roof: '#6A3F1F', motif: 'treehouse' },
  { id: 9, name: 'Vintage Tin Trailer', blurb: 'Chrome trim! Wheels sold separately.', tier: 'starter', sky: '#E8D4B2', ground: '#B8955A', accent: '#2E7C74', roof: '#1C5752', motif: 'trailer' },
  { id: 10, name: 'Driftwood Houseboat', blurb: 'Waterfront living on all four sides.', tier: 'starter', sky: '#BDDCE6', ground: '#2C728C', accent: '#D67B3A', roof: '#8F461B', motif: 'houseboat' },
  { id: 11, name: 'Timber Log Cabin', blurb: 'Rustic hearth & friendly raccoons.', tier: 'starter', sky: '#CCE0CE', ground: '#557E51', accent: '#9B5A32', roof: '#5C321A', motif: 'cabin' },
  { id: 12, name: 'Thatch Garden Cottage', blurb: 'Storybook charm with crooked doors.', tier: 'starter', sky: '#DDE8CE', ground: '#6A9759', accent: '#C98A42', roof: '#8F5B22', motif: 'cottage' },

  { id: 13, name: 'Palm Springs Bungalow', blurb: 'Breeze-blocks & retro turquoise door.', tier: 'suburban', sky: '#F2D3A8', ground: '#C89B62', accent: '#288C84', roof: '#D9643A', motif: 'bungalow' },
  { id: 14, name: 'Sunbaked Adobe Casita', blurb: 'Terracotta courtyard & cactus patio.', tier: 'suburban', sky: '#F0C79C', ground: '#C48155', accent: '#C94A32', roof: '#8A3820', motif: 'adobe' },
  { id: 15, name: 'Mid-Century A-Frame', blurb: 'Vaulted cedar beams & snow-shed roof.', tier: 'suburban', sky: '#C7DCE8', ground: '#4D7D62', accent: '#D48C35', roof: '#3B281B', motif: 'aframe' },
  { id: 16, name: 'Brick Row Townhouse', blurb: 'Walkable stoops & nosy neighbors.', tier: 'suburban', sky: '#D9DFEB', ground: '#6C737E', accent: '#B54837', roof: '#4B2822', motif: 'townhouse' },
  { id: 17, name: 'Suburban Ranch', blurb: 'Two-car carport & shag carpet!', tier: 'suburban', sky: '#CFE3EB', ground: '#64945B', accent: '#D49B35', roof: '#69462C', motif: 'ranch' },
  { id: 18, name: 'Parkside Brownstone', blurb: 'Parlor windows & wrought-iron rails.', tier: 'suburban', sky: '#D8D4CC', ground: '#5E6860', accent: '#8F513D', roof: '#4C2B22', motif: 'brownstone' },

  { id: 19, name: 'Pillared Colonial', blurb: 'Symmetry, shutters & white picket fence.', tier: 'luxury', sky: '#CADEEB', ground: '#598A56', accent: '#2B5373', roof: '#2A343E', motif: 'colonial' },
  { id: 20, name: 'Painted Lady Victorian', blurb: 'Turret views & gingerbread trim.', tier: 'luxury', sky: '#E8D5E2', ground: '#648E5E', accent: '#9E466F', roof: '#472642', motif: 'victorian' },
  { id: 21, name: 'Cliffside Lighthouse', blurb: 'Built-in spotlight! Seagulls included.', tier: 'luxury', sky: '#BBD6E8', ground: '#2C6982', accent: '#C94A32', roof: '#213B4F', motif: 'lighthouse' },
  { id: 22, name: 'Tuscan Cypress Villa', blurb: 'Vineyard terrace & terracotta tiles.', tier: 'luxury', sky: '#F2DBB3', ground: '#7D914E', accent: '#C46835', roof: '#9E431E', motif: 'villa' },
  { id: 23, name: 'Alpine Ski Chalet', blurb: 'Ski-in balcony & roaring fireplace.', tier: 'luxury', sky: '#C2D9EB', ground: '#EBF3F8', accent: '#9E4E2E', roof: '#3B2618', motif: 'chalet' },
  { id: 24, name: 'Skyline Penthouse', blurb: 'Private elevator & martini terrace.', tier: 'luxury', sky: '#2D485E', ground: '#1C2E3D', accent: '#D49B35', roof: '#F0C76E', motif: 'penthouse' },

  { id: 25, name: 'Emerald Estate Manor', blurb: 'Hedge maze, fountain & butler wing.', tier: 'landmark', sky: '#C4DFD3', ground: '#3C7552', accent: '#1E4D3B', roof: '#2C3A34', motif: 'manor' },
  { id: 26, name: 'Golden Dome Palace', blurb: 'Gilded arches & marble reflecting pool.', tier: 'landmark', sky: '#F5DDB0', ground: '#2B7D74', accent: '#D49B35', roof: '#B37817', motif: 'palace' },
  { id: 27, name: 'Loire Valley Chateau', blurb: 'Four spires, moat optional.', tier: 'landmark', sky: '#C8D9EE', ground: '#4D8256', accent: '#36588A', roof: '#243654', motif: 'chateau' },
  { id: 28, name: 'Floating Yacht Villa', blurb: 'Helipad + infinity pool on the Riviera.', tier: 'landmark', sky: '#B8DFF0', ground: '#1E6A8F', accent: '#D49B35', roof: '#1A3E59', motif: 'yacht' },
  { id: 29, name: 'Highland Crown Castle', blurb: 'Drawbridge security & royal banquet hall.', tier: 'landmark', sky: '#D1D7E8', ground: '#4D784F', accent: '#7D4159', roof: '#3F2438', motif: 'castle' },
  { id: 30, name: 'Orbital Space Penthouse', blurb: 'Zero-gravity pool & Earthrise patio!', tier: 'landmark', sky: '#182438', ground: '#264166', accent: '#F0B94B', roof: '#4CC4B8', motif: 'space' },
];

export const PROPERTY_BY_ID: Record<number, PropertyDef> = Object.fromEntries(
  PROPERTIES.map((p) => [p.id, p]),
);

export const TIER_LABELS: Record<PropertyTier, string> = {
  shack: 'Fixer-Upper',
  starter: 'Cozy Starter',
  suburban: 'Mid-Century',
  luxury: 'Prestige',
  landmark: 'Trophy Estate',
};

export const HECKLE_STICKERS = [
  { id: 'overpaid', emoji: '💸', label: 'Overpaid!' },
  { id: 'war', emoji: '🔥', label: 'Bidding War!' },
  { id: 'bluff', emoji: '😬', label: 'Bold Bluff' },
  { id: 'sold', emoji: '🔨', label: 'Sold!' },
  { id: 'steal', emoji: '🏠', label: 'What a Steal!' },
] as const;

export type HeckleId = (typeof HECKLE_STICKERS)[number]['id'];
