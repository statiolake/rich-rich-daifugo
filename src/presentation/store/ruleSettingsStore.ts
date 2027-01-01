import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RuleSettings, DEFAULT_RULE_SETTINGS } from '../../core/domain/game/RuleSettings';

interface RuleSettingsStore {
  settings: RuleSettings;
  updateSetting: (key: keyof RuleSettings, value: boolean) => void;
  resetToDefault: () => void;
}

export const useRuleSettingsStore = create<RuleSettingsStore>()(
  persist(
    (set) => ({
      settings: { ...DEFAULT_RULE_SETTINGS },

      updateSetting: (key, value) => {
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: value,
          },
        }));
      },

      resetToDefault: () => {
        set({ settings: { ...DEFAULT_RULE_SETTINGS } });
      },
    }),
    {
      name: 'daifugo-rule-settings',
      // 保存したあとに増えたルールは既定値にし、なくなったルールは捨てる
      merge: (persisted, current) => {
        const saved = (persisted as Partial<RuleSettingsStore> | undefined)?.settings ?? {};
        const known = Object.entries(saved).filter(([key]) => key in DEFAULT_RULE_SETTINGS);
        return { ...current, settings: { ...DEFAULT_RULE_SETTINGS, ...Object.fromEntries(known) } };
      },
    }
  )
);
