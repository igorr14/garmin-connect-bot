import { escapeHtml } from './html.ts';

interface ActivityLabel {
  emoji: string;
  name: string;
}

// Garmin names activities in the watch's language ("Fuerza", "Remo indoor"),
// so the label comes from the type key instead.
const ACTIVITY_TYPES: Record<string, ActivityLabel> = {
  running: { emoji: '🏃', name: 'Біг' },
  trail_running: { emoji: '🏃', name: 'Трейл' },
  treadmill_running: { emoji: '🏃', name: 'Біг на доріжці' },
  walking: { emoji: '🚶', name: 'Ходьба' },
  casual_walking: { emoji: '🚶', name: 'Прогулянка' },
  speed_walking: { emoji: '🚶', name: 'Швидка ходьба' },
  hiking: { emoji: '🥾', name: 'Похід' },
  cycling: { emoji: '🚴', name: 'Велосипед' },
  road_biking: { emoji: '🚴', name: 'Шосейний велосипед' },
  mountain_biking: { emoji: '🚵', name: 'Гірський велосипед' },
  indoor_cycling: { emoji: '🚴', name: 'Велотренажер' },
  strength_training: { emoji: '🏋️', name: 'Силове тренування' },
  indoor_rowing: { emoji: '🚣', name: 'Веслування в залі' },
  rowing: { emoji: '🚣', name: 'Веслування' },
  lap_swimming: { emoji: '🏊', name: 'Плавання в басейні' },
  open_water_swimming: { emoji: '🏊', name: 'Плавання у відкритій воді' },
  yoga: { emoji: '🧘', name: 'Йога' },
  pilates: { emoji: '🧘', name: 'Пілатес' },
  elliptical: { emoji: '🏃', name: 'Еліптичний тренажер' },
  stair_climbing: { emoji: '🪜', name: 'Підйом по сходах' },
  hiit: { emoji: '🔥', name: 'HIIT' },
  cardio: { emoji: '❤️‍🔥', name: 'Кардіо' },
  indoor_cardio: { emoji: '❤️‍🔥', name: 'Кардіо в залі' },
  resort_skiing_snowboarding_ws: { emoji: '⛷️', name: 'Гірські лижі' },
  stand_up_paddleboarding_v2: { emoji: '🏄', name: 'SUP' },
};

/** Emoji and Ukrainian name for an activity; unknown types fall back to Garmin's own name. */
export function describeActivity(typeKey: string | undefined, fallbackName: string): ActivityLabel {
  const fallback = typeof fallbackName === 'string' ? fallbackName.trim().slice(0, 80) : '';
  return (typeKey && Object.hasOwn(ACTIVITY_TYPES, typeKey) && ACTIVITY_TYPES[typeKey])
    || { emoji: '🏅', name: escapeHtml(fallback || 'Тренування') };
}
