/**
 * Zero-Equipment Calisthenics Exercise Database
 * Strict Rule: Body, floor, and optional bare wall ONLY.
 * No pull-up bars, chairs, tables, towels, or resistance bands.
 */

export const CATEGORIES = {
  push: { id: 'push', label: 'Push', shortLabel: 'Push', color: '#38bdf8' },
  pull: { id: 'pull', label: 'Pull (Floor)', shortLabel: 'Pull', color: '#a78bfa' },
  legs: { id: 'legs', label: 'Legs', shortLabel: 'Legs', color: '#34d399' },
  core: { id: 'core', label: 'Core', shortLabel: 'Core', color: '#fbbf24' },
  warmup: { id: 'warmup', label: 'Warm-up & Mobility', shortLabel: 'Warm-up', color: '#fb923c' },
  cooldown: { id: 'cooldown', label: 'Cool-down & Stretch', shortLabel: 'Cool-down', color: '#2dd4bf' }
};

export const DIFFICULTIES = {
  beginner: { id: 'beginner', label: 'Beginner', rank: 1 },
  intermediate: { id: 'intermediate', label: 'Intermediate', rank: 2 },
  advanced: { id: 'advanced', label: 'Advanced', rank: 3 }
};

export const EXERCISES = [
  // ===================== PUSH =====================
  {
    id: 'wall-pushup',
    name: 'Wall Push-ups',
    category: 'push',
    muscleGroup: 'Chest, Front Delts & Triceps',
    surface: 'Wall',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 60,
    easierId: null,
    harderId: 'knee-pushup',
    breathing: 'Inhale lowering chest to wall, exhale pushing back.',
    formCues: [
      'Stand arm-length from a bare wall, hands at chest height slightly wider than shoulders.',
      'Keep a straight line from heels to head with glutes and core braced.',
      'Bend elbows at a 45° angle until chest nears the wall, then press smoothly back.'
    ]
  },
  {
    id: 'knee-pushup',
    name: 'Knee Push-ups',
    category: 'push',
    muscleGroup: 'Chest, Front Delts & Triceps',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 60,
    easierId: 'wall-pushup',
    harderId: 'standard-pushup',
    breathing: 'Inhale on the way down, exhale on the press.',
    formCues: [
      'Place hands under shoulders and keep a straight diagonal line from knees to head.',
      'Avoid letting hips sag or pike upward—squeeze glutes and abs.',
      'Lower chest with elbows tucked ~45°, pause briefly, and press to full lockout.'
    ]
  },
  {
    id: 'standard-pushup',
    name: 'Standard Push-ups',
    category: 'push',
    muscleGroup: 'Chest, Front Delts & Triceps',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'knee-pushup',
    harderId: 'diamond-pushup',
    breathing: 'Inhale descending under control, exhale driving away from the floor.',
    formCues: [
      'Hands slightly wider than shoulder-width, fingers spread firmly into the floor.',
      'Maintain a hollow-body plank: glutes tight, ribs tucked, neutral neck.',
      'Lower until chest hovers just above the floor, elbows at ~45°, then push up.'
    ]
  },
  {
    id: 'wide-pushup',
    name: 'Wide Push-ups',
    category: 'push',
    muscleGroup: 'Chest & Anterior Shoulders',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'knee-pushup',
    harderId: 'archer-pushup',
    breathing: 'Inhale down slowly, exhale pressing through the palms.',
    formCues: [
      'Place hands ~1.5x shoulder width with fingers turned slightly outward.',
      'Keep shoulders packed down away from ears throughout the movement.',
      'Control the descent for 2 seconds and drive up without shrugging.'
    ]
  },
  {
    id: 'diamond-pushup',
    name: 'Diamond Push-ups',
    category: 'push',
    muscleGroup: 'Triceps & Inner Chest',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 90,
    easierId: 'standard-pushup',
    harderId: 'pseudo-planche-pushup',
    breathing: 'Inhale lowering chest to thumbs, exhale extending elbows strongly.',
    formCues: [
      'Bring thumbs and index fingers together beneath the sternum to form a diamond.',
      'Keep elbows tracking close to your ribs instead of flaring wide.',
      'Maintain a rigid plank from ankles to shoulders on every rep.'
    ]
  },
  {
    id: 'pike-pushup',
    name: 'Pike Push-ups',
    category: 'push',
    muscleGroup: 'Shoulders & Upper Chest',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 8,
    restSeconds: 90,
    easierId: 'knee-pushup',
    harderId: 'wall-handstand-hold',
    breathing: 'Inhale lowering head forward of hands, exhale pressing hips high.',
    formCues: [
      'Start in an inverted V (pike) with hips lifted high and heels slightly off the floor.',
      'Lower the crown of your head forward past your fingertips (tripod path), not straight between hands.',
      'Press back up cleanly and push your head through between your arms at the top.'
    ]
  },
  {
    id: 'pseudo-planche-pushup',
    name: 'Pseudo-Planche Push-ups',
    category: 'push',
    muscleGroup: 'Front Delts, Chest & Biceps Tendon',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 4,
    defaultReps: 8,
    restSeconds: 105,
    easierId: 'diamond-pushup',
    harderId: 'archer-pushup',
    breathing: 'Inhale leaning forward into descent, exhale pushing while keeping the lean.',
    formCues: [
      'Place hands near waist level with fingers angled outward 45° to protect wrists.',
      'Lean shoulders forward past your hands before bending your elbows.',
      'Protract shoulder blades at the top and maintain forward lean on every rep.'
    ]
  },
  {
    id: 'archer-pushup',
    name: 'Archer Push-ups',
    category: 'push',
    muscleGroup: 'Unilateral Chest, Delts & Triceps',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 8,
    restSeconds: 105,
    easierId: 'wide-pushup',
    harderId: null,
    breathing: 'Inhale shifting toward the working arm, exhale pressing back to center.',
    formCues: [
      'Take a wide hand stance with fingers pointed outward and arms straight.',
      'Shift weight to one side, bending the working elbow while keeping the opposite arm straight.',
      'Alternate sides evenly (8 total = 4 per arm) with zero hip twist.'
    ]
  },
  {
    id: 'wall-handstand-hold',
    name: 'Wall Handstand Hold',
    category: 'push',
    muscleGroup: 'Shoulders, Traps & Core Stability',
    surface: 'Wall',
    difficulty: 'advanced',
    type: 'timer',
    defaultSets: 3,
    defaultDuration: 30,
    restSeconds: 90,
    easierId: 'pike-pushup',
    harderId: null,
    breathing: 'Take steady, controlled nasal breaths while staying tall.',
    formCues: [
      'Walk feet up a bare wall (chest-to-wall) until hands are ~15–20 cm from the wall.',
      'Push tall through the floor—fully elevate shoulders and lock elbows.',
      'Squeeze glutes and point toes to keep a straight stacked line; step down safely before fatigue.'
    ]
  },

  // ===================== PULL (FLOOR / WALL ONLY) =====================
  {
    id: 'wall-scapular-slides',
    name: 'Wall Scapular Slides',
    category: 'pull',
    muscleGroup: 'Mid/Lower Traps & Rotator Cuff',
    surface: 'Wall',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 45,
    easierId: null,
    harderId: 'prone-scapular-retractions',
    breathing: 'Exhale sliding arms up, inhale pulling elbows down into ribs.',
    formCues: [
      'Stand with tailbone, upper back, and head gently touching a flat wall.',
      'Press backs of wrists and elbows lightly into the wall in a W shape.',
      'Slide arms overhead into a Y without arching your lower back, then pull down squeezing shoulder blades.'
    ]
  },
  {
    id: 'prone-scapular-retractions',
    name: 'Prone Scapular Retractions',
    category: 'pull',
    muscleGroup: 'Rhomboids & Mid-Back',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 14,
    restSeconds: 60,
    easierId: 'wall-scapular-slides',
    harderId: 'prone-superman-pulls',
    breathing: 'Exhale squeezing shoulder blades together, inhale lowering slowly.',
    formCues: [
      'Lie face down on the floor, forehead resting gently or hovering 2 cm above the mat.',
      'Extend elbows out at 90° (goalpost position) and lift forearms off the floor.',
      'Pinch shoulder blades back and down for a 2-second peak contraction each rep.'
    ]
  },
  {
    id: 'floor-ytw-raises',
    name: 'Floor Y-T-W Raises',
    category: 'pull',
    muscleGroup: 'Rear Delts, Traps & Upper Back',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 60,
    easierId: 'wall-scapular-slides',
    harderId: 'reverse-snow-angels',
    breathing: 'Exhale on each lift, inhale lowering with control.',
    formCues: [
      'Lie prone with neck neutral (eyes looking at the floor) and glutes lightly engaged.',
      'Lift thumbs toward the ceiling in a Y, then out to a T, then pulled back into a W (= 1 rep).',
      'Focus on moving from the shoulder blades—avoid jerking with the lower back.'
    ]
  },
  {
    id: 'prone-superman-pulls',
    name: 'Prone Superman Pulls',
    category: 'pull',
    muscleGroup: 'Lats, Rhomboids & Spinal Erectors',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'prone-scapular-retractions',
    harderId: 'floor-sliding-pulls',
    breathing: 'Exhale pulling elbows toward hips, inhale reaching arms overhead.',
    formCues: [
      'Lie face down, lift chest slightly off the floor with arms extended overhead.',
      'Drive elbows down toward your ribcage as if doing a lat pulldown, squeezing lats hard.',
      'Hold the retracted squeeze for 1–2 seconds before extending smoothly forward.'
    ]
  },
  {
    id: 'reverse-snow-angels',
    name: 'Reverse Snow Angels',
    category: 'pull',
    muscleGroup: 'Posterior Delts, Traps & Upper Back',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'floor-ytw-raises',
    harderId: 'prone-swimmers',
    breathing: 'Breathe steadily throughout each slow full-arc sweep.',
    formCues: [
      'Lie face down with arms at your sides, palms facing the floor and hovering off the ground.',
      'Sweep straight arms in a wide arc overhead until thumbs nearly touch, rotating palms down.',
      'Reverse the arc slowly back to hips while keeping chest lightly elevated and neck relaxed.'
    ]
  },
  {
    id: 'prone-swimmers',
    name: 'Prone Hover Swimmers',
    category: 'pull',
    muscleGroup: 'Full Upper Back, Rear Delts & Rotators',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 4,
    defaultReps: 10,
    restSeconds: 75,
    easierId: 'reverse-snow-angels',
    harderId: null,
    breathing: 'Exhale sweeping behind the back, inhale bringing hands overhead.',
    formCues: [
      'Start prone with arms reaching overhead, hovering off the floor.',
      'Sweep arms wide and rotate shoulders internally to hover backs of hands over your lower back without touching.',
      'Reverse slowly to overhead—keep tempo deliberate (3–4 seconds per full cycle).'
    ]
  },
  {
    id: 'floor-sliding-pulls',
    name: 'Floor Sliding Pulls',
    category: 'pull',
    muscleGroup: 'Lats, Biceps & Upper Back',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 4,
    defaultReps: 10,
    restSeconds: 90,
    easierId: 'prone-superman-pulls',
    harderId: null,
    breathing: 'Exhale pulling torso forward along the floor, inhale resetting.',
    formCues: [
      'Lie face down on a smooth floor (socks or bare forearms), reaching hands overhead with palms pressed down.',
      'Engage lats and pull your body forward by driving elbows back toward your ribs against floor friction.',
      'Reset smoothly to full extension; keep core braced so hips do not wiggle side to side.'
    ]
  },
  {
    id: 'supine-elbow-bridge-pulls',
    name: 'Supine Elbow Back Bridge Pulls',
    category: 'pull',
    muscleGroup: 'Rear Delts, Rhomboids & Mid-Back',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'prone-scapular-retractions',
    harderId: 'floor-sliding-pulls',
    breathing: 'Exhale driving elbows into the floor to lift upper back, inhale lowering.',
    formCues: [
      'Lie on your back with knees bent, feet flat, and elbows bent 90° pinned beside your ribs.',
      'Press your elbows straight down into the floor to lift your chest and upper back off the ground.',
      'Squeeze shoulder blades tightly at the top for 2 seconds, then lower slowly.'
    ]
  },

  // ===================== LEGS =====================
  {
    id: 'bodyweight-squat',
    name: 'Bodyweight Squats',
    category: 'legs',
    muscleGroup: 'Quads, Glutes & Adductors',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 15,
    restSeconds: 60,
    easierId: null,
    harderId: 'split-squat',
    breathing: 'Inhale descending into the squat, exhale standing tall.',
    formCues: [
      'Feet shoulder-width apart, toes turned slightly out, weight balanced over mid-foot.',
      'Sit hips back and down until thighs are at least parallel, knees tracking over toes.',
      'Keep chest proud and heels planted as you drive up to full hip extension.'
    ]
  },
  {
    id: 'glute-bridge',
    name: 'Glute Bridges',
    category: 'legs',
    muscleGroup: 'Glutes & Hamstrings',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 15,
    restSeconds: 60,
    easierId: null,
    harderId: 'single-leg-glute-bridge',
    breathing: 'Exhale lifting hips, inhale lowering slowly.',
    formCues: [
      'Lie on your back with knees bent, feet hip-width apart about one hand-length from glutes.',
      'Drive through heels and squeeze glutes to form a straight line from shoulders to knees.',
      'Avoid over-arching the lower back—tuck ribs down and pause 1 second at the top.'
    ]
  },
  {
    id: 'calf-raises',
    name: 'Standing Calf Raises',
    category: 'legs',
    muscleGroup: 'Calves & Ankle Stability',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 18,
    restSeconds: 45,
    easierId: null,
    harderId: 'single-leg-calf-raise',
    breathing: 'Exhale rising onto toes, inhale lowering with control.',
    formCues: [
      'Stand tall on flat floor (optionally rest fingertips lightly on a wall for balance).',
      'Press through the ball of the big toe to lift heels as high as possible.',
      'Pause 1 second at peak height, then lower heels gently without bouncing.'
    ]
  },
  {
    id: 'wall-sit',
    name: 'Wall Sit',
    category: 'legs',
    muscleGroup: 'Quads & Muscular Endurance',
    surface: 'Wall',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 3,
    defaultDuration: 40,
    restSeconds: 60,
    easierId: null,
    harderId: 'split-squat',
    breathing: 'Steady, rhythmic breaths—do not hold your breath.',
    formCues: [
      'Press entire back flat against a bare wall and slide down until thighs are parallel to the floor.',
      'Position ankles directly below knees (90° knee angle).',
      'Keep hands off your thighs—rest them by your sides or across your chest.'
    ]
  },
  {
    id: 'reverse-lunge',
    name: 'Reverse Lunges',
    category: 'legs',
    muscleGroup: 'Quads, Glutes & Balance',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'bodyweight-squat',
    harderId: 'split-squat',
    breathing: 'Inhale stepping back and lowering, exhale driving through front foot.',
    formCues: [
      'Step one foot backward and lower the back knee smoothly toward the floor.',
      'Keep front shin nearly vertical and torso upright with core engaged.',
      'Push through the front mid-foot and heel to stand tall; alternate legs (12 total = 6/side).'
    ]
  },
  {
    id: 'split-squat',
    name: 'Floor Split Squats',
    category: 'legs',
    muscleGroup: 'Quads & Glutes (Unilateral)',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'bodyweight-squat',
    harderId: 'shrimp-squat',
    breathing: 'Inhale lowering straight down, exhale driving up through front leg.',
    formCues: [
      'Take a long staggered stance on the flat floor (zero elevation needed), back heel lifted.',
      'Drop straight down until the back knee lightly kisses the floor, keeping 75% weight on the front leg.',
      'Complete half the reps per leg (or alternate sets evenly) with zero knee cave.'
    ]
  },
  {
    id: 'single-leg-glute-bridge',
    name: 'Single-Leg Glute Bridges',
    category: 'legs',
    muscleGroup: 'Unilateral Glutes & Hamstrings',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 75,
    easierId: 'glute-bridge',
    harderId: null,
    breathing: 'Exhale driving hips up on one leg, inhale lowering smoothly.',
    formCues: [
      'Lie on your back, one foot planted firmly and the opposite knee pulled lightly toward your chest.',
      'Push through the planted heel to lift hips until torso and thigh align.',
      'Keep pelvis completely level—do not let the lifted side drop (6 per side = 12 total).'
    ]
  },
  {
    id: 'single-leg-calf-raise',
    name: 'Single-Leg Calf Raises',
    category: 'legs',
    muscleGroup: 'Calves & Foot Strength',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 14,
    restSeconds: 60,
    easierId: 'calf-raises',
    harderId: null,
    breathing: 'Exhale lifting onto one forefoot, inhale lowering slowly.',
    formCues: [
      'Stand on one leg on flat floor, light fingertip touch on a wall if needed for balance.',
      'Rise to maximum height on the forefoot, pause 1 second, and lower over 2 seconds.',
      'Perform reps evenly on both sides.'
    ]
  },
  {
    id: 'cossack-squat',
    name: 'Cossack Squats',
    category: 'legs',
    muscleGroup: 'Adductors, Quads, Glutes & Hip Mobility',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 90,
    easierId: 'split-squat',
    harderId: 'shrimp-squat',
    breathing: 'Inhale shifting deep to one side, exhale driving back up.',
    formCues: [
      'Stand in a wide straddle stance and shift hips deeply over one bent leg.',
      'Keep the bent-leg heel glued to the floor while rotating the straight-leg toes upward.',
      'Maintain an upright chest and alternate smoothly from side to side.'
    ]
  },
  {
    id: 'jump-squat',
    name: 'Explosive Jump Squats',
    category: 'legs',
    muscleGroup: 'Quads, Glutes & Power',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 90,
    easierId: 'bodyweight-squat',
    harderId: null,
    breathing: 'Inhale loading down, exhale explosively on takeoff.',
    formCues: [
      'Drop into a controlled half-to-parallel squat, swinging arms slightly behind you.',
      'Explode vertically through full ankle, knee, and hip extension.',
      'Land softly on the balls of your feet, rolling immediately into heels to absorb force quietly.'
    ]
  },
  {
    id: 'shrimp-squat',
    name: 'Shrimp Squat Progression',
    category: 'legs',
    muscleGroup: 'Single-Leg Quads, Glutes & Control',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 8,
    restSeconds: 105,
    easierId: 'split-squat',
    harderId: null,
    breathing: 'Inhale lowering on one leg, exhale driving straight up.',
    formCues: [
      'Stand on one leg, bending the other knee behind you (hold the rear foot with one hand or hover it).',
      'Hinge slightly forward for balance and lower until the rear knee taps the floor gently.',
      'Press through the standing mid-foot to rise without bouncing off the back knee (4 per leg).'
    ]
  },

  // ===================== CORE =====================
  {
    id: 'bird-dog',
    name: 'Bird Dog',
    category: 'core',
    muscleGroup: 'Deep Core, Glutes & Lower Back',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 45,
    easierId: null,
    harderId: 'dead-bug',
    breathing: 'Exhale extending opposite arm and leg, inhale returning to tabletop.',
    formCues: [
      'Start on hands and knees with wrists under shoulders and knees under hips.',
      'Reach right arm forward and left leg straight back without arching your lower back.',
      'Hold 2 seconds with hips square to the floor, then switch sides.'
    ]
  },
  {
    id: 'dead-bug',
    name: 'Dead Bug',
    category: 'core',
    muscleGroup: 'Transverse Abdominis & Hip Control',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 12,
    restSeconds: 60,
    easierId: 'bird-dog',
    harderId: 'hollow-body-hold',
    breathing: 'Exhale fully as opposite arm and leg lower; inhale returning.',
    formCues: [
      'Lie on your back, arms straight up and knees bent 90° above hips.',
      'Press your lower back firmly into the floor—zero gap allowed.',
      'Slowly extend opposite arm and leg close to the floor, pause, and return cleanly.'
    ]
  },
  {
    id: 'forearm-plank',
    name: 'Forearm Plank',
    category: 'core',
    muscleGroup: 'Anterior Core & Shoulder Stability',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 3,
    defaultDuration: 40,
    restSeconds: 60,
    easierId: null,
    harderId: 'hollow-body-hold',
    breathing: 'Controlled slow breaths while keeping abs braced.',
    formCues: [
      'Elbows stacked directly under shoulders, forearms parallel, legs fully straight.',
      'Tuck tailbone slightly (posterior pelvic tilt) and squeeze glutes and quads.',
      'Pull elbows isometrically toward toes to maximize abdominal tension.'
    ]
  },
  {
    id: 'side-plank',
    name: 'Side Plank (Switch Halfway)',
    category: 'core',
    muscleGroup: 'Obliques & Lateral Hip Stabilizers',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'timer',
    defaultSets: 3,
    defaultDuration: 40,
    restSeconds: 60,
    easierId: 'forearm-plank',
    harderId: null,
    breathing: 'Keep breathing smoothly; switch sides at the halfway mark.',
    formCues: [
      'Stack elbow under shoulder and lift hips into a straight line from ankles to head.',
      'Keep top hip stacked directly over bottom hip—avoid rolling forward.',
      'Hold 20s per side (or half of the timer duration per side).'
    ]
  },
  {
    id: 'hollow-body-hold',
    name: 'Hollow Body Hold',
    category: 'core',
    muscleGroup: 'Full Anterior Core & Gymnastic Line',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'timer',
    defaultSets: 3,
    defaultDuration: 30,
    restSeconds: 75,
    easierId: 'dead-bug',
    harderId: 'v-ups',
    breathing: 'Short, steady breaths while keeping ribs knitted down.',
    formCues: [
      'Lie supine, glue lower back into the floor, and lift shoulder blades and straight legs off the ground.',
      'Reach arms overhead by your ears (or by your hips to scale) with toes pointed.',
      'If your lower back arches off the floor, raise legs slightly higher to restore contact.'
    ]
  },
  {
    id: 'lying-leg-raises',
    name: 'Lying Leg Raises',
    category: 'core',
    muscleGroup: 'Lower Abs & Hip Flexors',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 75,
    easierId: 'dead-bug',
    harderId: 'v-ups',
    breathing: 'Exhale raising legs up, inhale lowering slowly.',
    formCues: [
      'Lie flat with hands resting beside hips and lower back pressed into the floor.',
      'Keep legs straight and lift them smoothly to 90°, then lower over 3 seconds without touching heels down.',
      'Stop lowering the moment your lower back begins to lift.'
    ]
  },
  {
    id: 'mountain-climbers',
    name: 'Controlled Mountain Climbers',
    category: 'core',
    muscleGroup: 'Core, Hip Flexors & Conditioning',
    surface: 'Floor',
    difficulty: 'intermediate',
    type: 'timer',
    defaultSets: 3,
    defaultDuration: 35,
    restSeconds: 60,
    easierId: 'forearm-plank',
    harderId: null,
    breathing: 'Rhythmic steady exhale on every knee drive.',
    formCues: [
      'Start in a strong high plank with shoulders stacked directly over wrists.',
      'Drive one knee briskly toward your chest while keeping hips level and low.',
      'Alternate smoothly without bouncing your hips upward.'
    ]
  },
  {
    id: 'v-ups',
    name: 'Gymnastic V-Ups',
    category: 'core',
    muscleGroup: 'Full Rectus Abdominis & Compression',
    surface: 'Floor',
    difficulty: 'advanced',
    type: 'reps',
    defaultSets: 3,
    defaultReps: 10,
    restSeconds: 90,
    easierId: 'hollow-body-hold',
    harderId: null,
    breathing: 'Exhale folding into the V, inhale returning to hollow position.',
    formCues: [
      'Start in a hollow body position with straight arms overhead and straight legs hovering.',
      'Simultaneously lift torso and straight legs to meet in a V, reaching fingertips toward toes.',
      'Lower with full control back to hollow without slamming heels onto the floor.'
    ]
  },

  // ===================== WARM-UP & MOBILITY =====================
  {
    id: 'arm-circles-shoulders',
    name: 'Arm Circles & Shoulder Rolls',
    category: 'warmup',
    muscleGroup: 'Shoulders & Upper Back',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 45,
    restSeconds: 15,
    easierId: null,
    harderId: null,
    breathing: 'Relaxed, deep rhythmic breathing.',
    formCues: [
      'Stand tall and draw gradual circles forward for 20s, then backward for 20s.',
      'Keep ribs stacked over pelvis instead of flaring your chest.',
      'Finish with 5 slow shoulder shrugs and rolls back.'
    ]
  },
  {
    id: 'cat-cow-flow',
    name: 'Cat-Cow Spine Flow',
    category: 'warmup',
    muscleGroup: 'Thoracic & Lumbar Spine',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 45,
    restSeconds: 15,
    easierId: null,
    harderId: null,
    breathing: 'Inhale arching gently (Cow), exhale rounding upper back (Cat).',
    formCues: [
      'Start on hands and knees with hands spread wide.',
      'Move segment by segment through your spine without rushing.',
      'Press firmly through palms as you round your upper back.'
    ]
  },
  {
    id: 'scapular-pushups-warmup',
    name: 'Scapular Push-ups',
    category: 'warmup',
    muscleGroup: 'Serratus Anterior & Shoulder Blades',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 1,
    defaultReps: 12,
    restSeconds: 15,
    easierId: null,
    harderId: null,
    breathing: 'Inhale pinching shoulder blades together, exhale pushing floor away.',
    formCues: [
      'Hold a high plank (or kneeling plank) with elbows completely locked.',
      'Let chest sink slightly to retract shoulder blades, then push tall to protract them.',
      'Only your shoulder blades move—keep elbows straight and hips still.'
    ]
  },
  {
    id: 'worlds-greatest-stretch',
    name: "World's Greatest Stretch",
    category: 'warmup',
    muscleGroup: 'Hips, Hamstrings & Thoracic Spine',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 60,
    restSeconds: 15,
    easierId: null,
    harderId: null,
    breathing: 'Exhale opening chest toward the sky.',
    formCues: [
      'Step into a deep runner lunge with both hands inside your front foot.',
      'Rotate your inside arm up toward the ceiling, following your hand with your eyes.',
      'Alternate left and right sides smoothly for the full minute.'
    ]
  },
  {
    id: 'inchworm-walkouts',
    name: 'Inchworm Walkouts',
    category: 'warmup',
    muscleGroup: 'Hamstrings, Core & Shoulders',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'reps',
    defaultSets: 1,
    defaultReps: 6,
    restSeconds: 20,
    easierId: null,
    harderId: null,
    breathing: 'Exhale hinging forward, inhale walking back to stand.',
    formCues: [
      'Hinge at hips to touch the floor with straight (or slightly softened) knees.',
      'Walk hands forward into a crisp plank, pause 1 second with glutes braced.',
      'Walk hands back toward feet and stand tall.'
    ]
  },

  // ===================== COOL-DOWN & STRETCH =====================
  {
    id: 'childs-pose-reach',
    name: "Child's Pose Reach",
    category: 'cooldown',
    muscleGroup: 'Lats, Shoulders & Lower Back',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 45,
    restSeconds: 10,
    easierId: null,
    harderId: null,
    breathing: 'Long, slow exhales melting chest toward the floor.',
    formCues: [
      'Sit hips back onto heels and reach fingertips far forward on the floor.',
      'Relax your forehead toward the mat and let shoulders release tension.',
      'Optionally walk hands slightly left then right to stretch each lat.'
    ]
  },
  {
    id: 'wall-chest-stretch',
    name: 'Wall Chest & Shoulder Opener',
    category: 'cooldown',
    muscleGroup: 'Pecs & Front Delts',
    surface: 'Wall',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 50,
    restSeconds: 10,
    easierId: null,
    harderId: null,
    breathing: 'Deep nasal inhales, long relaxed exhales; switch sides halfway.',
    formCues: [
      'Place one forearm or palm flat against a bare wall at shoulder height.',
      'Gently turn your chest away until you feel a comfortable stretch across the chest.',
      'Hold 25 seconds per side without forcing the shoulder joint.'
    ]
  },
  {
    id: 'figure-four-stretch',
    name: 'Lying Figure-4 Glute Stretch',
    category: 'cooldown',
    muscleGroup: 'Glutes & Piriformis',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 50,
    restSeconds: 10,
    easierId: null,
    harderId: null,
    breathing: 'Slow exhales relaxing your hips; switch sides halfway.',
    formCues: [
      'Lie on your back, cross right ankle over left knee, and gently pull left thigh toward chest.',
      'Keep head and shoulders resting comfortably on the floor.',
      'Hold 25 seconds per side.'
    ]
  },
  {
    id: 'supine-spinal-twist',
    name: 'Supine Spinal Twist',
    category: 'cooldown',
    muscleGroup: 'Lower Back, Obliques & Chest',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 50,
    restSeconds: 10,
    easierId: null,
    harderId: null,
    breathing: 'Exhale deeper into the twist; switch sides at 25 seconds.',
    formCues: [
      'Lie on your back, extend arms out in a T, and let both bent knees fall gently to one side.',
      'Keep both shoulder blades heavy toward the floor.',
      'Turn gaze opposite your knees if comfortable.'
    ]
  },
  {
    id: 'seated-hamstring-fold',
    name: 'Seated Hamstring Fold',
    category: 'cooldown',
    muscleGroup: 'Hamstrings & Calves',
    surface: 'Floor',
    difficulty: 'beginner',
    type: 'timer',
    defaultSets: 1,
    defaultDuration: 45,
    restSeconds: 10,
    easierId: null,
    harderId: null,
    breathing: 'Inhale lengthening spine, exhale folding gently forward.',
    formCues: [
      'Sit tall on the floor with legs extended forward (soft bend in knees is fine).',
      'Hinge forward from your hips toward your shins or ankles without rounding aggressively.',
      'Hold a gentle stretch—no bouncing.'
    ]
  }
];

const EXERCISE_MAP = new Map(EXERCISES.map((ex) => [ex.id, ex]));

export function getExerciseById(id) {
  return EXERCISE_MAP.get(id) || null;
}

export function getExercisesByCategory(category) {
  return EXERCISES.filter((ex) => ex.category === category);
}

/**
 * Returns same-category alternatives for replacing an exercise in a workout.
 * Sorted by closeness in difficulty to the current exercise.
 */
export function getAlternatives(exerciseId) {
  const current = getExerciseById(exerciseId);
  if (!current) return [];
  const currentRank = DIFFICULTIES[current.difficulty]?.rank ?? 2;
  return EXERCISES.filter(
    (ex) => ex.category === current.category && ex.id !== current.id
  ).sort((a, b) => {
    const diffA = Math.abs((DIFFICULTIES[a.difficulty]?.rank ?? 2) - currentRank);
    const diffB = Math.abs((DIFFICULTIES[b.difficulty]?.rank ?? 2) - currentRank);
    return diffA - diffB;
  });
}

/**
 * Builds the full progression ladder containing this exercise (easiest -> hardest).
 */
export function getProgressionChain(exerciseId) {
  const start = getExerciseById(exerciseId);
  if (!start) return [];

  // Walk backwards to the easiest root
  let root = start;
  const visited = new Set([root.id]);
  while (root.easierId && EXERCISE_MAP.has(root.easierId) && !visited.has(root.easierId)) {
    root = EXERCISE_MAP.get(root.easierId);
    visited.add(root.id);
  }

  // Walk forwards from root
  const chain = [];
  const seen = new Set();
  let cursor = root;
  while (cursor && !seen.has(cursor.id)) {
    chain.push(cursor);
    seen.add(cursor.id);
    cursor = cursor.harderId ? EXERCISE_MAP.get(cursor.harderId) : null;
  }
  return chain;
}

export function filterExercises({ query = '', category = 'all', difficulty = 'all' } = {}) {
  const q = query.trim().toLowerCase();
  return EXERCISES.filter((ex) => {
    if (category !== 'all' && ex.category !== category) return false;
    if (difficulty !== 'all' && ex.difficulty !== difficulty) return false;
    if (q) {
      const hay = `${ex.name} ${ex.muscleGroup} ${ex.category} ${ex.surface}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
