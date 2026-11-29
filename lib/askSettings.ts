export const ASK_SETTINGS = {
  dnd: 'Do Not Disturb',
  dndMobile: 'Do Not Disturb for the mobile app',
  dndWeb: 'Do Not Disturb for the web app',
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
  const command = text.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/-/g, ' ').replace(/\s+/g, ' ').replace(/ please$/, '');
  const scope = command.match(/ (?:for|on) (?:the )?(mobile app|web app|all apps|both apps)$/);
  const action = scope?.[1] === 'mobile app' ? 'dndMobile' : scope?.[1] === 'web app' ? 'dndWeb' : 'dnd';
  const phrase = scope ? command.slice(0, scope.index) : command;
  const target = '(?:do not disturb|don[’\']t disturb|dnd)(?: mode)?';
  const on = new RegExp(`^(?:please )?(?:(?:enable|turn on|switch on) ${target}|(?:turn |switch )?${target} on)(?: please)?$`);
  const off = new RegExp(`^(?:please )?(?:(?:disable|turn off|switch off) ${target}|(?:turn |switch )?${target} off)(?: please)?$`);
  return on.test(phrase) ? settingAction(action, 'on') : off.test(phrase) ? settingAction(action, 'off') : null;
}
