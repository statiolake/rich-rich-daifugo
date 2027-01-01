import { AnimatePresence, motion } from 'framer-motion';
import { Suit } from '../../../core/domain/card/Card';
import { GameLogEntry, useGameStore } from '../../store/gameStore';
import { SUIT_SYMBOLS } from '../../utils/suit';

const VISIBLE_COUNT = 6;

const TYPE_COLORS: Record<GameLogEntry['type'], string> = {
  play: 'text-cream',
  pass: 'text-cream/50',
  effect: 'text-gold-light',
  system: 'text-sky-300',
  finish: 'text-emerald-300',
};

export const GameLog: React.FC = () => {
  const logs = useGameStore(state => state.gameLogs).slice(-VISIBLE_COUNT);

  return (
    <div className="absolute top-16 right-3 pointer-events-none flex flex-col items-end gap-1 max-w-[300px] text-[13px] max-md:hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        {logs.map((log, index) => (
          <motion.div
            key={log.id}
            layout="position"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: .35 + .65 * (index + 1) / logs.length, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: .22, ease: 'easeOut' }}
            className={`px-2.5 py-0.5 bg-gradient-to-l from-ink/90 to-ink/30 border-r-2 border-gold/60 text-right ${TYPE_COLORS[log.type]}`}
          >
            {log.playerName && <span className="font-bold mr-1.5">{log.playerName}</span>}
            {log.message}
            {log.cards?.map((card, i) => (
              <span
                key={i}
                className={`ml-1 font-bold ${card.suit === Suit.HEART || card.suit === Suit.DIAMOND ? 'text-rose-400' : 'text-white'}`}
              >
                {card.suit === Suit.JOKER ? 'JOKER' : card.rank + SUIT_SYMBOLS[card.suit]}
              </span>
            ))}
            {log.effectNames?.map(name => <span key={name} className="ml-1 font-bold text-gold">{name}</span>)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
