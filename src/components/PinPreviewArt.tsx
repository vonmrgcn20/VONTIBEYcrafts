import { useState } from 'react';
import { BadgeShape, MotifId, PlatingFinish, ProductCategory } from '../types';

interface PinPreviewArtProps {
  imageUrl: string;
  title: string;
  category: ProductCategory;
  plating: PlatingFinish;
  badgeShape: BadgeShape;
  accentColor: string;
  motif: MotifId;
  size?: 'card' | 'modal' | 'preview';
}

const PLATING_STROKE: Record<PlatingFinish, { edge: string; shine: string; clasp: string }> = {
  gold: { edge: '#c9a24b', shine: '#f3e1a6', clasp: '#b58d33' },
  silver: { edge: '#9ca3af', shine: '#e5e7eb', clasp: '#6b7280' },
  rose_gold: { edge: '#c68b7a', shine: '#f2cfc4', clasp: '#a86e5e' },
  black_nickel: { edge: '#27272a', shine: '#52525b', clasp: '#18181b' },
  matte_vinyl: { edge: '#ffffff', shine: '#f4f4f5', clasp: '#d4d4d8' },
  clear_acrylic: { edge: '#cbd5e1', shine: '#f8fafc', clasp: '#94a3b8' },
  antique_brass: { edge: '#8f7236', shine: '#cbb172', clasp: '#6e5624' },
};

function renderShapePath(shape: BadgeShape): string {
  switch (shape) {
    case 'round':
      return 'M100 22 C143 22 178 57 178 100 C178 143 143 178 100 178 C57 178 22 143 22 100 C22 57 57 22 100 22 Z';
    case 'heart':
      return 'M100 172 C100 172 28 128 28 74 C28 46 49 28 73 28 C87 28 96 36 100 46 C104 36 113 28 127 28 C151 28 172 46 172 74 C172 128 100 172 100 172 Z';
    case 'shield':
      return 'M100 22 L162 42 C162 42 162 110 162 112 C162 146 130 168 100 179 C70 168 38 146 38 112 C38 110 38 42 38 42 Z';
    case 'star':
      return 'M100 20 L121 70 L175 74 L134 110 L147 163 L100 135 L53 163 L66 110 L25 74 L79 70 Z';
    case 'cloud':
      return 'M60 156 C35 156 20 138 20 116 C20 96 35 80 54 78 C58 51 80 32 108 32 C136 32 159 52 162 79 C174 84 182 99 182 114 C182 138 164 156 140 156 Z';
    case 'die_cut':
    default:
      return 'M48 36 L152 36 C165 36 174 45 174 58 L174 142 C174 155 165 164 152 164 L48 164 C35 164 26 155 26 142 L26 58 C26 45 35 36 48 36 Z';
  }
}

function renderMotif(motif: MotifId, edge: string, accent: string) {
  const cream = '#fafaf9';
  switch (motif) {
    case 'cat':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M72 92 L78 66 L94 82 L106 82 L122 66 L128 92 C134 102 134 122 122 130 C112 136 88 136 78 130 C66 122 66 102 72 92 Z" fill={cream} />
          <path d="M79 84 L82 73 L91 82 Z" fill={accent} strokeWidth="2.5" />
          <path d="M121 84 L118 73 L109 82 Z" fill={accent} strokeWidth="2.5" />
          <circle cx="88" cy="105" r="3" fill={edge} />
          <circle cx="112" cy="105" r="3" fill={edge} />
          <path d="M96 112 L100 116 L104 112" fill="none" strokeWidth="3" />
          <path d="M68 106 L58 104 M68 113 L59 115 M132 106 L142 104 M132 113 L141 115" strokeWidth="2.5" />
        </g>
      );
    case 'frog':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="79" cy="81" r="13" fill={accent} />
          <circle cx="121" cy="81" r="13" fill={accent} />
          <ellipse cx="100" cy="108" rx="36" ry="26" fill={accent} />
          <circle cx="79" cy="81" r="5" fill={cream} stroke="none" />
          <circle cx="121" cy="81" r="5" fill={cream} stroke="none" />
          <circle cx="79" cy="81" r="2.6" fill="#18181b" stroke="none" />
          <circle cx="121" cy="81" r="2.6" fill="#18181b" stroke="none" />
          <path d="M88 112 Q100 121 112 112" fill="none" stroke={cream} strokeWidth="3.2" />
        </g>
      );
    case 'moon':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M112 62 A38 38 0 1 0 132 126 A29 29 0 1 1 112 62 Z" fill={cream} />
          <path d="M124 80 L127 89 L136 92 L127 95 L124 104 L121 95 L112 92 L121 89 Z" fill={accent} strokeWidth="2.2" />
          <circle cx="136" cy="70" r="3" fill={cream} stroke="none" />
        </g>
      );
    case 'flower':
      return (
        <g stroke={edge} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="100" cy="76" r="16" fill={cream} />
          <circle cx="124" cy="96" r="16" fill={cream} />
          <circle cx="115" cy="124" r="16" fill={cream} />
          <circle cx="85" cy="124" r="16" fill={cream} />
          <circle cx="76" cy="96" r="16" fill={cream} />
          <circle cx="100" cy="102" r="15" fill={accent} />
        </g>
      );
    case 'tea':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M70 92 L126 92 L120 124 C118 132 110 136 98 136 C86 136 78 132 76 124 Z" fill={cream} />
          <path d="M125 97 C140 97 140 118 122 119" fill="none" strokeWidth="3.5" />
          <path d="M62 138 L134 138" strokeWidth="4" />
          <path d="M88 79 Q84 71 90 65 M104 79 Q100 71 106 65" fill="none" stroke={cream} strokeWidth="3" />
          <circle cx="98" cy="112" r="7" fill={accent} stroke="none" />
        </g>
      );
    case 'mushroom':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="89" y="102" width="22" height="33" rx="6" fill={cream} />
          <path d="M62 104 C62 74 82 62 100 62 C118 62 138 74 138 104 Z" fill={accent} />
          <circle cx="86" cy="84" r="6" fill={cream} stroke="none" />
          <circle cx="114" cy="86" r="5" fill={cream} stroke="none" />
          <circle cx="100" cy="73" r="4.5" fill={cream} stroke="none" />
        </g>
      );
    case 'fish':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M124 100 L146 80 L142 100 L146 120 Z" fill={cream} />
          <ellipse cx="96" cy="100" rx="34" ry="20" fill={accent} />
          <path d="M84 96 C92 90 104 90 112 96" fill="none" stroke={cream} strokeWidth="3" />
          <circle cx="76" cy="96" r="3.5" fill={cream} stroke="none" />
          <circle cx="76" cy="96" r="1.8" fill="#18181b" stroke="none" />
        </g>
      );
    case 'strawberry':
      return (
        <g stroke={edge} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M72 90 C72 74 128 74 128 90 C128 118 110 138 100 138 C90 138 72 118 72 90 Z" fill={accent} />
          <path d="M78 82 L100 72 L122 82 L108 88 L100 79 L92 88 Z" fill="#15803d" />
          <circle cx="88" cy="100" r="2.5" fill={cream} stroke="none" />
          <circle cx="112" cy="100" r="2.5" fill={cream} stroke="none" />
          <circle cx="100" cy="108" r="2.5" fill={cream} stroke="none" />
          <circle cx="94" cy="121" r="2.5" fill={cream} stroke="none" />
          <circle cx="107" cy="121" r="2.5" fill={cream} stroke="none" />
        </g>
      );
    case 'sun':
      return (
        <g stroke={edge} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="100"
              y1="61"
              x2="100"
              y2="50"
              transform={`rotate(${deg} 100 100)`}
            />
          ))}
          <circle cx="100" cy="100" r="29" fill={cream} />
          <circle cx="91" cy="96" r="2.8" fill={edge} stroke="none" />
          <circle cx="109" cy="96" r="2.8" fill={edge} stroke="none" />
          <path d="M92 108 Q100 115 108 108" fill="none" stroke={accent} strokeWidth="3" />
        </g>
      );
    case 'heart':
      return (
        <path
          d="M100 134 C100 134 62 110 62 84 C62 71 72 62 84 62 C92 62 97 67 100 73 C103 67 108 62 116 62 C128 62 138 71 138 84 C138 110 100 134 100 134 Z"
          fill={cream}
          stroke={edge}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      );
    case 'star':
      return (
        <path
          d="M100 58 L112 86 L142 88 L119 108 L126 138 L100 122 L74 138 L81 108 L58 88 L88 86 Z"
          fill={cream}
          stroke={edge}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      );
    case 'spark':
    default:
      return (
        <path
          d="M100 56 C104 82 118 96 144 100 C118 104 104 118 100 144 C96 118 82 104 56 100 C82 96 96 82 100 56 Z"
          fill={cream}
          stroke={edge}
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      );
  }
}

export function PinPreviewArt({
  imageUrl,
  title,
  category,
  plating,
  badgeShape,
  accentColor,
  motif,
  size = 'card',
}: PinPreviewArtProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const finish = PLATING_STROKE[plating];
  const hasImage = Boolean(imageUrl) && !imgFailed;

  const isStudioAsset = imageUrl.startsWith('/src/assets/images/');
  const heightClass =
    size === 'modal'
      ? 'h-64 sm:h-80'
      : size === 'preview'
        ? 'h-56'
        : 'aspect-[4/3] w-full';

  if (hasImage && (isStudioAsset || size !== 'preview')) {
    return (
      <div className={`relative ${heightClass} bg-[#efece7] overflow-hidden flex items-center justify-center`}>
        {isStudioAsset ? (
          <img
            src={imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="relative w-full h-full flex items-center justify-center p-5">
            {category === 'keychain' && (
              <div
                aria-hidden="true"
                className="w-2.5 h-6 rounded-full border-2 -mb-2 absolute top-3"
                style={{ borderColor: finish.clasp }}
              />
            )}
            <div
              className="relative max-w-[78%] max-h-[82%] p-1.5 shadow-[0_8px_20px_rgba(20,21,26,0.12)] transition-transform duration-200"
              style={{
                backgroundColor: finish.edge,
                borderRadius:
                  badgeShape === 'round'
                    ? '9999px'
                    : badgeShape === 'die_cut'
                      ? '16px'
                      : '24px',
              }}
            >
              <img
                src={imageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="block max-h-48 w-auto object-cover"
                style={{
                  borderRadius:
                    badgeShape === 'round'
                      ? '9999px'
                      : badgeShape === 'die_cut'
                        ? '12px'
                        : '18px',
                }}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${heightClass} bg-[#efece7] overflow-hidden flex items-center justify-center`}>
      <svg
        viewBox="0 0 200 200"
        role="img"
        aria-label={`${title} ${category} mockup`}
        className="w-[74%] h-[74%] max-w-[230px] max-h-[230px] drop-shadow-[0_10px_18px_rgba(20,21,26,0.13)]"
      >
        {category === 'keychain' && (
          <g fill="none" stroke={finish.clasp} strokeWidth="5">
            <circle cx="100" cy="14" r="9" />
            <line x1="100" y1="22" x2="100" y2="33" />
          </g>
        )}
        <path
          d={renderShapePath(badgeShape)}
          fill={finish.edge}
          stroke={finish.shine}
          strokeWidth={plating === 'matte_vinyl' ? 1.5 : 3}
        />
        <g transform="translate(100 100) scale(0.86) translate(-100 -100)">
          <path d={renderShapePath(badgeShape)} fill={accentColor} />
        </g>
        {hasImage ? (
          <foreignObject x="46" y="46" width="108" height="108">
            <img
              src={imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover rounded-xl"
            />
          </foreignObject>
        ) : (
          renderMotif(motif, finish.edge, accentColor)
        )}
      </svg>
    </div>
  );
}
