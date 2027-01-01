import { AnimatePresence, motion } from 'framer-motion';
import { Player } from '../../../core/domain/player/Player';
import { getRankName } from '../../../core/domain/player/PlayerRank';
import { TurnCall } from '../../store/tableStore';
import { Character, Expression } from '../../characters/cast';
import { FacePortrait } from './FacePortrait';

interface SeatPlateProps {
  player: Player;
  character: Character;
  seatIndex: number;
  isLocal: boolean;
  isCurrent: boolean;
  /** 効果を起こしている最中か */
  isActing: boolean;
  isLast: boolean;
  /** この人に出す吹き出し */
  call: TurnCall | null;
}

const SEAT_CLASSES = [
  'left-3 bottom-3',
  'left-3 top-[34%] max-md:top-[24%]',
  'left-1/2 top-2 -translate-x-[250%] max-md:-translate-x-1/2',
  'right-3 top-[34%] max-md:top-[24%]',
];

export const SeatPlate: React.FC<SeatPlateProps> = ({
  player, character, seatIndex, isLocal, isCurrent, isActing, isLast, call,
}) => {
  const isFront = seatIndex === 0;
  const expression: Expression = player.isFinished ? (isLast ? 'sad' : 'joy') : isActing ? 'fierce' : 'calm';
  // 狭い画面では、自分の顔は手札に場所を譲る
  const size = isFront ? 'w-[188px] h-[196px] max-[1000px]:hidden' : 'w-[112px] h-[112px] max-md:w-[76px] max-md:h-[76px]';

  return (
    <div className={`seat-in absolute pointer-events-none ${SEAT_CLASSES[seatIndex]} ${isFront ? (isLocal ? 'max-[1000px]:bottom-auto max-[1000px]:top-[62%]' : 'max-[1000px]:bottom-40') : ''}`}>
      <div className={`relative ${size}`}>
        {isCurrent && <div className="turn-frame absolute -inset-[5px] rounded-md" />}
        <div
          className="absolute inset-0 rounded-sm overflow-hidden transition-[filter] duration-500"
          style={{
            background: `radial-gradient(circle at 50% 35%, ${character.color}88, #150e24 75%)`,
            boxShadow: `inset 0 0 0 2px ${isCurrent ? '#ffe9a8' : '#8f5f14'}, 0 10px 30px rgba(0,0,0,.55)`,
            filter: isCurrent || isActing || player.isFinished ? 'none' : 'brightness(.72)',
          }}
        >
          <motion.div
            className="absolute inset-0"
            animate={{ scale: isActing ? 1.16 : 1, y: isActing ? -4 : 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 18 }}
          >
            <FacePortrait character={character} expression={expression} className="breathe" />
          </motion.div>
        </div>

        <AnimatePresence>
          {player.isFinished && (
            <motion.div
              initial={{ scale: 3.2, opacity: 0, rotate: -24 }}
              animate={{ scale: 1, opacity: 1, rotate: -10 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 20 }}
              className="absolute -right-3 -top-3 font-display font-black text-4xl text-foil drop-shadow-[0_3px_3px_rgba(0,0,0,.9)]"
            >
              {player.finishPosition}位
            </motion.div>
          )}
        </AnimatePresence>

        {call && (
          <div
            key={call.id}
            className={`pass-bubble absolute top-2 px-4 py-1.5 font-black text-lg rounded-full shadow-xl whitespace-nowrap ${
              call.kind === 'skip' ? 'bg-rose-600 text-white' : 'bg-cream text-ink'} ${
              seatIndex === 3 ? 'right-full mr-2' : 'left-full ml-2'
            }`}
          >
            {call.kind === 'skip' ? '飛ばし' : 'パス'}
          </div>
        )}
      </div>

      <div
        className="relative mt-1 flex items-center gap-2 px-2.5 py-1 rounded-sm whitespace-nowrap bg-ink/85"
        style={{ borderLeft: `4px solid ${character.color}` }}
      >
        <span className={`font-bold max-w-[9em] truncate ${isCurrent ? 'text-gold-light' : ''}`}>{player.name}</span>
        {player.rank && <span className="text-xs font-bold text-gold">{getRankName(player.rank)}</span>}
        {!isLocal && !player.isFinished && (
          <span className="ml-auto pl-2 font-display font-black text-lg leading-none" aria-label={`残り${player.hand.cards.length}枚`}>
            {player.hand.cards.length}
            <span className="text-[10px] font-sans ml-0.5 opacity-70">枚</span>
          </span>
        )}
      </div>
    </div>
  );
};
