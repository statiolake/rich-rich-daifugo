import { motion } from 'framer-motion';

interface SelectionPanelProps {
  prompt?: string;
  children: React.ReactNode;
}

/** 選択を求める画面に共通の、説明と操作の並び */
export const SelectionPanel: React.FC<SelectionPanelProps> = ({ prompt, children }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: .22, ease: 'easeOut' }}
    className="flex flex-col items-center gap-3 [&>*]:pointer-events-auto"
  >
    {prompt && <div className="game-panel px-6 py-2.5 text-gold-light font-bold">{prompt}</div>}
    {children}
  </motion.div>
);
