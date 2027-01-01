import { AnimatePresence, motion } from 'framer-motion';
import { GameState } from '../../../core/domain/game/GameState';
import { StatusLabel, statusLabelsOf } from './statusLabels';

const TONE_COLORS: Record<StatusLabel['tone'], string> = {
  danger: '#ff4a3a',
  shift: '#4fb7ff',
  limit: '#ffb52e',
  fortune: '#6fe09a',
};

export const GameStatusPanel: React.FC<{ gameState: GameState }> = ({ gameState }) => (
  <div className="absolute top-3 left-3 pointer-events-none flex flex-col items-start gap-1.5">
    <div className="px-4 py-1 bg-ink/80 border-l-4 border-gold">
      <span className="text-sm text-cream/70 mr-2">第</span>
      <span className="font-display font-black text-2xl">{gameState.round}</span>
      <span className="text-sm text-cream/70 ml-2">ラウンド</span>
    </div>
    <div className="flex flex-wrap gap-1.5 max-w-[250px]">
      <AnimatePresence mode="popLayout">
        {statusLabelsOf(gameState).map(({ label, tone }) => (
          <motion.span
            key={label}
            layout
            initial={{ opacity: 0, scale: 1.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: .7 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            className="px-2.5 py-0.5 text-sm font-black bg-ink/85 -skew-x-12"
            style={{ color: TONE_COLORS[tone], boxShadow: `inset 3px 0 0 ${TONE_COLORS[tone]}, 0 0 14px ${TONE_COLORS[tone]}44` }}
          >
            <span className="inline-block skew-x-12">{label}</span>
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  </div>
);
