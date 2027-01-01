// The muscle groups of the exercise library, in the order they are shown.
// group: the broader group used by the database, the portal and older links.
export const MUSCLES = {
  chest: { name: 'Chest', path: 'chest', group: 'chest', intro: 'Pressing and fly movements for the whole chest, from knee push-ups to the barbell bench.' },
  back: { name: 'Back', path: 'back', group: 'back', intro: 'Pulls and rows for the lats and the middle of your back.' },
  shoulders: { name: 'Shoulders', path: 'shoulders', group: 'shoulders', intro: 'Presses for strength, raises for width, and rear shoulder work for posture.' },
  biceps: { name: 'Biceps', path: 'biceps', group: 'arms', intro: 'Curls for every kind of equipment, including a few that train the stretch.' },
  triceps: { name: 'Triceps', path: 'triceps', group: 'arms', intro: 'The back of the arm, which makes up most of its size.' },
  forearms: { name: 'Forearms and grip', path: 'forearms', group: 'arms', intro: 'For a stronger grip on your pulls and less tired wrists at the keyboard.' },
  traps: { name: 'Traps and upper back', path: 'traps', group: 'back', intro: 'Shrugs, carries and face pulls for the top of your back and better posture.' },
  core: { name: 'Core and abs', path: 'core', group: 'core', intro: 'Holds that protect your back and weighted moves that build the abs.' },
  lowerback: { name: 'Lower back', path: 'lower-back', group: 'back', intro: 'From gentle floor work to the deadlift. Good for people who sit all day.' },
  quads: { name: 'Quads', path: 'quads', group: 'legs', intro: 'Squats, lunges and leg presses for the front of your thighs.' },
  hamstrings: { name: 'Hamstrings', path: 'hamstrings', group: 'legs', intro: 'Hinges and leg curls for the back of your thighs. You need both.' },
  glutes: { name: 'Glutes and hips', path: 'glutes', group: 'glutes', intro: 'Thrusts, kickbacks and hip work for the biggest muscle in your body.' },
  calves: { name: 'Calves and shins', path: 'calves', group: 'legs', intro: 'Straight-leg and bent-leg raises. Calves like slow reps and a full stretch.' },
  fullbody: { name: 'Full body and cardio', path: 'full-body', group: 'full_body', intro: 'When you have 20 minutes and want your heart working as well as your muscles.' },
  mobility: { name: 'Stretching and mobility', path: 'mobility', group: 'mobility', intro: 'Short stretches for desk-stiff hips, shoulders, back and ankles.' },
};
export const EQUIP = { bodyweight: 'Bodyweight', dumbbell: 'Dumbbell', barbell: 'Barbell', machine: 'Machine', cable: 'Cable', band: 'Band', kettlebell: 'Kettlebell', other: 'Other kit' };
export const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

// "At home": no gym machine, bar or bench needed.
const NEEDS_BAR = new Set(['chest-dip', 'triceps-dip', 'pull-up', 'chin-up', 'hanging-leg-raise', 'hanging-knee-raise', 'inverted-row', 'dead-hang', 'nordic-curl']);
const HOME_KIT = new Set(['jump-rope', 'stability-ball-leg-curl', 'ab-wheel-rollout']);
export const atHome = (x) => (['bodyweight', 'band'].includes(x.equipment) && !NEEDS_BAR.has(x.slug)) || HOME_KIT.has(x.slug);
