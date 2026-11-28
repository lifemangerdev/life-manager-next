export const ASK_SETTINGS = {
  dnd: 'Do Not Disturb',
  reminders: 'Schedule, habit and task reminders',
  remHab: 'Habit reminders',
  remTodo: 'Todo and goal reminders',
} as const;

export type AskSetting = keyof typeof ASK_SETTINGS;
export type SettingAction = { op: 'setting'; key: AskSetting; value: 'on' | 'off'; label: string };

export function settingAction(key: unknown, value: unknown): SettingAction | null {
  if (typeof key !== 'string' || !Object.hasOwn(ASK_SETTINGS, key) || (value !== 'on' && value !== 'off')) return null;
  const setting = key as AskSetting;
  return { op: 'setting', key: setting, value, label: `${ASK_SETTINGS[setting]}: ${value === 'on' ? 'On' : 'Off'}` };
}

/** Unambiguous permanent DND toggles can run locally for typed and spoken commands. */
export function directSettingCommand(text: string): SettingAction | null {
  const command = text.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/-/g, ' ').replace(/\s+/g, ' ');
  const target = '(?:do not disturb|don[’\']t disturb|dnd)(?: mode)?';
  const on = new RegExp(`^(?:please )?(?:(?:enable|turn on|switch on) ${target}|(?:turn |switch )?${target} on)(?: please)?$`);
  const off = new RegExp(`^(?:please )?(?:(?:disable|turn off|switch off) ${target}|(?:turn |switch )?${target} off)(?: please)?$`);
  return on.test(command) ? settingAction('dnd', 'on') : off.test(command) ? settingAction('dnd', 'off') : null;
}
