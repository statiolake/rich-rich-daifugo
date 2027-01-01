import { Card as CardType, getSuitColor } from '../../../core/domain/card/Card';
import { SUIT_SYMBOLS } from '../../utils/suit';

interface CardProps {
  card: CardType;
  isSelected: boolean;
  onClick: () => void;
}

/** 選択の画面に並べるカード。卓上のカードは 3D で描く */
export const Card: React.FC<CardProps> = ({ card, isSelected, onClick }) => {
  const color = getSuitColor(card.suit);
  return (
    <button
      data-silent
      onClick={onClick}
      aria-pressed={isSelected}
      className={`
        w-16 h-24 rounded-md bg-gradient-to-br from-white to-[#f1e9d8] font-display font-black leading-tight
        transition-[transform,box-shadow] duration-150 ease-out
        ${color === 'red' ? 'text-[#c4122f]' : color === 'black' ? 'text-[#15161f]' : 'text-[#6a1db0]'}
        ${isSelected ? '-translate-y-3 shadow-[0_0_0_3px_#ffb52e,0_0_24px_#ffb52e]' : 'shadow-lg hover:-translate-y-1'}
      `}
    >
      {color ? <><div className="text-2xl">{card.rank}</div><div className="text-3xl">{SUIT_SYMBOLS[card.suit]}</div></> : 'JOKER'}
    </button>
  );
};
