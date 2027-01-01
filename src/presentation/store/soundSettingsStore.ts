import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SoundSettingsStore {
  isMusicOn: boolean;
  isEffectOn: boolean;
  toggleMusic: () => void;
  toggleEffect: () => void;
}

export const useSoundSettingsStore = create<SoundSettingsStore>()(persist(set => ({
  isMusicOn: true,
  isEffectOn: true,
  toggleMusic: () => set(state => ({ isMusicOn: !state.isMusicOn })),
  toggleEffect: () => set(state => ({ isEffectOn: !state.isEffectOn })),
}), { name: 'daifugo_sound' }));
