/** The four dashboard sections; also the tabs under the message. */
export const VIEWS = ['day', 'sleep', 'hrv', 'act'] as const;
export type View = (typeof VIEWS)[number];

export function isView(value: string): value is View {
  return (VIEWS as readonly string[]).includes(value);
}
