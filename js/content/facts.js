// Science-backed facts shown on /science and one a day on the homepage.
// Every number below was checked against the study's PubMed abstract on 29 December 2026.
// Rules: say who was tested, say "linked to" for observational studies, never round a claim up.
// After editing, run: node scripts/build-science.mjs && node scripts/sync-partials.mjs
//
// evidence: 'trials' (review of controlled trials), 'link' (observational, cannot prove cause),
//           'early' (one small study)

export const TOPICS = { muscle: 'Muscle', fat_loss: 'Fat loss', food: 'Food', movement: 'Daily movement', sleep: 'Sleep' };

export const EVIDENCE = {
  trials: { label: 'Tested in trials', note: 'Several controlled trials, pooled together. The strongest kind of evidence here.' },
  link: { label: 'A link, not proof', note: 'Large groups followed for years. Shows what goes together, but cannot prove cause.' },
  early: { label: 'Early evidence', note: 'One small study. Useful clue, could change.' },
};

export const FACTS = [
  {
    id: 'protein', topic: 'muscle', evidence: 'trials', big: '1.6 g', unit: 'of protein per kg, per day',
    claim: 'This much protein is enough to build muscle.',
    detail: 'People who lifted and ate extra protein gained more muscle and strength. Past about 1.6 g per kg of body weight a day, more protein added no more muscle.',
    who: '49 trials, 1,863 healthy adults doing strength training',
    action: 'At 75 kg, aim for about 120 g a day across 3 or 4 meals. If you have kidney disease, ask your doctor first.',
    source: { cite: 'Morton et al. British Journal of Sports Medicine, 2018', doi: '10.1136/bjsports-2017-097608', pmid: '28698222' },
  },
  {
    id: 'steps', topic: 'movement', evidence: 'link', big: '7,000', unit: 'steps a day',
    claim: 'You do not need 10,000 to benefit.',
    detail: 'Compared with 2,000 steps a day, 7,000 was linked to a 47% lower risk of dying during the studies. For several outcomes the benefit began to level off at around 5,000 to 7,000.',
    who: '57 studies of adults wearing step counters',
    action: 'Stuck at 3,000? Add a 10-minute walk after lunch and another after dinner, then build up.',
    viz: { caption: 'Risk of dying, compared with 2,000 steps', rows: [['2,000 steps', 100, '100'], ['7,000 steps', 53, '53']] },
    source: { cite: 'Ding et al. The Lancet Public Health, 2025', doi: '10.1016/S2468-2667(25)00164-1', pmid: '40713949' },
  },
  {
    id: 'coffee', topic: 'sleep', evidence: 'trials', big: '9 hours', unit: 'between your last coffee and bed',
    claim: 'Caffeine late in the day costs you sleep.',
    detail: 'Caffeine cut sleep by 45 minutes on average. To avoid that, the review put the cut-off for a regular coffee at 8.8 hours before bed, and for a pre-workout scoop at 13.2 hours.',
    who: '24 studies',
    action: 'Asleep by 11 pm? Finish your last coffee by 2 pm.',
    viz: { caption: 'Hours to leave before bed', rows: [['Coffee, 107 mg caffeine', 67, '8.8 h'], ['Pre-workout, 217.5 mg', 100, '13.2 h']] },
    source: { cite: 'Gardiner et al. Sleep Medicine Reviews, 2023', doi: '10.1016/j.smrv.2023.101764', pmid: '36870101' },
  },
  {
    id: 'tea-iron', topic: 'food', evidence: 'early', big: '49%', unit: 'less iron absorbed with one cup of tea',
    claim: 'Chai with your meal gets in the way of iron.',
    detail: 'One cup of black tea with a rice meal cut iron absorption by 49% in women with healthy iron levels. Two cups cut it by 66%. Adding vitamin C to the meal did the opposite and raised it by at least 270%.',
    who: '20 young Indian women, single meals. Milky chai was not tested',
    action: 'Keep chai between meals, and squeeze lemon on your dal.',
    viz: { caption: 'Iron absorbed from the same rice meal', rows: [['No tea', 100, '100'], ['1 cup of tea', 51, '51'], ['2 cups of tea', 34, '34']] },
    source: { cite: 'Thankachan et al. American Journal of Clinical Nutrition, 2008', doi: '10.1093/ajcn/87.4.881', pmid: '18400710' },
  },
  {
    id: 'sleep-fat', topic: 'fat_loss', evidence: 'early', big: '55%', unit: 'less of the weight lost came from fat',
    claim: 'Short sleep makes a diet work worse.',
    detail: 'The same people ate the same reduced calories for two weeks at a time. With 8.5 hours in bed they lost 1.4 kg of fat. With 5.5 hours they lost 0.6 kg of fat and more lean mass.',
    who: '10 overweight adults, each tested both ways',
    action: 'In a fat-loss phase, protect your sleep before you cut more food.',
    viz: { caption: 'Fat lost in two weeks', rows: [['8.5 h in bed', 100, '1.4 kg'], ['5.5 h in bed', 43, '0.6 kg']] },
    source: { cite: 'Nedeltcheva et al. Annals of Internal Medicine, 2010', doi: '10.7326/0003-4819-153-7-201010050-00006', pmid: '20921542' },
  },
  {
    id: 'after-meal-walk', topic: 'movement', evidence: 'trials', big: 'Right after', unit: 'eating is the best time to walk',
    claim: 'A walk after your meal flattens the sugar rise.',
    detail: 'Moving after a meal lowered the blood sugar rise compared with sitting still, and starting sooner worked better. Exercise before the meal made no clear difference.',
    who: '8 small trials, 116 people, 47 of them with type 2 diabetes. The authors rated the trials at high risk of bias',
    action: 'Walk for 10 minutes as soon as you finish lunch or dinner.',
    source: { cite: 'Engeroff et al. Sports Medicine, 2023', doi: '10.1007/s40279-022-01808-7', pmid: '36715875' },
  },
  {
    id: 'twice-a-week', topic: 'muscle', evidence: 'trials', big: 'Twice', unit: 'a week for each muscle',
    claim: 'Splitting the same work over two days grows more muscle.',
    detail: 'With the total work matched, training a muscle twice a week beat once a week for growth. Whether three times is better still was not clear.',
    who: '10 studies, at least 4 weeks long, in people without injuries or chronic illness',
    action: 'Two full-body days or an upper and lower split both cover it.',
    viz: { caption: 'Size of the muscle growth effect', rows: [['Lower frequency', 61, '0.30'], ['Higher frequency', 100, '0.49']] },
    source: { cite: 'Schoenfeld et al. Sports Medicine, 2016', doi: '10.1007/s40279-016-0543-8', pmid: '27102172' },
  },
  {
    id: 'fibre', topic: 'food', evidence: 'link', big: '25 to 29 g', unit: 'of fibre a day',
    claim: 'More fibre goes with better long-term health.',
    detail: 'People who ate the most fibre had a 15 to 30% lower risk of early death, heart disease, stroke, type 2 diabetes and bowel cancer than those who ate the least. In trials, more fibre also meant lower body weight and blood pressure.',
    who: '185 long-term studies and 58 trials',
    action: 'Add a katori of rajma or chana and one fruit to your day. Build up slowly and drink water.',
    source: { cite: 'Reynolds et al. The Lancet, 2019', doi: '10.1016/S0140-6736(18)31809-9', pmid: '30638909' },
  },
  {
    id: 'exercise-snacks', topic: 'movement', evidence: 'trials', big: '5 minutes', unit: 'or less, at least twice a day',
    claim: 'Tiny workouts still make you fitter.',
    detail: 'Short bursts on three or more days a week improved heart and lung fitness in inactive adults. They did not change body composition, blood pressure or cholesterol, so think fitness first.',
    who: '11 trials, 414 inactive people',
    action: 'Climb the office stairs briskly between meetings, twice a day. If you have a heart condition, check with your doctor first.',
    source: { cite: 'Rodríguez et al. British Journal of Sports Medicine, 2026', doi: '10.1136/bjsports-2025-110027', pmid: '41057224' },
  },
  {
    id: 'push-ups', topic: 'muscle', evidence: 'early', big: 'Same gains', unit: 'from push-ups and bench press',
    claim: 'Push-ups build strength when you make them hard enough.',
    detail: 'One group did heavy bench press, another did push-ups with a resistance band set to feel just as hard. After 5 weeks both had gained similar strength.',
    who: '30 university students who already trained',
    action: 'No gym today? Add a band or a loaded backpack so the last few reps are a fight.',
    video: '4ywpa8f90rM',
    source: { cite: 'Calatayud et al. Journal of Strength and Conditioning Research, 2015', doi: '10.1519/JSC.0000000000000589', pmid: '24983847' },
  },
  {
    id: 'water', topic: 'fat_loss', evidence: 'early', big: '2 kg', unit: 'more lost in 12 weeks',
    claim: 'Water before meals can help a diet along.',
    detail: 'Everyone ate fewer calories. The group that also drank 500 ml of water before each main meal lost about 2 kg more over 12 weeks.',
    who: '48 overweight adults aged 55 to 75',
    action: 'While you are in a deficit, drink two glasses before lunch and dinner. Skip this if your doctor limits your fluids.',
    video: 'X59ebf_0FcA',
    source: { cite: 'Dennis et al. Obesity, 2010', doi: '10.1038/oby.2009.235', pmid: '19661958' },
  },
  {
    id: 'walk-breaks', topic: 'movement', evidence: 'trials', big: 'Walk', unit: 'instead of standing at your desk',
    claim: 'Walking breaks do more than a standing desk.',
    detail: 'Breaking up a day of sitting with short, easy walks lowered blood sugar and insulin after meals. Standing breaks helped blood sugar less and did nothing for insulin.',
    who: '7 one-day trials, mostly in overweight adults',
    action: 'Take one call an hour on your feet and moving.',
    viz: { caption: 'Drop in blood sugar after meals (effect size)', rows: [['Standing breaks', 43, '0.31'], ['Walking breaks', 100, '0.72']] },
    source: { cite: 'Buffey et al. Sports Medicine, 2022', doi: '10.1007/s40279-022-01649-4', pmid: '35147898' },
  },
  {
    id: 'sleep-regularity', topic: 'sleep', evidence: 'link', big: '20 to 48%', unit: 'lower risk of early death',
    claim: 'Regular sleep may matter more than long sleep.',
    detail: 'People with steady sleep and wake times had a lower risk of dying over about six years than the most irregular fifth. Regularity predicted risk better than hours slept did.',
    who: '60,977 adults in the UK, average age 63, wearing wrist sensors',
    action: 'Pick one wake-up time and keep it on Sunday too.',
    source: { cite: 'Windred et al. Sleep, 2024', doi: '10.1093/sleep/zsad253', pmid: '37738616' },
  },
  {
    id: 'strength-minutes', topic: 'muscle', evidence: 'link', big: '30 to 60 min', unit: 'of strength work a week',
    claim: 'A little lifting goes a long way.',
    detail: 'Adults who did strength work had a 10 to 17% lower risk of early death, heart disease, cancer and diabetes. The biggest drop showed up at around 30 to 60 minutes a week.',
    who: '16 long-term studies of adults',
    action: 'Start with two 30-minute sessions a week.',
    source: { cite: 'Momma et al. British Journal of Sports Medicine, 2022', doi: '10.1136/bjsports-2021-105061', pmid: '35228201' },
  },
];

// Same fact for everyone on a given day in India, moving on by one each day.
export function factIndexForDay(now = new Date(), n = FACTS.length) {
  return Math.floor((now.getTime() + 5.5 * 3600e3) / 864e5) % n;
}
