import { useState } from 'react';
import { Check, Coins, Shirt } from 'lucide-react';
import { Modal } from './Modal';
import { SKINS, type Skin } from '../game/skins';
import { playIceTag } from '../game/audio/soundEffects';
import type { Progress } from '../game/offline/progress';

interface SkinShopProps {
  isOpen: boolean;
  progress: Progress;
  onChange: (next: Progress) => void;
  onClose: () => void;
}

function SkinFigure({ skin }: { skin: Skin }) {
  return (
    <svg viewBox="0 0 60 84" width={52} height={73} aria-hidden="true">
      <rect x={20} y={56} width={8} height={18} rx={3} fill="#f1b9a5" />
      <rect x={32} y={56} width={8} height={18} rx={3} fill="#f1b9a5" />
      <rect x={17} y={71} width={12} height={9} rx={4} fill="#4a1d10" />
      <rect x={31} y={71} width={12} height={9} rx={4} fill="#4a1d10" />
      <rect x={18} y={50} width={24} height={14} rx={3} fill={skin.shorts} />
      <rect x={10} y={35} width={8} height={20} rx={4} fill={skin.jacket} />
      <rect x={42} y={35} width={8} height={20} rx={4} fill={skin.jacket} />
      <rect x={16} y={33} width={28} height={21} rx={5} fill={skin.jacket} />
      <rect x={27} y={33} width={6} height={20} fill="#f8fafc" />
      <circle cx={30} cy={20} r={14} fill="#f1b9a5" />
      <circle cx={25} cy={22} r={1.8} fill="#111827" />
      <circle cx={35} cy={22} r={1.8} fill="#111827" />
      <path d="M15 17 a15 15 0 0 1 30 0 Z" fill={skin.cap} />
      <rect x={12} y={15} width={36} height={4} rx={2} fill={skin.cap} stroke="#0003" />
    </svg>
  );
}

export function SkinShop({ isOpen, progress, onChange, onClose }: SkinShopProps) {
  // Buying takes a second tap, so a stray touch never spends coins
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const close = () => {
    setConfirmId(null);
    onClose();
  };

  const handleTap = (skin: Skin) => {
    if (progress.ownedSkins.includes(skin.id)) {
      setConfirmId(null);
      onChange({ ...progress, skin: skin.id });
    } else if (confirmId !== skin.id) {
      setConfirmId(skin.id);
    } else {
      setConfirmId(null);
      playIceTag();
      onChange({
        ...progress,
        coins: progress.coins - skin.price,
        ownedSkins: [...progress.ownedSkins, skin.id],
        skin: skin.id,
      });
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title="Skins"
      icon={<Shirt size={20} color="#22d3ee" />}
      onClose={close}
    >
      <div className="capacity-badge">
        <Coins size={16} aria-hidden="true" />
        <span>{progress.coins} coins</span>
      </div>
      <div className="skin-grid">
        {SKINS.map((skin) => {
          const owned = progress.ownedSkins.includes(skin.id);
          const wearing = progress.skin === skin.id;
          const missing = skin.price - progress.coins;
          return (
            <button
              key={skin.id}
              type="button"
              className={`skin-card ${wearing ? 'active' : ''}`}
              aria-pressed={wearing}
              disabled={!owned && missing > 0}
              onClick={() => handleTap(skin)}
            >
              <SkinFigure skin={skin} />
              <strong>{skin.name}</strong>
              <span>
                {wearing ? (
                  <>
                    <Check size={13} /> Wearing
                  </>
                ) : owned ? (
                  'Wear'
                ) : missing > 0 ? (
                  `${skin.price} • need ${missing} more`
                ) : confirmId === skin.id ? (
                  `Buy for ${skin.price}?`
                ) : (
                  <>
                    <Coins size={13} /> {skin.price}
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
