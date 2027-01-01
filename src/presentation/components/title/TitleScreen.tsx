import { motion } from 'framer-motion';
import logoUrl from '../../../assets/scene/logo.webp';
import { DEALER, HEIRESS, JESTER, REBEL } from '../../characters/cast';
import { Portrait } from '../player/Portrait';

interface TitleScreenProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  isWatching: boolean;
  onWatchingChange: (isWatching: boolean) => void;
  onStart: () => void;
  onMultiplayer: () => void;
  onSettings: () => void;
}

/** 立ち絵の並び。外側の人ほど奥に立つ */
const LINEUP = [
  { character: REBEL, className: 'left-[-5%] bottom-0 h-[80vh]', from: -160, delay: .55 },
  { character: JESTER, className: 'right-[-5%] bottom-0 h-[80vh]', from: 160, delay: .55 },
  { character: HEIRESS, className: 'left-[11%] bottom-[7vh] h-[90vh]', from: -200, delay: .35 },
  { character: DEALER, className: 'right-[11%] bottom-[7vh] h-[90vh]', from: 200, delay: .35 },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  playerName, onPlayerNameChange, isWatching, onWatchingChange, onStart, onMultiplayer, onSettings,
}) => (
  <motion.div
    className="absolute inset-0 overflow-hidden"
    exit={{ opacity: 0, scale: 1.08 }}
    transition={{ duration: .45, ease: 'easeIn' }}
  >
    {LINEUP.map(({ character, className, from, delay }) => (
      <motion.div
        key={character.color}
        className={`absolute max-lg:hidden ${className}`}
        style={{ filter: `drop-shadow(0 0 34px ${character.color}88)` }}
        initial={{ x: from, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ delay, duration: .9, ease: [.16, 1, .3, 1] }}
      >
        <Portrait character={character} expression="calm" className="h-full breathe" />
      </motion.div>
    ))}
    <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-ink via-ink/70 to-transparent" />

    <div className="absolute inset-0 flex flex-col items-center justify-end pb-[4vh]">
      <motion.h1
        initial={{ scale: 2.4, opacity: 0, filter: 'blur(14px)' }}
        animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
        transition={{ duration: .55, delay: .15, ease: [.2, .9, .25, 1] }}
      >
        <img src={logoUrl} alt="大富豪" draggable={false} className="w-[min(80vw,68vh)] drop-shadow-[0_8px_18px_#000]" />
      </motion.h1>
      <motion.p
        className="mt-1 mb-[2.5vh] font-display font-black text-gold-light text-[min(3vh,3.4vw)] tracking-[.42em] indent-[.42em]"
        style={{ textShadow: '0 2px 8px #000' }}
        initial={{ opacity: 0, letterSpacing: '1em' }}
        animate={{ opacity: 1, letterSpacing: '.42em' }}
        transition={{ delay: .5, duration: .8, ease: 'easeOut' }}
      >
        RICH RICH DAIFUGO
      </motion.p>

      <motion.div
        className="flex flex-col items-center gap-3.5 px-4"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: .75, duration: .5, ease: 'easeOut' }}
      >
        <button onClick={onStart} className="game-btn-primary !text-2xl min-w-[340px] !py-4">ゲーム開始</button>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={onMultiplayer} className="game-btn-secondary">マルチプレイ</button>
          <button onClick={onSettings} className="game-btn-secondary">ルール設定</button>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-bold">
          <label className="flex items-center gap-2 whitespace-nowrap">
            名前
            <input
              type="text"
              value={playerName}
              onChange={e => onPlayerNameChange(e.target.value)}
              placeholder="あなた"
              maxLength={12}
              className="game-input !w-40 !py-1.5"
            />
          </label>
          <label className="flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={isWatching} onChange={e => onWatchingChange(e.target.checked)} className="game-toggle" />
            CPU同士の対戦を見る
          </label>
        </div>
      </motion.div>
    </div>
  </motion.div>
);
