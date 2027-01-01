import { useSoundSettingsStore } from '../../store/soundSettingsStore';

const ToggleButton: React.FC<{ label: string; isOn: boolean; onToggle: () => void; children: React.ReactNode }> = ({
  label, isOn, onToggle, children,
}) => (
  <button
    onClick={onToggle}
    aria-label={label}
    aria-pressed={isOn}
    title={label}
    className={`relative w-10 h-10 grid place-items-center rounded-full bg-ink/80 border transition-colors ${
      isOn ? 'border-gold text-gold-light' : 'border-cream/25 text-cream/40'
    }`}
  >
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
      {!isOn && <path d="M4 4L20 20" />}
    </svg>
  </button>
);

export const SoundToggles: React.FC = () => {
  const { isMusicOn, isEffectOn, toggleMusic, toggleEffect } = useSoundSettingsStore();
  return (
    <div className="fixed top-3 right-3 z-[130] flex gap-2">
      <ToggleButton label="BGM" isOn={isMusicOn} onToggle={toggleMusic}>
        <path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" />
      </ToggleButton>
      <ToggleButton label="効果音" isOn={isEffectOn} onToggle={toggleEffect}>
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" />
      </ToggleButton>
    </div>
  );
};
