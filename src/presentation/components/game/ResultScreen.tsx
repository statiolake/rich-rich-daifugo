import { motion } from 'framer-motion';
import { GameState } from '../../../core/domain/game/GameState';
import { getRankName } from '../../../core/domain/player/PlayerRank';
import { characterOf } from '../../characters/cast';
import { FacePortrait } from '../player/FacePortrait';
import { Portrait } from '../player/Portrait';

interface ResultScreenProps {
  gameState: GameState;
  /** 次のラウンドを始められないとき（対戦のゲスト）は null */
  onContinue: (() => void) | null;
  onBackToTitle: () => void;
}

export const ResultScreen: React.FC<ResultScreenProps> = ({ gameState, onContinue, onBackToTitle }) => {
  const ranking = [...gameState.players].sort((a, b) => a.finishPosition! - b.finishPosition!);
  const winner = ranking[0];
  const champion = characterOf(gameState, winner.id);

  return (
    <motion.div
      className="absolute inset-0 overflow-y-auto overflow-x-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: .4 }}
    >
      <div className="fixed inset-0 bg-gradient-to-r from-ink/10 via-ink/30 to-ink/90 max-lg:bg-ink/70" />

      <motion.div
        className="fixed bottom-0 left-[2%] h-[94vh] max-lg:hidden"
        style={{ filter: `drop-shadow(0 0 60px ${champion.color}aa)` }}
        initial={{ x: -260, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay: .25, duration: .8, ease: [.16, 1, .3, 1] }}
      >
        <Portrait character={champion} expression="joy" className="h-full breathe" />
      </motion.div>
      <motion.div
        className="fixed left-[4%] bottom-[7%] -rotate-6 max-lg:hidden"
        initial={{ scale: 3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: .8, type: 'spring', stiffness: 320, damping: 22 }}
      >
        <div className="relative font-brush leading-none text-[min(20vh,15vw)] whitespace-nowrap">
          <span aria-hidden className="absolute inset-0" style={{ WebkitTextStroke: '.13em #2a0410', filter: 'drop-shadow(0 .05em .06em #000)' }}>
            {winner.rank && getRankName(winner.rank)}
          </span>
          <span className="relative text-foil">{winner.rank && getRankName(winner.rank)}</span>
        </div>
      </motion.div>

      <div className="relative min-h-full ml-auto w-full max-w-[560px] lg:mr-[4%] px-4 py-16 flex flex-col justify-center gap-3">
        {ranking.map((player, index) => {
          const character = characterOf(gameState, player.id);
          const isFirst = index === 0;
          const isLast = index === ranking.length - 1;
          return (
            <motion.div
              key={player.id}
              className="relative flex items-center gap-4 max-sm:gap-2 pr-6 overflow-hidden"
              style={{
                height: isFirst ? 112 : 84,
                background: `linear-gradient(90deg, ${character.color}${isFirst ? 'cc' : '66'}, rgba(11,8,20,.92) 62%)`,
                borderLeft: `6px solid ${isFirst ? '#ffe9a8' : character.color}`,
                clipPath: 'polygon(0 0, 100% 0, calc(100% - 22px) 100%, 0 100%)',
              }}
              initial={{ x: 620 }}
              animate={{ x: 0 }}
              // 下の順位から順に発表する
              transition={{ delay: .35 + (ranking.length - 1 - index) * .16, type: 'spring', stiffness: 190, damping: 24 }}
            >
              <span className={`w-16 max-sm:w-11 text-center font-display font-black ${isFirst ? 'text-6xl' : 'text-4xl'}`} style={{ textShadow: '0 3px 6px #000' }}>
                {index + 1}
              </span>
              <div className="self-stretch w-28 max-sm:w-20 shrink-0 relative">
                <FacePortrait character={character} expression={isFirst ? 'joy' : isLast ? 'sad' : 'calm'} />
              </div>
              <span className={`font-black truncate ${isFirst ? 'text-3xl max-sm:text-xl' : 'text-xl max-sm:text-base'}`} style={{ textShadow: '0 2px 5px #000' }}>
                {player.name}
              </span>
              <span className={`ml-auto font-display font-black whitespace-nowrap ${isFirst ? 'text-2xl text-foil' : 'text-lg text-gold-light'}`}>
                {player.rank && getRankName(player.rank)}
              </span>
            </motion.div>
          );
        })}

        <motion.div
          className="mt-5 flex flex-wrap justify-center gap-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.3, duration: .35 }}
        >
          <button onClick={onBackToTitle} className="game-btn-secondary">タイトルに戻る</button>
          {onContinue
            ? <button onClick={onContinue} className="game-btn-primary">次のラウンドへ</button>
            : <p className="self-center text-cream/70">ホストが次のラウンドを始めるのを待っています</p>}
        </motion.div>
      </div>
    </motion.div>
  );
};
