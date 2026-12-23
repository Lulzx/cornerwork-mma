/* Every position and move: coaching text plus the keyframes that animate it.
   k(ms to arrive, ms to hold, red pose, blue pose, step title, step text, options) */
const { MOVES, STYLES, PATH, PHASES } = (() => {
  const DIRS = ['pf', 'cf', 'look', 'hu', 'le', 're', 'lk', 'rk', 'lt', 'rt'];
  const at = (x, z, yaw, p) => { // stance-frame pose [forward, up, right] -> world
    const c = Math.cos(yaw * Math.PI / 180), s = Math.sin(yaw * Math.PI / 180), rot = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c], o = {};
    for (const f in p) {
      const v = p[f];
      if (typeof v === 'string') o[f] = v;
      else if (typeof v[0] === 'string') o[f] = [v[0], ...rot(v.slice(1))];
      else { const r = rot(v); o[f] = DIRS.includes(f) ? r : [r[0] + x, r[1], r[2] + z]; }
    }
    return o;
  };
  const spinX = (p, deg, cy, cz) => { // roll a world pose about the x axis
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), o = {};
    for (const f in p) {
      const v = p[f]; if (typeof v === 'string' || typeof v[0] === 'string') { o[f] = v; continue; }
      const d = DIRS.includes(f), y = v[1] - (d ? 0 : cy), z = v[2] - (d ? 0 : cz);
      o[f] = [v[0], y * c - z * s + (d ? 0 : cy), y * s + z * c + (d ? 0 : cz)];
    }
    return o;
  };
  const turn = p => at(0, 0, 180, p);              // spin a world pose half way round
  const move = (p, x, z = 0) => at(x, z, 0, p);
  const k = (d, h, a, b, t, x, o = {}) => ({ d, h, a, b, t, x, ...o });

  /* standing */
  const ST = { hip: [0, .87, 0], neck: [.05, 1.34, 0], pf: [.8, 0, .6], cf: [.8, -.08, .6], look: [1, -.12, 0], lh: [.38, 1.38, -.05], rh: [.24, 1.37, .13], lf: [.27, .08, -.1], rf: [-.3, .1, .17], lt: [1, 0, .15], rt: [.85, 0, .5], re: [0, -1, .35], le: [0, -1, -.25] };
  const A = (x, o = {}) => at(x, 0, 0, { ...ST, ...o }), B = (x, o = {}) => at(x, 0, 180, { ...ST, ...o });
  const a0 = A(-.55), b0 = B(.55);

  /* clinch */
  const CL = { hip: [0, .87, 0], neck: [.08, 1.35, 0], pf: [1, 0, .25], cf: [1, 0, .1], look: [1, -.25, 0], lf: [.14, .08, -.17], rf: [-.24, .1, .17] };
  const thaiA = A(-.29, { ...CL, lh: ['o.nape', .02, .03, -.03], rh: ['o.nape', .02, 0, .03], le: [.3, -1, -.1], re: [.3, -1, .1] });
  const thaiB = B(.29, { ...CL, neck: [.12, 1.3, 0], look: [1, -.6, 0], lh: ['o.re', -.02, .06, 0], rh: ['o.le', -.02, .06, 0] });
  const ouA = A(-.21, { ...CL, neck: [.09, 1.32, -.07], look: [.8, -.1, -.7], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] });
  const ouB = B(.21, { ...CL, neck: [.09, 1.32, -.07], look: [.8, -.1, -.7], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] });

  /* ground: bottom fighter's head points to +x, top fighter works from the left */
  const LIE = { hip: [0, .13, 0], neck: [.48, .15, 0], pf: [0, 1, 0], cf: [0, 1, 0], look: [-.45, 1, 0], hu: [1, .25, 0], lf: [-.42, .08, .18], rf: [-.42, .08, -.18], lk: [-.3, 1, .15], rk: [-.3, 1, -.15], lh: [.35, .42, .12], rh: [.35, .42, -.12], le: [-.3, -.4, 1], re: [-.3, -.4, -1] };
  const GT = { hip: [-.22, .4, 0], neck: [.1, .77, 0], pf: [1, -.1, 0], cf: [1, -.35, 0], look: [1, -.6, 0], lf: [-.46, .07, -.17], rf: [-.46, .07, .17], lk: [1, -.5, -.5], rk: [1, -.5, .5], lh: ['o.rs', -.08, .1, .02], rh: ['o.ls', -.08, .1, -.02], le: [-.3, .1, -1], re: [-.3, .1, 1] };
  const GB = { ...LIE, hip: [.16, .16, 0], neck: [.63, .19, 0], pf: [-.3, 1, 0], look: [-.8, .7, 0], lf: [-.47, .52, -.05], rf: [-.47, .46, .06], lk: [-.1, .7, 1], rk: [-.1, .7, -1], lh: ['o.rw', .05, .04, .02], rh: ['o.lw', .05, .04, -.02] };
  const MT = { hip: [.1, .35, 0], neck: [.26, .82, 0], pf: [1, 0, 0], cf: [1, -.25, 0], look: [.8, -.8, 0], lf: [-.24, .07, -.27], rf: [-.24, .07, .27], lk: [1, -.4, -.8], rk: [1, -.4, .8], lh: ['o.chest', -.02, .08, -.08], rh: ['o.chest', -.02, .08, .08], le: [-.3, 0, -1], re: [-.3, 0, 1] };
  const MB = { ...LIE, lh: ['o.belly', .02, -.04, .09], rh: ['o.belly', .02, -.04, -.09] };
  const SDT = { hip: [.18, .27, -.55], neck: [.36, .42, -.12], pf: [0, -.6, 1], cf: [.1, -1, .4], look: [.5, -.5, .8], hu: [.1, .3, 1], rf: [-.14, .08, -1.16], lf: [.5, .08, -1.22], rk: [-.3, -1, .8], lk: [.2, -1, .8], lh: ['o.nape', .02, .0, .1], rh: [.12, .1, .22], le: [1, .2, .2], re: [-1, .4, .2] };
  const SDB = { ...LIE, lh: ['o.neck', .02, 0, .12], rh: ['o.rhip', .02, .04, .16], look: [-.3, 1, .35], le: [-.4, .3, 1] };
  const HFT = { ...MT, hip: [-.02, .3, -.06], neck: [.38, .47, .02], cf: [.25, -1, 0], look: [.9, -.4, .4], lh: ['o.nape', .04, 0, .08], rh: ['o.ls', -.12, -.08, .1], lf: [-.52, .08, -.3], rf: [-.5, .1, .1], rk: [.8, -.6, .5], le: [.4, .3, -1], re: [-.2, .4, 1] };
  const HFB = { ...LIE, neck: [.48, .17, 0], cf: [0, 1, .15], lf: [-.42, .14, -.14], rf: [-.5, .16, .16], lk: [-.2, .8, 1], rk: [-.1, 1, -.3], lh: ['o.back', -.08, .02, .05], rh: ['o.lhip', .1, .05, -.05] };
  const BKA = { hip: [-.2, .14, 0], neck: [-.27, .62, 0], pf: [1, .2, 0], cf: [1, 0, 0], look: [1, -.1, -.35], hu: [.1, 1, -.35], lf: [.44, .28, -.09], rf: [.44, .28, .09], lk: [.2, .7, -1], rk: [.2, .7, 1], rh: ['o.chest', .05, .02, -.03], lh: ['o.chest', .06, -.05, .02], re: [.6, .5, 1], le: [.2, -.6, -1] };
  const BKB = { hip: [.08, .13, 0], neck: [-.02, .59, 0], pf: [1, .2, 0], cf: [1, .1, 0], look: [1, -.35, 0], lf: [.7, .08, -.17], rf: [.7, .08, .17], lk: [0, 1, -.35], rk: [0, 1, .35], lh: ['o.rw', .05, .02, -.05], rh: ['o.rw', .06, -.03, .06], le: [.2, -1, -.6], re: [.2, -1, .6] };
  const TTB = { hip: [-.14, .38, 0], neck: [.32, .35, 0], pf: [0, -1, 0], cf: [0, -1, 0], look: [.5, -1, 0], hu: [1, -.3, 0], lf: [-.5, .08, -.14], rf: [-.5, .08, .14], lk: [.8, -1, -.2], rk: [.8, -1, .2], lh: [.42, .06, -.12], rh: [.42, .06, .12], le: [-.6, -.8, -.4], re: [-.6, -.8, .4] };
  const TTT = { hip: [-.42, .56, -.1], neck: [-.02, .74, -.07], pf: [1, -.5, 0], cf: [.7, -1, 0], look: [1, -.5, .2], lf: [-.62, .08, -.4], rf: [-.72, .08, .22], lk: [1, -.4, -.5], rk: [1, -.4, .5], lh: ['o.lw', -.03, .05, 0], rh: ['o.belly', .02, 0, .02], le: [0, .4, -1], re: [0, .3, 1] };
  const HLA = { hip: [-.44, .66, 0], neck: [-.02, .87, 0], pf: [1, -.5, 0], cf: [.6, -1, 0], look: [1, -.4, 0], lf: [-.62, .1, -.27], rf: [-.95, .1, .22], rh: ['o.chin', .02, .02, -.03], lh: ['o.re', -.02, .06, 0], re: [.4, -.3, 1], le: [.2, .3, -1] };
  const HLB = { hip: [.62, .52, 0], neck: [.17, .56, .0], pf: [-.4, -1, 0], cf: [-.3, -1, 0], look: [-1, -.8, 0], hu: [-1, -.1, 0], lf: [1.0, .08, .17], rf: [1.02, .08, -.17], lk: [-1, -.7, .2], rk: [-1, -.7, -.2], rh: ['o.lk', .05, .1, .02], lh: ['o.rk', .05, .1, -.02] };
  const HOVER = { ...SDT, hip: [.16, .66, -.62], neck: [.34, .84, -.2], cf: [.1, -1, .8], lh: [.62, .5, -.1], rh: [.1, .5, -.1], rf: [-.12, .08, -1.0], lf: [.46, .08, -1.05] }; // about to drop into side control
  const STRADDLE = { ...MT, hip: [.02, .62, 0], neck: [.22, 1.06, 0], lf: [-.3, .07, -.46], rf: [-.3, .07, .46], lk: [1, 0, -.9], rk: [1, 0, .9], lh: [.42, .62, -.24], rh: [.42, .62, .24] };
  const OPEN = { ...GB, lf: [-.2, .5, .62], rf: [-.2, .5, -.62], lk: [-.4, .6, 1], rk: [-.4, .6, -1] }; // legs wide, before closing the guard

  const M = [], T = (id, m, keys) => M.push({ id, ...m, keys });

  /* ==================== POSITIONS ==================== */
  T('stance', { n: 'Fighting stance', p: 'position', d: 'mma', lv: 1, from: 'stance', to: 'stance', cam: [24, 8],
    sum: 'Everything standing starts and ends here. The MMA stance sits lower and squarer than a boxer’s so you can sprawl, and lighter on the lead leg than a wrestler’s so you can check kicks.',
    good: ['Feet just wider than the shoulders, lead toe pointing at the opponent', 'Rear heel light, weight close to 50/50', 'Chin down behind the lead shoulder, elbows covering the ribs', 'Hands ready to punch, catch a kick or stuff a shot'],
    bad: ['Feet on one line, so any kick tips you over', 'Heavy lead leg that cannot lift to check', 'Hands drifting low as you tire'],
    ctr: [['lowkick', 'A planted lead leg is the first thing they will chop.'], ['double', 'Standing too tall gives up the hips.']], next: ['jab', 'teep', 'double', 'clinch'] }, [
    k(0, 1700, a0, b0, 'Set the base', 'Lead foot forward, rear foot back and out. Someone pushing your chest or your shoulder should not move you.'),
    k(500, 900, A(-.38), B(.72), 'Step, then slide', 'The foot nearest your direction of travel moves first and the other follows the same distance. The feet never cross.'),
    k(500, 1200, A(-.55, { hip: [0, .74, 0], neck: [.14, 1.19, 0], lh: [.42, 1.12, -.06], rh: [.32, 1.12, .14] }), b0, 'Change levels', 'Drop by bending the knees with the eyes up. Punches, takedowns and sprawls all start from this same dip.'),
    k(500, 500, a0, b0, 'Return', 'Come back to the same shape after every action.')]);

  T('clinch', { n: 'Thai clinch', aka: 'Plum, double collar tie', p: 'position', d: 'muaythai', lv: 2, from: 'clinch', to: 'clinch', cam: [22, 8],
    sum: 'Both hands cup the crown of the head, forearms pinch the neck. Control of the head bends the spine, and a bent spine cannot hit back hard.',
    good: ['Stack the palms on the crown, never lace the fingers', 'Squeeze the elbows together against the collarbones', 'Stay tall with hips in; pull them onto your forearms', 'Turn them in circles so they are always taking a balance step'],
    bad: ['Pulling on the neck low down, where they can posture up', 'Standing with hips far back and arms long', 'Holding still: in small gloves they will punch the body or shoot'],
    ctr: [['overunder', 'Swim one hand inside and turn the clinch into an underhook.'], ['bodylock', 'Elbows that lift leave the waist open to a body lock.']], next: ['knee', 'elbow', 'snapdown'] }, [
    k(0, 600, A(-.4), B(.4), 'Enter behind a punch', 'Reach only when they are covering. Entering cold gets you countered.'),
    k(450, 1500, thaiA, thaiB, 'Lock the crown', 'One hand cups the back of the head, the other covers it. Forearms frame down the collarbones.'),
    k(600, 1100, A(-.29, { ...CL, hip: [0, .9, .04], neck: [.02, 1.4, 0], lh: ['o.nape', .02, .03, -.03], rh: ['o.nape', .02, 0, .03], le: [.3, -1, -.1], re: [.3, -1, .1] }), B(.33, { ...CL, neck: [.26, 1.19, .03], look: [.8, -1, 0], lh: ['o.re', -.02, .06, 0], rh: ['o.le', -.02, .06, 0] }), 'Break the posture', 'Pull their forehead to your chest while you stand tall. Their hips slide back and knees open up.')]);

  T('overunder', { n: 'Over-under clinch', aka: '50/50', p: 'position', d: 'wrestling', lv: 2, from: 'overunder', to: 'overunder', cam: [30, 8],
    sum: 'Chest to chest, one arm under and one over on each side. It is the neutral tie of cage wrestling: whoever wins the second underhook wins the exchange.',
    good: ['Underhook hand high on the shoulder blade, elbow flared to lift', 'Overhook clamps tight above their elbow', 'Forehead wedged under their jaw', 'Hips lower than theirs'],
    bad: ['Head on the outside with space between chests', 'A lazy overhook that lets them reach the waist', 'Standing square on straight legs'],
    ctr: [['hipthrow', 'If they pour weight forward, turn in and use it.'], ['ouchi', 'A wide stance leaves the inside leg open to a trip.']], next: ['bodylock', 'ouchi', 'osoto', 'hipthrow'] }, [
    k(0, 1300, ouA, ouB, 'Win the head', 'Your forehead under their jaw turns their face away and takes their power side with it.'),
    k(550, 1000, at(-.03, .03, 14, { ...CL, hip: [-.2, .82, 0], neck: [-.09, 1.28, -.07], look: [.8, -.1, -.7], lf: [-.04, .08, -.17], rf: [-.44, .1, .17], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, .08, .06], le: [0, .1, -1], re: [0, .1, 1] }), at(.03, -.03, 194, { ...CL, hip: [-.21, .9, 0], neck: [-.12, 1.38, -.06], look: [.8, .1, -.7], lf: [-.06, .08, -.17], rf: [-.46, .1, .17], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] }), 'Lift and turn', 'Raise the underhook elbow and walk to that side. Their shoulder comes up, their feet get light.'),
    k(550, 700, ouA, ouB, 'Pummel', 'Swim the overhook hand inside for the second underhook. They swim back; you keep swimming.')]);

  T('headlock', { n: 'Front headlock', p: 'position', d: 'wrestling', lv: 2, from: 'headlock', to: 'headlock', cam: [20, 14],
    sum: 'Your chest is on the back of their head and an arm is around the chin. They carry your weight on their neck while you choose between a choke, a go-behind and knees.',
    good: ['Sternum on the back of the skull, hips away', 'One hand cups the chin, the other controls the triceps', 'Stay on your toes and circle toward the triceps side'],
    bad: ['Dropping to your knees and giving your weight to the mat', 'Reaching for the choke before the head is controlled'],
    note: 'Knees to the head of a grounded opponent are a foul under the Unified Rules of MMA.',
    ctr: [['single', 'If your hips creep close, they catch a leg.'], ['bodylock', 'A loose chin lets them stand straight up into you.']], next: ['guillotine', 'rnc'] }, [
    k(0, 1500, HLA, HLB, 'Put your weight on the head', 'Your chest pins the back of the skull. Your hips stay far back where they cannot be grabbed.'),
    k(600, 1200, { ...HLA, hip: [-.3, .66, -.36], neck: [.02, .85, -.12], lf: [-.35, .1, -.75], rf: [-.78, .1, -.4], pf: [1, -.4, .5], cf: [.6, -1, .3] }, HLB, 'Circle', 'Walk toward the arm you control. They have to follow with the neck, which opens the back.')]);

  T('guard', { n: 'Closed guard', p: 'position', d: 'bjj', lv: 1, from: 'guard', to: 'guard', cam: [22, 16], bottom: true,
    sum: 'On your back with your legs locked round their waist. In sport jiu-jitsu it is an attacking position; in MMA you are being punched, so break posture or get up.',
    good: ['Ankles crossed high on the back, knees pinching', 'Pull the head and an arm down so punches have no room', 'Angle your hips; a flat guard attacks nothing'],
    bad: ['Lying flat, waiting for the referee', 'Holding the head with both hands while they hit the body', 'Leaving the ankles locked low, where the guard opens easily'],
    ctr: [['kneeslice', 'Once the ankles open, a knee cuts through the middle.'], ['gnp', 'Posture gives the top fighter elbows and punches.']], next: ['triangle', 'kimura', 'hipbump', 'standup'] }, [
    k(0, 1300, GB, GT, 'Lock the guard', 'Knees squeeze the ribs. Your hands fight for wrists and biceps before anything else.'),
    k(600, 1500, { ...GB, lh: ['o.nape', .03, .02, .02], rh: ['o.le', 0, .06, -.02], lf: [-.46, .62, -.05], rf: [-.46, .56, .06], neck: [.6, .22, 0] }, { ...GT, hip: [-.2, .36, 0], neck: [.22, .55, .02], cf: [.4, -1, 0], look: [.6, -1, .3], lh: [.62, .07, -.3], rh: [.62, .07, .3] }, 'Break the posture', 'Pull your knees to your chest and their head comes with them. Now they cannot punch hard and you can attack.')]);

  T('half', { n: 'Half guard', p: 'position', d: 'bjj', lv: 2, from: 'half', to: 'half', cam: [25, 20],
    sum: 'The bottom fighter still holds one leg. The top fighter is a knee away from mount or side control, and the underhook decides who gets what they want.',
    good: ['Top: crossface so they stare away from you', 'Top: chest heavy, hips low, trapped knee pointing at the floor', 'Bottom: get on your side with the underhook, never flat'],
    bad: ['Top: resting upright and giving the underhook', 'Bottom: hugging the head from flat on the back'],
    ctr: [['standup', 'With the underhook the bottom fighter comes up to their knees.'], ['kimura', 'A lazy top arm on the mat gets caught.']], next: ['kneeslice', 'armtriangle', 'gnp'] }, [
    k(0, 1600, HFT, HFB, 'Flatten them', 'Crossface with one arm, underhook with the other. Drive the shoulder into the jaw until both their shoulders touch the mat.'),
    k(650, 1200, { ...HFT, hip: [.02, .4, -.04], neck: [.36, .54, .02], rf: [-.36, .12, .16] }, HFB, 'Free the knee', 'Lift your hips and point the trapped knee to the floor. When it clears their thighs you are nearly in mount.')]);

  T('side', { n: 'Side control', p: 'position', d: 'bjj', lv: 1, from: 'side', to: 'side', cam: [-8, 30],
    sum: 'Across the chest with no legs in the way. It is the most stable pin and the usual result of a clean takedown or guard pass.',
    good: ['Shoulder of the crossface arm in the jaw', 'Hip-side arm blocks the near hip or controls the far one', 'Chest over chest, weight on your toes'],
    bad: ['Weight on your knees and elbows, not on them', 'Leaving space at the near hip, where the knee comes back in'],
    ctr: [['elbowescape', 'Space at the hip lets the knee slide in and recover guard.'], ['standup', 'If you chase strikes too high, they turn away and get up.']], next: ['mount', 'kimura', 'armtriangle', 'gnp'] }, [
    k(0, 1600, SDT, SDB, 'Pin the shoulders', 'Crossface under the head, chest on chest. They can only move where their head can turn, and it cannot.'),
    k(700, 1100, { ...SDT, hip: [.1, .36, -.42], neck: [.34, .5, -.06], rf: [-.05, .3, -.35], rk: [0, .8, 1], rh: [.12, .12, .2] }, SDB, 'Threaten mount', 'Slide the near knee across the belt line. If they defend it, their arms come away from their neck.')]);

  T('mount', { n: 'Mount', p: 'position', d: 'bjj', lv: 1, from: 'mount', to: 'mount', cam: [24, 16],
    sum: 'Sitting on the torso with both knees down. Every punch drops with gravity and very little the bottom fighter throws can hurt you, which makes it one of the two best places in the sport.',
    good: ['Knees high in the armpits, feet tucked under their hips', 'Hips heavy, hands ready to post', 'Punch to make the elbows open, then attack the arms or neck'],
    bad: ['Sitting low on the hips, where one bridge moves you', 'Leaning on straight arms they can hug'],
    ctr: [['upa', 'A trapped arm and foot turn a bridge into a reversal.'], ['elbowescape', 'Low knees let them shrimp back to guard.']], next: ['gnp', 'armbar', 'armtriangle', 'rnc'] }, [
    k(0, 1300, MT, MB, 'Sit heavy', 'Squeeze the knees and let your hips sink. Do not rush: an unhurried mount is harder to shake.'),
    k(650, 1300, { ...MT, hip: [.24, .34, 0], neck: [.42, .8, 0], lf: [-.1, .07, -.27], rf: [-.1, .07, .27], lh: ['o.rw', 0, .05, 0], rh: ['o.lw', 0, .05, 0] }, { ...MB, lh: [.55, .3, .2], rh: [.55, .3, -.2] }, 'Climb high', 'Walk the knees up under their arms. With the elbows lifted, their bridge has nothing behind it.')]);

  T('back', { n: 'Back control', p: 'position', d: 'bjj', lv: 1, from: 'back', to: 'back', cam: [30, 12],
    sum: 'Chest on their back, both feet hooked inside the thighs. You can choke and strike; they cannot see you. Nothing else in MMA is this lopsided.',
    good: ['Seatbelt grip: one arm over the shoulder, one under the armpit', 'Chest glued to the upper back', 'Hooks inside the thighs, ankles never crossed low', 'Head beside theirs on the choking side'],
    bad: ['Crossing your feet, which invites a foot lock', 'Too high on the shoulders, so you slide off over the top', 'Hunting the choke before controlling a hand'],
    note: 'Strikes to the spine or the back of the head are fouls. Aim for the side of the head and the ear.',
    ctr: [['elbowescape', 'They drop to the choking-arm side and put their back on the mat.']], next: ['rnc', 'armbar', 'gnp'] }, [
    k(0, 1600, BKA, BKB, 'Seatbelt and hooks', 'Over-the-shoulder hand meets the armpit hand. The feet hook the inner thighs and steer the hips.'),
    k(650, 1300, { ...BKA, neck: [-.35, .57, 0], hip: [-.2, .14, 0], lf: [.46, .3, -.1], rf: [.46, .3, .1] }, { ...BKB, neck: [-.12, .57, 0], lf: [.76, .08, -.2], rf: [.76, .08, .2] }, 'Lean back and stretch', 'Push the hooks forward and pull the chest back. A stretched body cannot turn to face you.')]);

  T('turtle', { n: 'Turtle', p: 'position', d: 'wrestling', lv: 1, from: 'turtle', to: 'turtle', cam: [18, 16],
    sum: 'Hands and knees, elbows tight. For the bottom fighter it is a doorway to standing up; for the top fighter it is a doorway to the back. Neither should stay long.',
    good: ['Top: chest on the back, a hand at the waist, a hand on a wrist', 'Top: break them toward the wrist you control', 'Bottom: elbows to knees, protect the neck, get a foot down'],
    bad: ['Top: riding too far forward and falling over the head', 'Bottom: stalling there and eating punches'],
    ctr: [['standup', 'The bottom fighter plants a foot, clears the grip and turns.'], ['kimura', 'A deep waist arm can be trapped by the bottom fighter.']], next: ['rnc', 'back', 'gnp'] }, [
    k(0, 1500, TTT, TTB, 'Cover the back', 'Weight behind their hips and on their back. One hand has the waist, the other pins the near wrist.'),
    k(700, 1300, { ...TTT, hip: [-.24, .62, -.02], neck: [.14, .72, -.05], lf: [-.35, .3, -.3], rf: [-.35, .28, .3], lk: [.6, .1, -1], rk: [.6, .1, 1], rh: ['o.chest', .02, -.02, .02], lh: ['o.chest', .04, -.03, .0], look: [1, -.5, -.3] }, TTB, 'Insert the hooks', 'Heels slide inside the thighs one at a time as you lock the seatbelt. Now it is back control.')]);

  /* ==================== BOXING ==================== */
  const jabA = A(-.55, { hip: [.2, .85, 0], neck: [.27, 1.33, 0], cf: [.35, 0, .95], pf: [.65, 0, .75], lf: [.5, .08, -.1], rf: [-.1, .1, .17], lh: 'o.face', le: [0, -.8, -.6], rh: [.42, 1.4, .1] });
  const jabHit = B(.55, { neck: [-.04, 1.34, 0], look: [1, .4, 0] });
  const crossA = A(-.55, { hip: [.2, .84, .0], neck: [.3, 1.3, -.04], pf: [1, 0, -.15], cf: [.8, 0, -.6], lf: [.38, .08, -.12], rf: [-.16, .14, .17], rt: [1, -.35, 0], rk: [1, -.4, .1], rh: 'o.face', re: [0, -.7, .7], lh: [.46, 1.38, -.12] });
  const crossHit = B(.55, { neck: [-.1, 1.33, 0], look: [.9, .45, -.3], hip: [-.03, .87, 0] });
  T('jab', { n: 'Jab', num: 1, p: 'strike', d: 'boxing', lv: 1, from: 'stance', to: 'stance', cam: [16, 6],
    sum: 'The lead hand, straight out and straight back. It measures distance, hides everything else you throw and carries the least risk of any strike.',
    good: ['Turn the fist over at the end so the palm faces the floor', 'Lift the lead shoulder to cover your chin', 'Step in with the lead foot as the fist lands', 'Bring it back on the same line, faster than it left'],
    bad: ['Dropping the hand before or after', 'Lifting the elbow early, which announces the punch', 'Leaning in with the head and no step'],
    ctr: [['slip', 'Slip outside and the counter is already loaded.'], ['lowkick', 'A long step puts weight on the lead leg.'], ['double', 'A lazy jab lets them duck under to the hips.']], next: ['cross', 'hook', 'double', 'lowkick'] }, [
    k(0, 700, a0, b0, 'Stance', 'Nothing moves first. No dip, no wind-up, no lifted elbow.'),
    k(170, 650, jabA, jabHit, 'Step and extend', 'The fist leads and the foot lands with it. The other hand stays glued to your cheek.', { e: 'snap', hit: 'b.face' }),
    k(260, 700, a0, b0, 'Recoil', 'Snap it straight back to your face and be ready to go again.')]);
  T('cross', { n: 'Cross', aka: 'Straight right', num: 2, p: 'strike', d: 'boxing', lv: 1, from: 'stance', to: 'stance', cam: [16, 6],
    sum: 'The rear hand thrown straight down the middle. Power runs from the back foot through the hip and shoulder, so the arm is only the last link.',
    good: ['Pivot on the ball of the rear foot, heel out', 'Rear shoulder finishes in front of the lead shoulder', 'Head moves slightly off the centre line', 'Exhale sharply as it lands'],
    bad: ['Throwing with the arm and leaving the hip behind', 'Falling forward over the front knee', 'Dropping the lead hand as the rear one goes'],
    ctr: [['slip', 'They move outside it and answer while your arm is still out.'], ['hook', 'A lead hook arrives round the side as your guard is open.'], ['double', 'Overcommitted hips are easy to shoot under.']], next: ['hook', 'lowkick', 'bodyhook'] }, [
    k(0, 700, a0, b0, 'Stance', 'Usually hidden behind a jab. Thrown alone from here it has the furthest to travel.'),
    k(190, 700, crossA, crossHit, 'Drive and turn', 'Push the floor away, turn the hip, let the arm follow. Knuckles, elbow and shoulder make one line.', { e: 'snap', hit: 'b.face' }),
    k(300, 700, a0, b0, 'Reset the hips', 'The hip turning back loads the lead hook, which is why 1-2-3 feels natural.')]);
  T('hook', { n: 'Lead hook', num: 3, p: 'strike', d: 'boxing', lv: 2, from: 'stance', to: 'stance', cam: [-18, 14],
    sum: 'A short arc from the side that arrives outside their field of vision. It is a turn of the whole body with the elbow locked at a right angle.',
    good: ['Load by shifting weight onto the lead leg', 'Elbow level with the fist at contact', 'Pivot the lead foot; hip, shoulder and fist arrive together', 'Rear hand stays on the cheek'],
    bad: ['Swinging a long, looping arm', 'Dropping the hand to wind up', 'Throwing it from jab range'],
    ctr: [['double', 'They duck under the arc into your hips.'], ['cross', 'A straight punch beats a round one if both start together.']], next: ['cross', 'lowkick', 'bodyhook'] }, [
    k(0, 500, A(-.5), B(.42), 'Stance', 'You need to be a half-step closer than for the jab.'),
    k(260, 260, A(-.42, { hip: [.04, .82, -.03], neck: [.14, 1.28, -.08], pf: [1, 0, .0], cf: [.95, -.05, -.3], lh: [.34, 1.34, -.16] }), B(.42), 'Load', 'Shoulders turn a little to the lead side and the lead knee takes your weight.'),
    k(170, 650, A(-.42, { hip: [.08, .86, .02], neck: [.12, 1.35, .02], pf: [.3, 0, .95], cf: [.1, 0, 1], lt: [.4, 0, .9], lh: ['o.head', -.02, -.03, -.16], le: [-.2, .35, -1], rh: [.26, 1.4, .16], look: [1, -.1, .1] }), B(.42, { neck: [0, 1.33, -.06], look: [.6, .1, -.9], hu: [0, 1, -.35] }), 'Turn as one piece', 'The door slams: foot, hip, shoulder, fist. Your chest finishes facing sideways.', { e: 'snap', hit: 'b.earr' }),
    k(320, 600, A(-.5), B(.42), 'Return', 'Bring the hand back to the cheek, not down to the hip.')]);
  T('uppercut', { n: 'Rear uppercut', num: 6, p: 'strike', d: 'boxing', lv: 2, from: 'stance', to: 'stance', cam: [22, 6],
    sum: 'A rising punch through the gap between the elbows. It punishes anyone who ducks, shells up or leads with the head on a level change.',
    good: ['Bend the knees and let the legs do the lifting', 'Palm faces you, elbow stays bent near 90 degrees', 'Stop at head height; the power ends at the chin'],
    bad: ['Dropping the hand to the waist to wind up', 'Throwing it from long range', 'Leaning back as it lifts'],
    ctr: [['hook', 'The rear side of your head is open as the hand drops.'], ['clinch', 'They step in and smother it.']], next: ['hook', 'clinch', 'knee'] }, [
    k(0, 500, A(-.42), B(.38, { neck: [.16, 1.27, 0], look: [1, -.4, 0] }), 'Read the lean', 'It works when their head comes forward of their hips.'),
    k(260, 220, A(-.38, { hip: [.02, .75, .03], neck: [.12, 1.2, .08], pf: [.8, 0, .6], cf: [.75, -.1, .65], rh: [.22, 1.08, .2], re: [-.4, -1, .2] }), B(.38, { neck: [.16, 1.27, 0], look: [1, -.4, 0] }), 'Sit into the rear leg', 'A short dip. The hand drops only a few inches.'),
    k(170, 650, A(-.38, { hip: [.12, .9, 0], neck: [.14, 1.38, -.04], pf: [1, 0, -.1], cf: [.9, .1, -.5], rh: ['o.chin', -.04, -.06, 0], re: [-.2, -1, .15], lh: [.3, 1.44, -.14], rt: [1, -.35, 0] }), B(.38, { neck: [.0, 1.36, 0], look: [.5, 1, 0] }), 'Stand up through it', 'Legs, hip and fist rise together through the centre line.', { e: 'snap', hit: 'b.chin' }),
    k(320, 600, A(-.42), B(.42), 'Cover', 'Hand straight back to the jaw.')]);
  T('overhand', { n: 'Overhand', p: 'strike', d: 'boxing', lv: 2, from: 'stance', to: 'stance', cam: [18, 8],
    sum: 'A looping rear hand over the top of the guard or over a jab. Small gloves and the takedown threat make it more common in MMA than in boxing.',
    good: ['Step the lead foot outside theirs', 'Drop your head off the line as the fist comes over', 'Sell the level change first so they look down'],
    bad: ['Winding up behind the ear', 'Keeping the head upright on the centre line', 'Spinning past the target when it misses'],
    ctr: [['jab', 'A stiff jab lands long before the loop finishes.'], ['bodylock', 'A miss leaves you square and close.']], next: ['double', 'hook', 'overunder'] }, [
    k(0, 450, a0, b0, 'Stance', 'Set it up by shooting for real earlier in the round.'),
    k(260, 260, A(-.5, { hip: [.08, .74, -.03], neck: [.24, 1.17, -.05], lh: [.5, 1.1, -.05], rh: [.24, 1.2, .2], lf: [.4, .08, -.2] }), B(.52, { lh: [.36, 1.2, -.05], rh: [.3, 1.2, .1], look: [1, -.4, 0] }), 'Show the shot', 'Dip as if you are going for the legs. Their hands drop with your eyes.'),
    k(120, 0, A(-.45, { hip: [.18, .78, -.06], neck: [.3, 1.22, -.14], pf: [1, 0, 0], cf: [.95, 0, -.1], rh: [.34, 1.68, .34], re: [-.2, .8, 1], lf: [.46, .08, -.22] }), B(.52, { lh: [.36, 1.2, -.05], rh: [.3, 1.2, .1], look: [1, -.4, 0] })),
    k(110, 650, A(-.45, { hip: [.24, .78, -.08], neck: [.36, 1.2, -.2], pf: [1, 0, -.4], cf: [.7, -.2, -.7], rh: ['o.head', -.05, .05, .13], re: [-.1, .7, 1], lf: [.46, .08, -.22], lh: [.5, 1.24, -.24], hu: [.1, 1, -.4], rt: [1, -.35, 0] }), B(.52, { neck: [-.02, 1.31, .05], look: [.6, -.2, .8], hu: [0, 1, .35] }), 'Bring it over the top', 'The arm travels over the guard and down. Your head is already gone from where it was.', { e: 'snap', hit: 'b.earl' }),
    k(400, 600, a0, b0, 'Recover', 'If it misses, stay low and take the clinch or the legs.')]);
  T('bodyhook', { n: 'Liver shot', aka: 'Lead hook to the body', p: 'strike', d: 'boxing', lv: 2, from: 'stance', to: 'stance', cam: [-30, 8],
    sum: 'A lead hook dug under the right ribs. The liver sits there with little to protect it, and a clean hit drops people a second later with no say in the matter.',
    good: ['Bend the knees to punch level, never reach down', 'Aim just under the last ribs on their right side', 'Dig slightly upward, palm facing you', 'Set it up by making the elbow lift with head punches'],
    bad: ['Bending at the waist with your face exposed', 'Hitting the elbow, which breaks hands'],
    ctr: [['uppercut', 'A dipping head meets the rear uppercut.'], ['knee', 'So does a knee.']], next: ['hook', 'cross', 'double'] }, [
    k(0, 450, A(-.48), B(.42), 'Lift the elbow', 'A cross or a high hook makes them cover up top.'),
    k(280, 220, A(-.42, { hip: [.1, .7, -.06], neck: [.2, 1.12, -.14], pf: [1, 0, 0], cf: [.95, -.05, -.3], lh: [.32, 1.02, -.28], rh: [.36, 1.3, .1], lf: [.36, .08, -.18] }), B(.42, { lh: [.28, 1.5, -.08], rh: [.22, 1.52, .1] }), 'Drop beside them', 'Knees bend, weight on the lead leg, head outside their rear hand.'),
    k(170, 700, A(-.42, { hip: [.14, .74, -.02], neck: [.22, 1.18, -.05], pf: [.4, 0, .9], cf: [.25, 0, 1], lh: ['o.liver', -.05, -.02, -.1], le: [-.4, -.4, -1], rh: [.38, 1.36, .14], lf: [.36, .08, -.18], lt: [.5, 0, .85] }), B(.42, { hip: [-.05, .82, 0], neck: [.14, 1.24, .12], look: [1, -.6, 0], rh: [.18, 1.0, .1] }), 'Dig up and in', 'Turn the hip through and stop the fist inside the target.', { e: 'snap', hit: 'b.liver' }),
    k(420, 700, A(-.5), B(.5, { hip: [-.05, .74, .05], neck: [.2, 1.13, .12], look: [1, -.9, 0], rh: [.2, .98, .12], lh: [.36, 1.2, 0] }), 'Watch the delay', 'The reaction can take a moment. Stay ready to follow as they fold.')]);
  T('slip', { n: 'Slip and counter', p: 'defence', d: 'boxing', lv: 2, from: 'stance', to: 'stance', cam: [-20, 18],
    sum: 'Move the head a few inches so the punch passes your ear, and answer while their arm is still out. Your slip loads your counter.',
    good: ['Rotate the shoulders; the head follows', 'Slip outside a jab, toward your rear side', 'Knees bend, eyes stay on their chest', 'Counter before their hand is home'],
    bad: ['Leaning from the waist', 'Moving too far to hit back', 'Slipping low into range of a knee or kick'],
    ctr: [['highkick', 'A head that always dips the same way gets kicked.'], ['knee', 'Slipping too low invites a knee.']], next: ['bodyhook', 'hook', 'double'] }, [
    k(0, 550, a0, b0, 'Wait for the jab', 'Watch the shoulder, not the glove.'),
    k(200, 500, A(-.5, { hip: [.04, .8, .06], neck: [.14, 1.22, .22], hu: [0, 1, .3], cf: [.6, -.05, .8], pf: [.7, 0, .7], lh: [.4, 1.3, .06], rh: [.22, 1.24, .32] }), B(.55, { hip: [.2, .85, 0], neck: [.27, 1.33, 0], cf: [.35, 0, .95], pf: [.65, 0, .75], lf: [.5, .08, -.1], rf: [-.1, .1, .17], lh: [.86, 1.47, .02], le: [0, -.8, -.6], rh: [.42, 1.4, .1] }), 'Slip outside', 'Your lead shoulder turns in and the punch goes over it. Weight settles on the rear leg.', { e: 'out' }),
    k(190, 700, A(-.5, { hip: [.14, .82, .06], neck: [.24, 1.26, .12], pf: [1, 0, -.1], cf: [.85, 0, -.5], rh: ['o.face', 0, 0, .02], re: [0, -.6, .8], lh: [.4, 1.36, -.08], rt: [1, -.35, 0] }), B(.55, { hip: [.12, .86, 0], neck: [.1, 1.33, 0], look: [.9, .4, .3], lh: [.5, 1.3, -.05], lf: [.42, .08, -.1], rf: [-.16, .1, .17] }), 'Cross over the arm', 'Uncoil from the rear leg. Their hand is still travelling back.', { e: 'snap', hit: 'b.face' }),
    k(350, 600, a0, b0, 'Leave on an angle', 'Do not stand and admire it.')]);

  /* ==================== MUAY THAI ==================== */
  const kickArms = { rh: [-.05, 1.0, .42], re: [-.6, .2, 1], lh: [.3, 1.44, -.1] };
  T('lowkick', { n: 'Low kick', aka: 'Leg kick', p: 'strike', d: 'muaythai', lv: 1, from: 'stance', to: 'stance', cam: [26, 8],
    sum: 'The shin chopped into the outside of the thigh. Each one is a down payment: by the third round a kicked leg stops stepping, and without a step there is no jab and no shot.',
    good: ['Step out at 45 degrees and turn the lead foot open', 'Hit with the lower shin, never the foot', 'Swing slightly downward, through the leg', 'Hide it at the end of a punch combination'],
    bad: ['Kicking naked from outside, which gets countered', 'Leaving the lead foot pointing forward, which strains the knee', 'Dropping both hands'],
    note: 'The calf kick is the same motion aimed below the knee. It needs less range and is harder to check.',
    ctr: [['check', 'A lifted shin turns your power back on you.'], ['cross', 'A straight right down the middle as the hip opens.'], ['single', 'A slow kick gets caught.']], next: ['cross', 'highkick', 'jab'] }, [
    k(0, 550, a0, b0, 'Stance', 'Punch first so their weight settles on the lead leg.'),
    k(240, 80, A(-.5, { hip: [.12, .86, -.08], neck: [.14, 1.33, -.08], pf: [1, 0, .2], cf: [.95, 0, .1], lf: [.36, .08, -.24], lt: [.6, 0, -.8], rf: [-.25, .16, .25] }), b0, 'Step out and open', 'The lead foot lands wide with the toes turned out. That frees the hip.'),
    k(190, 600, A(-.5, { hip: [.2, .86, -.1], neck: [.06, 1.33, -.14], pf: [.35, -.1, -.95], cf: [.8, 0, -.6], lf: [.36, .1, -.24], lt: [.1, 0, -1], rf: ['o.lthigh', .1, -.04, -.1], rk: [.5, .3, .6], ...kickArms }), B(.55, { hip: [-.02, .83, .05], neck: [.1, 1.28, .05], lk: [.6, 0, .9] }), 'Chop through', 'The hip turns over and the shin lands across the thigh, just above the knee.', { e: 'snap', hit: 'b.lthigh' }),
    k(380, 650, a0, B(.55, { hip: [-.06, .85, .04] }), 'Pull it back', 'Return to stance on the same path, hands high.')]);
  T('highkick', { n: 'Head kick', aka: 'Roundhouse', p: 'strike', d: 'muaythai', lv: 3, from: 'stance', to: 'stance', cam: [24, 6],
    sum: 'The same roundhouse as the low kick, delivered over the shoulder. It works because it looks identical to the body kick until the last instant.',
    good: ['Rise on the ball of the standing foot and turn the heel to them', 'Swing the same-side arm down for balance', 'Lift the knee toward the target, then let the leg whip', 'Make them block low first'],
    bad: ['Kicking off a flat, planted foot', 'Leaning so far back there is no weight in it', 'Throwing it cold in the first minute'],
    ctr: [['single', 'A caught or dodged kick leaves one leg to attack.'], ['cross', 'Step inside the arc and punch straight.']], next: ['cross', 'clinch', 'lowkick'] }, [
    k(0, 550, a0, b0, 'Set the level', 'Two or three low and body kicks teach them to drop the hand.'),
    k(240, 40, A(-.5, { hip: [.12, .9, -.08], neck: [.08, 1.37, -.08], pf: [1, 0, .1], cf: [.95, 0, .1], lf: [.32, .08, -.22], lt: [.5, 0, -.85], rf: [-.1, .4, .26], rk: [1, .1, .4], lh: [.32, 1.44, -.08] }), B(.5, { lh: [.36, 1.2, -.05], look: [1, -.35, 0] }), 'Step and lift the knee', 'Up on the ball of the foot. The knee travels up and across.'),
    k(200, 650, A(-.5, { hip: [.24, .96, -.1], neck: [-.08, 1.32, -.2], pf: [.3, .25, -1], cf: [.65, .2, -.75], lf: [.32, .12, -.22], lt: [-.4, -.1, -1], rf: ['o.head', -.02, 0, .1], rk: [.2, .5, .8], look: [1, .1, .1], ...kickArms, rh: [-.2, 1.02, .36] }), B(.5, { neck: [0, 1.32, .08], look: [.5, -.1, .8], hu: [0, 1, .6], lh: [.34, 1.24, -.1] }), 'Turn the hip over', 'The shin comes round over the shoulder and lands across the neck and jaw.', { e: 'snap', hit: 'b.earl' }),
    k(480, 700, a0, b0, 'Land in stance', 'Bring the leg back under you. If it misses, spin through and face them.')]);
  T('teep', { n: 'Teep', aka: 'Push kick', p: 'strike', d: 'muaythai', lv: 1, from: 'stance', to: 'stance', cam: [14, 6],
    sum: 'A front kick that pushes. It is the jab of the legs: it stops forward pressure, spoils rhythm and buys back your distance.',
    good: ['Lift the knee straight up first', 'Hit with the ball of the foot, hips pushing through', 'Lean back just enough to balance', 'Snap the foot down in front, not behind you'],
    bad: ['Swinging a straight leg up from the floor', 'Falling in after it', 'Leaving the leg out to be caught'],
    ctr: [['single', 'Scoop the leg and run forward.'], ['lowkick', 'Parry it aside and kick the standing leg.']], next: ['jab', 'highkick', 'cross'] }, [
    k(0, 550, a0, b0, 'Stance', 'Wait for them to step toward you.'),
    k(260, 80, A(-.55, { hip: [.08, .92, 0], neck: [-.02, 1.38, 0], pf: [1, .1, .1], cf: [1, 0, .2], rf: [.26, .72, .08], rk: [1, 1, .1], lh: [.34, 1.4, -.08] }), B(.45), 'Chamber', 'Knee to your chest, toes pulled back.'),
    k(170, 550, A(-.55, { hip: [.2, .94, 0], neck: [-.1, 1.32, -.02], pf: [1, .25, -.2], cf: [1, .15, 0], rf: ['o.belly', -.04, 0, 0], rk: [.2, 1, 0], rt: [-.1, 1, 0], lh: [.24, 1.4, -.1], rh: [0, 1.12, .32] }), B(.5, { hip: [-.1, .84, 0], neck: [.12, 1.25, 0], look: [1, -.4, 0], lh: [.44, 1.12, -.05], rh: [.38, 1.1, .1] }), 'Push the hips through', 'Think of shoving a door. The hip supplies the push and the leg simply straightens.', { e: 'snap', hit: 'b.belly' }),
    k(420, 700, a0, B(.86, { neck: [.12, 1.3, 0] }), 'Own the distance', 'They are back outside. You choose what happens next.')]);
  T('knee', { n: 'Clinch knee', p: 'strike', d: 'muaythai', lv: 2, from: 'clinch', to: 'clinch', cam: [18, 6],
    sum: 'Pull the body onto the knee as the hip drives up. From a locked clinch it is one of the hardest strikes in the sport.',
    good: ['Pull down and drive up at the same moment', 'Rise on the standing toes, hips forward, shoulders back', 'Point the toes down so the kneecap leads', 'Step back with the kicking leg to reload'],
    bad: ['Lifting the knee without pulling the head', 'Standing flat with hips back', 'Knee after knee with no off-balance between'],
    note: 'Legal to the head only while the opponent is standing.',
    ctr: [['ouchi', 'You are on one leg: they trip the other.'], ['bodylock', 'They hug the waist and drive through.']], next: ['elbow', 'snapdown', 'clinch'] }, [
    k(0, 700, thaiA, thaiB, 'Own the head', 'Elbows tight, forehead down to your chest.'),
    k(300, 160, A(-.33, { ...CL, hip: [-.08, .86, 0], neck: [.06, 1.34, 0], rf: [-.46, .1, .16], lf: [.04, .08, -.12], lh: ['o.nape', .02, .03, -.03], rh: ['o.nape', .02, 0, .03], le: [.3, -1, -.1], re: [.3, -1, .1] }), B(.29, { ...CL, neck: [.2, 1.25, 0], look: [1, -.8, 0], lh: ['o.re', -.02, .06, 0], rh: ['o.le', -.02, .06, 0] }), 'Reload the leg', 'Slide the kicking leg back so there is room to drive.'),
    k(180, 650, A(-.33, { ...CL, hip: [.08, .95, 0], neck: [-.08, 1.39, 0], pf: [1, .2, -.4], cf: [1, .1, 0], rf: [.02, .62, .08], rk: [1, .75, 0], rt: [-.2, -1, 0], lf: [.02, .11, -.1], lh: ['o.nape', .02, .03, -.03], rh: ['o.nape', .02, 0, .03], le: [.3, -1, -.1], re: [.3, -1, .1] }), B(.33, { ...CL, hip: [-.06, .87, 0], neck: [.24, 1.2, 0], look: [1, -1, 0], lh: ['o.re', -.02, .06, 0], rh: ['o.le', -.02, .06, 0] }), 'Spear it in', 'Hips thrust, shoulders lean back, hands pull down. Body and knee meet in the middle.', { e: 'snap', hit: 'b.belly' }),
    k(380, 600, thaiA, thaiB, 'Step down and turn', 'Land, swing them a quarter turn, go again.')]);
  T('elbow', { n: 'Horizontal elbow', p: 'strike', d: 'muaythai', lv: 2, from: 'clinch', to: 'stance', cam: [22, 8],
    sum: 'A short slash with the point of the forearm, thrown where punches are too long. Elbows cut, and cuts stop fights.',
    good: ['Hand relaxed near your own chest, so the elbow leads', 'Turn hip and shoulder exactly as for a cross', 'Slice across the brow, do not push', 'Use the other hand to pin their guard down'],
    bad: ['Reaching from punching range', 'Clenching the fist, which stiffens the arm', 'Lifting the chin as you swing'],
    ctr: [['clinch', 'Step in chest to chest and there is no room to swing.'], ['bodylock', 'A raised elbow opens the waist.']], next: ['clinch', 'knee', 'hook'] }, [
    k(0, 550, A(-.33), B(.31), 'Close the distance', 'You should be able to touch their shoulder with a bent arm.'),
    k(250, 160, A(-.3, { hip: [.02, .86, .02], neck: [.08, 1.34, .04], cf: [.7, 0, .75], lh: ['o.rw', 0, .04, 0], rh: [.16, 1.42, .24], re: [-.3, .2, 1] }), B(.31), 'Pin the guard', 'The lead hand pulls their glove down for half a second.'),
    k(160, 650, A(-.3, { hip: [.1, .88, 0], neck: [.14, 1.37, -.03], pf: [1, 0, -.2], cf: [.75, 0, -.75], rh: [.3, 1.42, -.16], re: [1, .15, .15], lh: ['o.rw', 0, .04, 0], rt: [1, -.35, 0] }), B(.31, { neck: [-.05, 1.34, 0], look: [.8, .2, -.5] }), 'Slice across', 'The elbow travels level with their brow. The hand stays loose against your chest.', { e: 'snap', hit: 'a.re' }),
    k(350, 600, A(-.4), B(.4), 'Exit or lock up', 'Either fall into the clinch or leave. Do not linger in between.')]);
  T('check', { n: 'Leg kick check', p: 'defence', d: 'muaythai', lv: 1, from: 'stance', to: 'stance', cam: [22, 8],
    sum: 'Lift the lead shin so their shin hits bone, not muscle. Two good checks usually end the leg-kick plan.',
    good: ['Turn the knee out to about 45 degrees', 'Pull the toes up to harden the shin', 'Lift the leg; the body stays upright', 'Put the foot down and fire straight back'],
    bad: ['Hopping with the hands low', 'Checking with the soft inside of the calf', 'Watching the leg and missing the punch'],
    ctr: [['cross', 'A feinted kick lifts your leg and lets a punch land on one foot.'], ['single', 'So does a feinted kick into a shot.']], next: ['cross', 'lowkick'] }, [
    k(0, 550, a0, b0, 'Read the hip', 'The rear hip opens before the leg moves.'),
    k(280, 650, A(-.55, { hip: [-.08, .9, .06], neck: [-.04, 1.38, .06], lf: [.3, .4, -.2], lk: [.7, .7, -.7], lt: [.7, .6, -.2], pf: [.85, 0, .4] }), B(.5, { hip: [.2, .86, -.1], neck: [.06, 1.33, -.14], pf: [.35, -.1, -.95], cf: [.8, 0, -.6], lf: [.36, .1, -.24], lt: [.1, 0, -1], rf: ['o.lcalf', .06, -.05, -.06], rk: [.5, .3, .6], ...kickArms }), 'Lift and turn out', 'Shin meets shin high up, near your knee, where it is thickest.', { e: 'out', hit: 'a.lcalf' }),
    k(220, 60, A(-.5), B(.55, { hip: [-.02, .86, 0], rf: [-.2, .2, .2] }), 'Set it down', 'Land in stance before they do.'),
    k(180, 650, at(-.5, 0, 0, { ...ST, hip: [.2, .84, 0], neck: [.3, 1.3, -.04], pf: [1, 0, -.15], cf: [.8, 0, -.6], lf: [.38, .08, -.12], rf: [-.16, .14, .17], rt: [1, -.35, 0], rh: 'o.face', re: [0, -.7, .7], lh: [.46, 1.38, -.12] }), crossHit, 'Answer at once', 'They are still recovering the leg. The cross is free.', { e: 'snap', hit: 'b.face' }),
    k(350, 500, a0, b0, 'Reset', 'Hands home, weight even.')]);

  /* ==================== KARATE & TAEKWONDO ==================== */
  T('sidekick', { n: 'Side kick', p: 'strike', d: 'karate', lv: 2, from: 'stance', to: 'stance', cam: [16, 6],
    sum: 'The heel driven straight out from a sideways body. A long-range fighter uses it to score and keep heavier hitters from ever setting their feet.',
    good: ['Turn side-on so the hip points at the target', 'Chamber the knee across the body', 'Strike with the heel, toes level or slightly down', 'Look over the lead shoulder'],
    bad: ['Flicking with the foot and no hip', 'Bending far over, which leaves you slow to return', 'Repeating it from the same range until it is timed'],
    note: 'Aimed at the thigh just above the knee it becomes the oblique kick: legal, but too dangerous for training partners.',
    ctr: [['lowkick', 'A side-on stance leaves the back of the leg open.'], ['single', 'Parry across and take the back or the leg.']], next: ['backfist', 'backkick', 'jab'] }, [
    k(0, 550, a0, b0, 'Stance', 'A bladed stance hides how little the leg has to do.'),
    k(260, 90, A(-.5, { hip: [.08, .92, 0], neck: [-.05, 1.38, 0], pf: [.15, 0, 1], cf: [.4, 0, 1], lf: [.18, .66, .06], lk: [.7, .9, .3], lt: [0, .2, 1], rt: [-.3, 0, 1], lh: [.26, 1.3, .12], rh: [.02, 1.4, .24] }), b0, 'Chamber', 'Knee up and across, heel aimed at their belt.'),
    k(170, 600, A(-.5, { hip: [.16, .95, 0], neck: [-.2, 1.25, 0], pf: [-.2, 0, 1], cf: [.2, .15, 1], lf: ['o.belly', -.04, 0, 0], lk: [0, .9, .5], lt: [0, .15, 1], rt: [-.6, 0, .8], lh: [.16, 1.2, .16], rh: [-.16, 1.36, .24], look: [1, 0, 0] }), B(.5, { hip: [-.1, .85, 0], neck: [.1, 1.25, 0], look: [1, -.4, 0], lh: [.42, 1.12, -.05], rh: [.38, 1.1, .1] }), 'Thrust the heel', 'Hip rolls over, leg straightens, heel leads. Everything lies on one line.', { e: 'snap', hit: 'b.belly' }),
    k(420, 650, a0, B(.8), 'Rechamber', 'Pull the knee back first, then put the foot down.')]);
  T('backkick', { n: 'Spinning back kick', p: 'strike', d: 'karate', lv: 3, from: 'stance', to: 'stance', cam: [18, 8],
    sum: 'Turn your back and mule-kick through the ribs. It travels in a straight line, so it is safer than it looks and hits harder than almost any other kick.',
    good: ['Step the lead foot slightly across first', 'Look over your shoulder before the leg goes', 'Knees brush past each other, so the kick stays straight', 'Heel lands with the toes pointing down'],
    bad: ['Letting the leg swing round like a hook', 'Spinning without looking', 'Throwing it at someone who is not stepping in'],
    ctr: [['bodylock', 'Jam it early and you own the back.'], ['cross', 'A half-step back makes it miss and leaves you turned.']], next: ['backfist', 'hook'] }, [
    k(0, 500, a0, b0, 'Stance', 'Best when they circle toward your power side or march forward.'),
    k(230, 0, A(-.5, { hip: [.04, .86, 0], neck: [.02, 1.33, 0], pf: [0, 0, 1], cf: [-.1, 0, 1], look: [.7, 0, .7], lf: [.24, .08, .04], lt: [-.3, 0, 1], rf: [-.26, .12, .02], rt: [-.3, 0, 1] }), b0),
    k(200, 90, A(-.5, { hip: [.08, .9, 0], neck: [.02, 1.33, 0], pf: [-1, 0, .1], cf: [-1, -.1, -.1], look: [.5, 0, -1], lf: [.22, .08, .02], lt: [-1, 0, .1], rf: [.1, .56, 0], rk: [-.9, .1, 0], lh: [-.3, 1.3, .1], rh: [-.16, 1.3, -.14] }), b0, 'Turn and spot', 'Heel, hip, head: your back is to them and your eyes come round first.'),
    k(170, 600, A(-.5, { hip: [.14, .94, 0], neck: [-.26, 1.2, 0], pf: [-.8, -.6, -.15], cf: [-.6, -.7, -.5], look: [.5, 0, -1], hu: [-.7, .8, -.1], lf: [.18, .1, .02], lt: [-1, 0, .1], rf: ['o.belly', -.03, 0, 0], rk: [-.2, -1, 0], rt: [0, -1, 0], lh: [-.5, 1.05, .1], rh: [-.2, 1.05, -.16] }), B(.5, { hip: [-.14, .84, 0], neck: [.12, 1.2, 0], look: [1, -.7, 0], lh: [.4, 1.05, -.05], rh: [.36, 1.02, .1] }), 'Drive the heel back', 'The leg goes straight behind you into the body. Your hips and heel make one line.', { e: 'snap', hit: 'b.belly' }),
    k(330, 60, A(-.4, { hip: [.05, .87, 0], neck: [.05, 1.34, 0], pf: [-.1, 0, -1], cf: [.2, 0, -1], look: [1, 0, -.2], lf: [-.05, .08, .05], lt: [.3, 0, -1], rf: [.24, .1, .05], rt: [.3, 0, -1], lh: [.2, 1.38, -.18], rh: [.36, 1.38, .02] }), B(.75)),
    k(260, 700, at(-.42, 0, 0, { ...ST, pf: [.8, 0, -.6], cf: [.8, -.08, -.6], lf: [-.3, .1, -.17], rf: [.27, .08, .1], lt: [.85, 0, -.5], rt: [1, 0, -.15], lh: [.24, 1.37, -.13], rh: [.38, 1.38, .05] }), B(.8, { neck: [.14, 1.26, 0] }), 'Land in the other stance', 'Continue the turn and finish southpaw, facing them again.')]);
  T('backfist', { n: 'Spinning back fist', p: 'strike', d: 'karate', lv: 2, from: 'stance', to: 'stance', cam: [20, 14],
    sum: 'A full turn that whips the back of the fist into the side of the head. Its best use is as the second half of something they have already blocked.',
    good: ['Step across their centre line to start the turn', 'Head comes round before the arm', 'Contact with the back of the fist, arm slightly bent', 'Attach it to a missed cross or kick'],
    bad: ['Spinning in place from too far away', 'Throwing the forearm blind', 'Stopping halfway with your back turned'],
    ctr: [['bodylock', 'Step in during the turn and lock the waist.'], ['jab', 'A straight punch meets you mid-spin.']], next: ['hook', 'overunder'] }, [
    k(0, 500, a0, b0, 'Stance', 'Usually comes off a cross that fell short.'),
    k(230, 0, A(-.42, { hip: [.05, .85, 0], neck: [.05, 1.32, 0], pf: [0, 0, 1], cf: [-.2, 0, 1], look: [.6, 0, .7], lf: [.3, .08, .06], lt: [0, 0, 1], rf: [-.2, .12, .02], rt: [-.3, 0, 1] }), b0, 'Step across', 'The lead foot lands across their line and your hips are already turning.'),
    k(180, 0, A(-.38, { hip: [.08, .86, 0], neck: [.06, 1.34, 0], pf: [-1, 0, -.1], cf: [-1, 0, -.3], look: [.4, 0, -1], lf: [.24, .1, .06], lt: [-1, 0, 0], rf: [-.16, .12, -.16], rt: [-1, 0, 0], rh: [-.16, 1.38, -.4], re: [0, -.2, -1], lh: [-.26, 1.36, .1] }), b0),
    k(150, 650, A(-.38, { hip: [.1, .87, 0], neck: [.08, 1.35, 0], pf: [-.4, 0, -1], cf: [-.1, 0, -1], look: [1, 0, -.4], lf: [.12, .1, .12], lt: [-.4, 0, -1], rf: [.22, .1, -.2], rt: [0, 0, -1], rh: ['o.head', -.03, -.03, -.15], re: [.1, -.6, -.9], lh: [-.02, 1.42, -.24] }), B(.55, { neck: [-.01, 1.33, -.07], look: [.5, .1, -.9], hu: [0, 1, -.35] }), 'Whip the arm out', 'The turn slings the arm. Open it late so it is fast at the end.', { e: 'snap', hit: 'b.earr' }),
    k(350, 700, at(-.42, 0, 0, { ...ST, pf: [.8, 0, -.6], cf: [.8, -.08, -.6], lf: [-.3, .1, -.17], rf: [.27, .08, .1], lt: [.85, 0, -.5], rt: [1, 0, -.15], lh: [.24, 1.37, -.13], rh: [.38, 1.38, .05] }), B(.62), 'Finish facing them', 'Square up at once. The turn ends with your guard up.')]);

  /* ==================== WRESTLING ==================== */
  const shotA = { hip: [-.28, .5, 0], neck: [.12, .84, -.1], pf: [1, -.1, 0], cf: [.9, -.4, 0], look: [1, .1, .1], lf: [.0, .08, -.24], rf: [-.68, .1, .14], lt: [1, 0, 0], rk: [1, -1, .2], lh: ['o.rk', .06, .1, -.02], rh: ['o.lk', .06, .1, .02], le: [0, -.3, -1], re: [0, -.3, 1] };
  const fallB = { ...LIE, hip: [.55, .14, 0], neck: [1.02, .17, 0], lf: [.02, .1, .4], rf: [.02, .1, -.4], lk: [0, 1, .6], rk: [0, 1, -.6], lh: ['o.rs', .02, .05, .1], rh: ['o.ls', .02, .05, -.1] };
  T('double', { n: 'Double leg', p: 'takedown', d: 'wrestling', lv: 1, from: 'stance', to: 'guard', cam: [20, 10],
    sum: 'Drop under the hands, hit the hips with your shoulder and take both legs. The most common takedown in the sport because it starts from the same dip as a body punch.',
    good: ['Change level before you step', 'Head up against the ribs, never down', 'Penetration step lands deep between or beside their feet', 'Turn the corner; do not push straight back'],
    bad: ['Shooting from too far out', 'Head down, which gives up the guillotine', 'Stopping on your knees'],
    ctr: [['sprawl', 'Hips back and down before you reach the legs.'], ['guillotine', 'A low head on the outside is a neck to squeeze.'], ['knee', 'A telegraphed shot runs into a knee.']], next: ['kneeslice', 'gnp', 'side'] }, [
    k(0, 550, a0, b0, 'Hide it', 'Throw the jab or feint high. Their hands come up and their hips stay put.'),
    k(260, 160, A(-.5, { hip: [.04, .62, 0], neck: [.26, 1.02, -.04], lh: [.46, .92, -.1], rh: [.4, .9, .12], look: [1, 0, 0] }), B(.52, { lh: [.36, 1.5, -.08], rh: [.26, 1.5, .1] }), 'Change level', 'Bend the knees, back straight, eyes up.'),
    k(260, 350, shotA, B(.45, { hip: [-.04, .82, 0], neck: [.1, 1.27, 0], look: [1, -.6, 0], lh: ['o.back', 0, .06, .05], rh: ['o.back', 0, .06, -.05] }), 'Penetrate', 'Step deep. Shoulder to the hip, ear on the ribs, hands behind both knees.', { e: 'snap' }),
    k(330, 60, { ...shotA, hip: [.05, .66, -.04], neck: [.4, 1.0, -.08], lf: [.3, .08, -.24], rf: [-.3, .1, .2] }, { ...at(.62, 0, 180, { ...ST, hip: [-.08, .86, 0], neck: [-.32, 1.2, 0], pf: [.7, .5, 0], cf: [.7, .5, 0], lf: [.42, .52, -.12], rf: [.4, .5, .2], lk: [1, .6, -.3], rk: [1, .6, .3], lh: ['o.back', 0, .06, .05], rh: ['o.back', 0, .06, -.05] }) }, 'Drive and cut the corner', 'Pull the knees in as you run through. Their feet leave the floor.'),
    k(330, 900, move({ ...GT, hip: [-.24, .36, 0], neck: [.16, .6, 0], cf: [.5, -.9, 0], look: [1, -.3, .1], lh: [.16, .06, -.34], rh: [.16, .06, .34] }, .36), fallB, 'Land on top', 'Follow them down with your chest. Settle the hips before you strike.', { e: 'fall' })]);
  T('single', { n: 'Single leg', p: 'takedown', d: 'wrestling', lv: 1, from: 'stance', to: 'side', cam: [24, 10],
    sum: 'Take one leg and make them hop. Safer to miss than a double and easy to chain: if the first finish fails, there are three more from the same grip.',
    good: ['Head inside, pressed into the ribs', 'Hands locked behind the knee, their leg pinned between yours', 'Circle back and down to finish', 'Along the fence, lift the leg and sweep the other'],
    bad: ['Head outside and low', 'Holding the ankle with straight arms', 'Standing still while they hop and hit you'],
    ctr: [['sprawl', 'Heavy hip on your head peels the grip.'], ['guillotine', 'An outside head gives up the neck.'], ['kimura', 'They lock the wrist and roll.']], next: ['side', 'back', 'kneeslice'] }, [
    k(0, 500, a0, b0, 'Pick the lead leg', 'It is closest and carries most of their weight.'),
    k(280, 350, { ...shotA, hip: [-.3, .56, .1], neck: [.1, .9, .02], cf: [.9, -.4, .1], lh: ['o.lk', .08, .02, -.05], rh: ['o.lk', .06, -.06, .04], lf: [.02, .08, -.1], rf: [-.55, .1, .4], look: [1, .1, -.3] }, B(.45, { hip: [-.04, .84, 0], neck: [.1, 1.28, 0], look: [1, -.6, 0], lh: ['o.back', .05, .06, .02], rh: ['o.rs', 0, .06, 0] }), 'Shoot to the leg', 'Ear to the ribs on the inside, both arms round the knee.', { e: 'snap' }),
    k(450, 500, A(-.22, { hip: [0, .82, .12], neck: [.14, 1.24, .1], pf: [1, 0, -.1], cf: [.95, -.3, -.1], lh: ['o.lk', .02, -.08, -.06], rh: ['o.lcalf', .02, -.07, .04], lf: [.12, .08, -.1], rf: [-.3, .1, .3], look: [1, 0, -.4], le: [-.2, -1, -.4], re: [-.2, -1, .5] }), B(.42, { hip: [-.06, .9, 0], neck: [-.04, 1.38, 0], lf: [.62, .66, -.2], lk: [.7, .9, -.3], rf: [-.14, .09, .06], rk: [1, 0, 0], lh: ['o.neck', 0, .04, .1], rh: ['o.ls', 0, .05, 0] }), 'Stand and lift', 'Come up to your feet with the leg high. They are balancing on one foot.'),
    k(420, 80, A(-.25, { hip: [-.05, .66, .2], neck: [.18, 1.02, .16], pf: [.9, 0, -.5], cf: [.8, -.5, -.5], lh: ['o.lk', .02, .06, -.06], rh: ['o.lcalf', .02, .06, .04], lf: [.12, .08, -.02], rf: [-.32, .1, .45], look: [1, -.3, -.4] }), at(.5, -.05, 180, { ...ST, hip: [-.1, .5, 0], neck: [-.36, .86, .05], pf: [.7, .6, 0], cf: [.7, .5, .2], lf: [.5, .45, -.2], lk: [.6, 1, -.2], rf: [.2, .1, .1], rk: [1, .6, .3], lh: [-.3, .5, -.35], rh: [-.5, .4, .3] }), 'Run the pipe', 'Step back, chest drops onto the thigh and you turn. There is nowhere to put the hop.'),
    k(280, 0, move(HOVER, .35, 0), move({ ...SDB, lh: [.35, .42, .14], rh: [.35, .42, -.12] }, .35, 0), undefined, undefined, { e: 'fall' }),
    k(300, 900, move(SDT, .35, 0), move({ ...SDB }, .35, 0), 'Cover', 'Clear the leg and move straight to side control.')]);
  T('sprawl', { n: 'Sprawl', p: 'defence', d: 'wrestling', lv: 1, from: 'stance', to: 'headlock', cam: [22, 12],
    sum: 'Throw the legs back and drop the hips onto the shot. This is the skill that lets strikers strike: without it, every punch risks a takedown.',
    good: ['Hips down and forward, legs back and wide', 'Hands meet the head and shoulder first', 'Turn one hip in to break the grip', 'Finish on top: front headlock or the back'],
    bad: ['Bending over with the hips still in reach', 'Landing on your knees', 'Backing straight up when you see the dip'],
    ctr: [['single', 'A good wrestler switches to one leg and keeps going.'], ['ouchi', 'Coming up tall gives them the clinch.']], next: ['headlock', 'guillotine', 'knee', 'back'] }, [
    k(0, 550, a0, b0, 'See the level change', 'Watch the hips. When theirs drop, so do yours.'),
    k(260, 60, A(-.52, { hip: [-.06, .74, 0], neck: [.14, 1.17, 0], lh: [.44, 1.0, -.1], rh: [.4, .98, .12], look: [1, -.5, 0] }), turn({ ...shotA, hip: [-.42, .52, 0], neck: [-.02, .84, -.08], lf: [-.18, .08, -.24], rf: [-.84, .1, .14], lh: [.28, .6, -.18], rh: [.28, .6, .18] }), 'Hands first', 'Meet the shoulders with your forearms. That buys the hips time.'),
    k(240, 750, { ...HLA, hip: [-.5, .34, 0], neck: [-.05, .62, 0], pf: [.7, -1, 0], cf: [.5, -1, 0], lf: [-1.18, .1, -.32], rf: [-1.18, .1, .32], lh: ['o.rs', 0, .08, 0], rh: ['o.ls', 0, .08, 0], lk: [0, -1, -.2], rk: [0, -1, .2] }, { ...HLB, hip: [.6, .42, 0], neck: [.16, .36, 0], lh: ['o.rk', .1, .06, 0], rh: ['o.lk', .1, .06, 0], hu: [-1, -.2, 0] }, 'Throw the hips back', 'Legs shoot away, hips crash down on the shoulders. They carry all of you.', { e: 'snap', hit: 'b.back' }),
    k(600, 1000, HLA, HLB, 'Take the front headlock', 'Up on your toes, chin cupped. Now you are the one attacking.')]);
  T('snapdown', { n: 'Snap down', p: 'takedown', d: 'wrestling', lv: 1, from: 'clinch', to: 'headlock', cam: [20, 10],
    sum: 'Pull the head to the mat when they push into you. No shot, little risk, and it lands you straight in the front headlock.',
    good: ['Wait for forward pressure', 'Pull down and back while your feet step away', 'Your weight goes on the neck, not just your arms', 'Repeat it: each one tires the posture'],
    bad: ['Pulling an upright opponent who is not leaning', 'Pulling them into your own hips'],
    ctr: [['double', 'They follow the pull straight into your legs.'], ['overunder', 'Head up and an underhook kills it.']], next: ['headlock', 'guillotine', 'rnc'] }, [
    k(0, 700, thaiA, thaiB, 'Tie up', 'Hand on the crown, elbow on the collarbone. Push a little so they push back.'),
    k(300, 80, A(-.45, { ...CL, hip: [-.05, .78, 0], neck: [.14, 1.2, 0], lh: ['o.nape', .02, .05, -.03], rh: ['o.nape', .02, .02, .03], lf: [-.05, .08, -.2], rf: [-.4, .1, .2] }), B(.35, { ...CL, hip: [-.08, .76, 0], neck: [.28, 1.02, 0], pf: [1, -.5, 0], cf: [.8, -1, 0], look: [1, -.8, 0], hu: [1, .2, 0], lh: [.5, .7, -.15], rh: [.5, .7, .15] }), 'Snap', 'Jerk the head down past your hip as you step back.', { e: 'snap' }),
    k(190, 0, { ...HLA, hip: [-.47, .73, 0], neck: [-.02, 1.02, 0] }, { ...HLB, hip: [.52, .64, 0], neck: [.12, .76, 0], lf: [.62, .3, .17], rf: [.8, .24, -.17] }),
    k(200, 1200, HLA, HLB, 'Cover the head', 'Chest onto the back of the skull before they can lift it.')]);
  T('bodylock', { n: 'Body lock takedown', aka: 'Outside trip', p: 'takedown', d: 'wrestling', lv: 2, from: 'overunder', to: 'mount', cam: [26, 10],
    sum: 'Hands locked round the waist, chest to chest, then fold them over a leg. The Greco-Roman answer to people who defend shots well, and the safest entry against a striker.',
    good: ['Lock palm to palm at the small of the back', 'Hips lower than theirs and tight to them', 'Head under the chin or on the sternum', 'Step behind the leg, then lean: trip second, pressure first'],
    bad: ['Locking around the ribs, too high', 'Tripping without bending them backward', 'Leaving space for a knee or underhook'],
    ctr: [['hipthrow', 'If your weight goes high, they turn and throw.'], ['guillotine', 'A head left low in front can be wrapped.']], next: ['mount', 'gnp', 'armtriangle'] }, [
    k(0, 650, ouA, ouB, 'Win the inside', 'Pummel until one arm is deep. The second hand goes to meet it.'),
    k(400, 500, A(-.17, { ...CL, hip: [0, .76, 0], neck: [.1, 1.2, -.06], look: [.7, -.1, -.8], lh: ['o.small', .0, .02, -.04], rh: ['o.small', .0, .0, .04], le: [0, -.2, -1], re: [0, -.2, 1] }), B(.19, { ...CL, neck: [-.04, 1.35, -.02], look: [1, .1, 0], lh: ['o.rs', 0, .06, 0], rh: ['o.ls', 0, .06, 0], le: [.2, .6, -1], re: [.2, .6, 1] }), 'Lock and sink', 'Hands meet behind the waist and your hips drop under theirs.'),
    k(420, 120, A(-.05, { ...CL, hip: [0, .72, .02], neck: [.22, 1.12, -.04], cf: [.9, -.4, 0], lf: [.32, .08, -.36], lt: [.8, 0, .5], rf: [-.36, .1, .2], look: [.8, -.3, -.6], lh: ['o.small', 0, .02, -.04], rh: ['o.small', 0, 0, .04], le: [0, -.2, -1], re: [0, -.2, 1] }), at(.32, 0, 180, { ...CL, hip: [0, .76, 0], neck: [-.26, 1.16, 0], pf: [1, .4, 0], cf: [.9, .5, 0], look: [1, .3, 0], lf: [.16, .08, -.18], rf: [.02, .1, .22], lh: ['o.rs', 0, .06, 0], rh: ['o.ls', 0, .06, 0] }), 'Step behind and bend them', 'Your foot blocks theirs. Squeeze the waist in while the chest drives over.'),
    k(320, 0, move(STRADDLE, .4), move({ ...MB, lh: [.35, .42, .2], rh: [.35, .42, -.2] }, .4), undefined, undefined, { e: 'fall' }),
    k(300, 1000, move(MT, .4), move(MB, .4), 'Follow into mount', 'Unlock before you land so your hands are free. Knees come up either side.')]);

  /* ==================== JUDO ==================== */
  T('osoto', { n: 'Osoto gari', aka: 'Major outer reap', p: 'takedown', d: 'judo', lv: 2, from: 'overunder', to: 'side', cam: [-24, 12],
    sum: 'Break them backward onto one heel, then reap that leg away. Without a jacket, the overhook and collar tie do the job of the sleeve and lapel.',
    good: ['Step deep beside their foot, not in front of it', 'Chest to chest before the leg swings', 'Weight on the heel you are about to remove', 'Point the toes and swing from the hip'],
    bad: ['Leaning back yourself, which lets them reap you instead', 'Reaching with the leg while your body stays away', 'Attacking a leg with no weight on it', 'Looking at the feet'],
    ctr: [['hipthrow', 'Step in too shallow and they turn their hips under you.'], ['bodylock', 'They hug the waist as you stand on one leg.']], next: ['side', 'armbar', 'armtriangle'] }, [
    k(0, 600, ouA, ouB, 'Tie up close', 'Control one arm and the head or far shoulder.'),
    k(380, 260, A(-.1, { ...CL, hip: [.1, .84, -.16], neck: [.2, 1.31, -.16], lf: [.3, .08, -.32], lt: [1, 0, .1], rf: [-.2, .1, .1], lh: ['o.re', 0, .02, 0], rh: ['o.nape', .02, 0, .08], look: [1, -.1, .3], re: [0, .4, 1] }), at(.24, 0, 180, { ...CL, neck: [-.12, 1.32, .06], look: [1, .1, 0], lf: [.12, .08, -.2], rf: [.02, .08, .2], lh: ['o.rs', 0, .02, .05], rh: ['o.ls', .02, -.12, 0] }), 'Step and tilt', 'Plant beside their foot and tip their weight onto that heel.'),
    k(300, 100, A(-.05, { ...CL, hip: [.16, .84, -.16], neck: [.36, 1.22, -.16], cf: [.95, -.35, .1], lf: [.3, .08, -.32], rf: [-.12, .5, -.34], rk: [.8, -.6, 0], rt: [-.6, -1, 0], lh: ['o.re', 0, .02, 0], rh: ['o.nape', .02, 0, .08], look: [1, -.5, .2], re: [0, .4, 1] }), at(.4, 0, 180, { ...CL, hip: [0, .76, .0], neck: [-.34, 1.08, .08], pf: [.9, .5, 0], cf: [.8, .6, 0], look: [1, .4, 0], lf: [.2, .3, -.2], rf: [.46, .4, .24], rk: [.7, .7, .2], lh: ['o.rs', 0, .02, .05], rh: ['o.ls', .02, -.12, 0] }), 'Reap', 'Leg swings back through theirs as your chest drives forward. Two halves of one scissor.', { e: 'snap' }),
    k(300, 0, move(HOVER, .4), move({ ...SDB, lh: [.35, .42, .14], rh: [.35, .42, -.12] }, .4), undefined, undefined, { e: 'fall' }),
    k(300, 950, move(SDT, .4), move(SDB, .4), 'Land across them', 'Keep the arm you started with and settle in side control.')]);
  T('hipthrow', { n: 'Hip throw', aka: 'O goshi', p: 'takedown', d: 'judo', lv: 2, from: 'overunder', to: 'side', cam: [22, 12],
    sum: 'Turn in, slide your hips under theirs and lift them over your belt. It feeds on people who lean on you, which is most people against a fence.',
    good: ['Hips lower than theirs, seat against their thighs', 'Pull them tight before you lift', 'Straighten the legs, then turn the head away', 'Keep the sleeve-side arm to land in control'],
    bad: ['Turning in without breaking their balance, which gives up your back', 'Lifting with the back, not the legs', 'Hips too far through'],
    ctr: [['back', 'A failed turn leaves them behind you.'], ['bodylock', 'They drop their hips and lock the waist.']], next: ['side', 'armbar', 'kimura'] }, [
    k(0, 600, ouA, ouB, 'Feel the lean', 'Give a little ground so they push.'),
    k(420, 180, at(-.08, 0, 0, { hip: [.02, .72, .0], neck: [-.14, 1.16, -.02], pf: [-1, 0, -.35], cf: [-.9, -.3, -.4], look: [-1, -.3, -.4], lf: [-.02, .08, .18], rf: [.02, .08, -.2], lk: [-1, 0, .2], rk: [-1, 0, -.2], lt: [-1, 0, 0], rt: [-1, 0, 0], rh: ['o.small', .02, .04, 0], lh: ['o.re', 0, .02, 0], re: [.2, -.2, -1], le: [-.6, -.3, 1] }), B(.2, { ...CL, hip: [.03, .9, 0], neck: [.16, 1.35, 0], look: [1, -.2, 0], lh: ['o.ls', 0, .08, 0], rh: ['o.lw', .0, .04, 0] }), 'Turn in', 'Spin on the balls of your feet until your back is against their chest and your hips are below theirs.'),
    k(360, 60, at(-.12, 0, 0, { hip: [.04, .86, 0], neck: [-.32, 1.1, -.02], pf: [-.8, -.6, -.2], cf: [-.6, -.8, -.4], look: [-.6, -.6, -.8], hu: [-1, .3, 0], lf: [-.04, .08, .18], rf: [0, .08, -.2], lk: [-1, 0, .2], rk: [-1, 0, -.2], lt: [-1, 0, 0], rt: [-1, 0, 0], rh: ['o.small', .0, .06, -.03], lh: ['o.re', 0, .0, 0], re: [.2, .4, -1], le: [-.6, -.3, 1] }), { ...LIE, hip: [-.02, 1.16, .02], neck: [-.44, 1.0, -.02], pf: [.5, -1, 0], cf: [.3, -1, 0], look: [-.4, -1, 0], hu: [-1, -.3, 0], lf: [.62, 1.42, .16], rf: [.62, 1.36, -.16], lk: [-.2, -1, .2], rk: [-.2, -1, -.2], lh: [-.6, .75, .3], rh: [-.62, .72, -.2] }, 'Lift and load', 'Legs straighten. They are lying across your hips with their feet in the air.'),
    k(330, 0, at(-.2, 0, 0, { hip: [.08, .8, 0], neck: [-.32, 1.0, 0], pf: [-.8, -.6, -.1], cf: [-.6, -.8, -.2], look: [-.6, -.9, -.2], hu: [-1, .1, 0], lf: [.02, .08, .18], rf: [.05, .08, -.2], lk: [-1, 0, .2], rk: [-1, 0, -.2], lt: [-1, 0, 0], rt: [-1, 0, 0], rh: [-.66, .72, -.2], lh: ['o.re', 0, .05, 0], re: [0, .4, -1], le: [-.4, -.2, 1] }), { ...LIE, hip: [-.62, .78, 0], neck: [-.6, .36, 0], pf: [-1, 0, 0], cf: [-1, .1, 0], look: [-1, .3, 0], hu: [.1, -1, 0], lf: [-.8, 1.4, .2], rf: [-.9, 1.3, -.2], lk: [-1, .2, .2], rk: [-1, .2, -.2], lh: [-.8, .3, .4], rh: [-.45, .55, -.2] }),
    k(300, 60, at(-.2, 0, 0, { hip: [.32, .74, .3], neck: [-.08, 1.0, .2], pf: [-.8, -.6, -.3], cf: [-.6, -.8, -.4], look: [-.6, -.9, -.4], lf: [.3, .08, .56], rf: [.42, .08, .14], lk: [-1, 0, .2], rk: [-1, 0, -.2], lt: [-1, 0, 0], rt: [-1, 0, 0], rh: [-.3, .5, .1], lh: [-.38, .5, .3] }), turn(move({ ...SDB, lh: [.4, .4, .16], rh: ['s.belly', .05, .1, 0] }, .35)), 'Finish the throw', 'Turn your head away and they roll off your hip onto their back.', { e: 'fall' }),
    k(360, 950, turn(move({ ...SDT, lh: ['o.nape', -.02, .0, -.1] }, .35)), turn(move({ ...SDB, lh: ['o.neck', -.02, 0, -.12], rh: ['s.belly', .05, .1, 0] }, .35)), 'Stay attached', 'Follow them down, arm still trapped, chest across the chest.')]);
  T('ouchi', { n: 'Inside trip', aka: 'Ouchi gari', p: 'takedown', d: 'judo', lv: 1, from: 'overunder', to: 'guard', cam: [28, 10],
    sum: 'Hook the inside of their leg and drive them over it. Small movement, low risk, and it works from any clinch where their feet are apart.',
    good: ['Hook low, heel sweeping in an arc along the floor', 'Drive the chest toward the leg you hooked', 'Keep your own hips under you'],
    bad: ['Lifting the leg high instead of dragging it', 'Falling backward with them on top'],
    ctr: [['hipthrow', 'Stepping over the hook lets them turn in.'], ['knee', 'A slow entry at arm’s length meets a knee.']], next: ['kneeslice', 'gnp'] }, [
    k(0, 600, ouA, ouB, 'Spread the feet', 'Push and pull side to side until their stance is wide.'),
    k(260, 0, A(-.2, { ...CL, hip: [.0, .82, 0], neck: [.1, 1.3, -.07], lf: [-.02, .08, -.17], rf: [.4, .26, -.02], rk: [1, .4, -.5], look: [.8, -.1, -.7], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] }), B(.24, { ...CL, lf: [.12, .08, -.24], rf: [-.24, .1, .22], neck: [.05, 1.34, -.07], look: [.8, -.1, -.7], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] })),
    k(240, 260, A(-.14, { ...CL, hip: [.02, .8, .02], neck: [.14, 1.26, -.06], lf: [.0, .08, -.16], rf: [.5, .12, .3], rk: [1, .4, -.7], rt: [.4, 0, 1], look: [.8, -.2, -.6], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] }), B(.24, { ...CL, lf: [.12, .08, -.2], rf: [-.24, .1, .22], neck: [.0, 1.35, -.05], lh: ['o.rs', .06, -.1, -.08], rh: ['o.back', .02, 0, .06], le: [0, .1, -1], re: [0, -.7, 1] }), 'Hook inside', 'Your heel goes behind their calf from the inside.'),
    k(330, 80, A(0, { ...CL, hip: [.06, .74, .02], neck: [.3, 1.12, -.04], cf: [.9, -.45, 0], lf: [-.1, .08, -.14], rf: [.42, .16, .46], rk: [1, .3, -.3], rt: [.4, 0, 1], look: [.8, -.4, -.5], lh: ['o.rs', .06, -.06, -.08], rh: ['o.back', .02, 0, .06] }), at(.42, 0, 180, { ...CL, hip: [0, .7, 0], neck: [-.32, 1.02, 0], pf: [.9, .5, 0], cf: [.8, .6, 0], look: [1, .3, 0], lf: [.26, .28, -.42], lk: [.6, .6, -.6], rf: [.06, .1, .24], lh: ['o.rs', .06, 0, -.05], rh: ['o.ls', .02, 0, .06] }), 'Drag and drive', 'The heel draws a half circle outward as your chest runs through them.', { e: 'snap' }),
    k(350, 950, move({ ...GT, hip: [-.24, .36, 0], neck: [.16, .6, 0], cf: [.5, -.9, 0], look: [1, -.3, .1], lh: [.16, .06, -.34], rh: [.16, .06, .34] }, .36), fallB, 'Land in their guard', 'You fall between the legs, so be ready to pass at once.', { e: 'fall' })]);

  /* ==================== JIU-JITSU ==================== */
  T('kneeslice', { n: 'Knee slice pass', p: 'control', d: 'bjj', lv: 2, from: 'guard', to: 'side', cam: [28, 22],
    sum: 'Cut one knee across their thigh and slide through the middle. It keeps your head safe from chokes and your hands free to hit.',
    good: ['Win the underhook on the side you slide to', 'Knee points at the floor beside their hip', 'Shoulder pressure on the jaw flattens them first', 'Drag the trailing foot out last'],
    bad: ['Sliding with an upright chest', 'Letting them get the underhook, which gives up your back'],
    ctr: [['half', 'They clamp the trailing foot and hold half guard.'], ['kimura', 'An arm posted on the mat is a handle.']], next: ['side', 'mount', 'gnp'] }, [
    k(0, 650, { ...GT, hip: [-.3, .46, 0], neck: [.0, .84, 0], lh: ['o.rk', 0, .08, 0], rh: ['o.lk', 0, .08, 0] }, { ...LIE, hip: [.14, .14, 0], neck: [.6, .18, 0], lf: [-.26, .16, .34], rf: [-.26, .16, -.34], lk: [-.2, 1, .7], rk: [-.2, 1, -.7], look: [-.7, .7, 0], lh: ['o.rw', .1, .06, 0], rh: ['o.lw', .1, .06, 0] }, 'Open the guard', 'Posture up and pin a knee to the mat.'),
    k(550, 550, { ...GT, hip: [-.05, .4, -.02], neck: [.34, .58, .02], cf: [.6, -1, 0], look: [.9, -.4, .3], rf: [-.44, .12, .06], rk: [1, -.2, -.6], lf: [-.62, .1, -.36], lk: [1, .3, -.4], lh: ['o.nape', .04, 0, .06], rh: ['o.ls', -.1, -.05, .1], re: [-.2, .3, 1] }, { ...LIE, hip: [.12, .13, 0], neck: [.58, .16, 0], lf: [-.34, .12, .3], rf: [-.34, .14, -.12], lk: [-.2, .8, 1], rk: [-.2, 1, -.3], lh: ['o.back', -.05, .02, .08], rh: ['o.lhip', .08, .03, 0] }, 'Cut the knee through', 'Drop your weight on their chest and slide the shin over the thigh.'),
    k(380, 0, { ...HOVER, hip: [.1, .56, -.5], neck: [.36, .66, -.1], rf: [-.3, .3, -.8], lf: [.2, .08, -1.1] }, { ...SDB, lh: [.35, .42, .14], rh: [.35, .42, -.12] }),
    k(380, 1000, SDT, SDB, 'Clear and pin', 'Pull the last foot free, square your hips, claim side control.')]);
  // rear-naked choke: forearm across the front of the neck, hand on the other biceps, that hand behind the head, own head tucked beside theirs
  const RNA = { neck: [-.23, .65, 0], rsh: [.08, .03, -.03], rh: ['o.neck', .1, .035, -.13], re: [1, -.5, 1], hu: [0, 1, 1.2], look: [1, -.15, -.1] };
  const RNL = { lsh: [0, .03, 0], lh: ['o.occ', .03, 0, -.1], le: [1, -.1, -.35] };
  const RNB = { neck: [0, .58, 0], hu: [-.45, 1, 0], look: [1, .45, 0], lh: ['o.rw', .06, -.02, .03], rh: ['o.re', .06, -.04, 0], le: [.2, -1, -.6], re: [.2, -1, .6] };
  T('rnc', { n: 'Rear-naked choke', p: 'submission', d: 'bjj', lv: 1, from: 'back', to: 'finish', cam: [38, 10],
    sum: 'The most frequent submission in MMA. The elbow sits under the chin and the arm closes both sides of the neck like a V, cutting blood flow, not air.',
    good: ['Control a hand before attacking the neck', 'Point of the elbow in line with their chin', 'Hide the second hand behind the head', 'Finish by expanding the chest and pulling the elbows back'],
    bad: ['Squeezing on the jaw or windpipe', 'Letting go of the hooks to choke', 'Leaving the second hand visible, where it gets peeled'],
    note: 'A blood choke can cause unconsciousness in seconds. Tap early, release instantly.',
    ctr: [['elbowescape', 'Two hands on the choking arm, then slide the back to the mat.'], ['turtle', 'Tucked chin, peel the top hand, turn in.']], next: ['armbar', 'mount'] }, [
    k(0, 700, BKA, BKB, 'Win the hand fight', 'Use the seatbelt to trap one of their hands. One defender cannot stop two attackers.'),
    k(450, 550, { ...BKA, ...RNA, lh: ['o.lw', .02, .03, .02] }, { ...BKB, ...RNB }, 'Slide under the chin', 'The arm goes round until the elbow lines up with the chin.', { free: ['rw', 'rfist'] }),
    k(420, 450, { ...BKA, ...RNA, ...RNL }, { ...BKB, ...RNB }, 'Lock the figure four', 'Choking hand grabs your own biceps. The other hand goes behind the head.', { free: ['lw', 'lfist', 'rw', 'rfist'] }),
    k(500, 1200, { ...BKA, ...RNA, ...RNL, neck: [-.3, .62, 0], lf: [.46, .3, -.1], rf: [.46, .3, .1] }, { ...BKB, ...RNB, neck: [-.08, .57, 0], look: [1, .6, 0], lf: [.76, .08, -.2], rf: [.76, .08, .2], rh: ['o.rthigh', .02, .1, .02] }, 'Squeeze', 'Elbows pinch together, chest expands, head presses in. They tap your leg.', { hit: 'b.throat', free: ['lw', 'lfist', 'rw', 'rfist'] })]);
  const abB = { ...LIE, hip: [-.02, .13, .0], rh: ['o.belly', .02, .12, -.12], re: [1, .2, 0], lh: ['o.belly', .06, .1, .12], look: [-.1, 1, .1] };
  T('armbar', { n: 'Armbar', aka: 'Juji gatame', p: 'submission', d: 'bjj', lv: 2, from: 'mount', to: 'finish', cam: [22, 40],
    sum: 'Trap one arm between your legs and extend your hips against the elbow. Shown here from mount; the same finish appears from guard, the back and scrambles.',
    good: ['Hips tight to the shoulder before you lean back', 'Knees pinched, heels pulling down', 'Their thumb points up at the ceiling', 'Lift the hips slowly'],
    bad: ['Falling back with space under your hips', 'Crossing the feet and opening the knees', 'Holding with arms only, which they stack out of'],
    note: 'Elbows go suddenly. In training extend over seconds and let go at the tap.',
    ctr: [['guard', 'They clasp the hands, turn in and come up on top.'], ['half', 'A foot over the head comes off and they hip out.']], next: ['triangle', 'mount'] }, [
    k(0, 650, { ...MT, hip: [.24, .34, 0], neck: [.4, .8, 0], lf: [-.1, .07, -.27], rf: [-.1, .07, .27] }, { ...MB, rh: ['o.chest', 0, 0, 0], lh: ['o.belly', .02, 0, .1] }, 'Isolate an arm', 'They push up to make room. Hug that arm to your chest.'),
    k(500, 420, { hip: [.4, .36, -.14], neck: [.36, .82, -.18], pf: [0, 0, 1], cf: [0, -.1, 1], look: [0, -.5, 1], lf: [.68, .16, .22], rf: [.18, .08, .26], lk: [.7, 1, .2], rk: [-.6, 1, .2], lh: ['o.rw', .02, 0, 0], rh: ['o.rw', -.04, -.08, 0], le: [1, -.5, 0], re: [-1, -.5, 0] }, { ...abB, rh: ['o.chest', 0, .02, .03] }, 'Spin and step over', 'Turn across the chest. One leg comes over the face, the other tight in the armpit.'),
    k(520, 420, { hip: [.42, .16, -.3], neck: [.42, .26, -.76], pf: [0, 1, .3], cf: [0, 1, .3], look: [0, .8, .7], lf: [.6, .16, .38], rf: [.24, .22, .4], lk: [.5, 1, 0], rk: [-.4, 1, 0], lh: ['o.rw', .03, .0, -.02], rh: ['o.rw', -.03, -.03, .03], le: [1, .2, 0], re: [-1, .2, 0] }, abB, 'Sit back slowly', 'Knees squeeze, hips stay glued to the shoulder.'),
    k(600, 1100, { hip: [.42, .28, -.32], neck: [.42, .2, -.78], pf: [0, 1, .1], cf: [0, 1, .1], look: [0, .8, .7], lf: [.6, .13, .36], rf: [.24, .18, .38], lk: [.5, 1, 0], rk: [-.4, 1, 0], lh: ['o.rw', .03, .0, -.02], rh: ['o.rw', -.03, -.03, .03], le: [1, .2, 0], re: [-1, .2, 0] }, { ...abB, rh: ['o.chest', 0, .06, -.08], lh: ['o.lthigh', 0, .1, .1] }, 'Lift the hips', 'The elbow lies on your hips as a lever. Raise them and it straightens past its limit.', { hit: 'b.re' })]);
  const trB = { ...GT, hip: [-.3, .4, 0], neck: [.06, .64, .02], cf: [.6, -.9, 0], look: [.8, -.9, 0] };
  T('triangle', { n: 'Triangle choke', p: 'submission', d: 'bjj', lv: 2, from: 'guard', to: 'finish', cam: [24, 16], bottom: true,
    sum: 'Your legs form the choke: one across the back of the neck, the other locking it. Their own trapped shoulder closes the second side of the neck.',
    good: ['One arm in, one arm out, always', 'Calf across the neck, not the back', 'Cut an angle so you look at their ear', 'Lock behind the knee, never on the foot'],
    bad: ['Squeezing while square in front of them', 'Pulling on the toes', 'Letting them posture before the lock is on'],
    note: 'Tap early. Release as soon as you feel a tap or a limp arm.',
    ctr: [['kneeslice', 'Posture, stack and walk round before it locks.'], ['gnp', 'Standing up and dropping weight breaks loose ones.']], next: ['armbar', 'hipbump'] }, [
    k(0, 600, GB, GT, 'Split the arms', 'Push one wrist back to their stomach and pull the other toward you.'),
    k(450, 350, { ...GB, hip: [.14, .24, 0], neck: [.58, .16, 0], rf: ['o.nape', -.16, .14, .16], rk: [-.1, .8, -1], rt: [-.4, .3, 1], lf: [-.34, .42, .3], lk: [-.2, .4, 1], rh: ['o.rw', .02, .04, 0], lh: ['o.rw', .06, .0, .05] }, { ...trB, rh: [.4, .38, -.02], lh: [.2, .12, -.42] }, 'Throw the leg high', 'Hips lift and a leg swings over the shoulder. One arm is inside, one outside.'),
    k(500, 450, { ...GB, hip: [.12, .26, 0], neck: [.52, .15, .2], pf: [-.4, 1, 0], rf: ['o.nape', -.1, .04, .2], rt: [-.5, -.2, 1], rk: [0, .6, -1], lf: [-.34, .42, .12], lk: [-.1, 1, .5], rh: ['o.occ', .02, .02, 0], lh: ['o.rw', .05, .02, .02] }, { ...trB, rh: [.42, .36, .02], lh: [.24, .1, -.42] }, 'Lock and cut the angle', 'Knee closes over your own ankle. Turn your body until your ear faces their knee.'),
    k(500, 1100, { ...GB, hip: [.1, .28, 0], neck: [.48, .15, .24], pf: [-.4, 1, 0], rf: ['o.nape', -.1, .02, .2], rt: [-.5, -.2, 1], rk: [0, .6, -1], lf: [-.32, .36, .1], lk: [-.1, 1, .4], rh: ['o.occ', .02, .02, 0], lh: ['o.occ', .02, .04, .05] }, { ...trB, neck: [.1, .58, .02], rh: [.4, .34, .04], lh: ['o.rthigh', .02, .04, -.1] }, 'Pull and squeeze', 'Pull the head down, pinch the knees, lift the hips.', { hit: 'b.throat' })]);
  T('guillotine', { n: 'Guillotine', p: 'submission', d: 'bjj', lv: 1, from: 'headlock', to: 'finish', cam: [20, 12],
    sum: 'The choke that waits for a careless takedown. Wrap the neck as they shoot, close the guard and lift.',
    good: ['Wrist bone under the chin, not across the jaw', 'Chest over the back of their head', 'Close the guard, or keep a knee inside to stop them passing', 'Lift with the elbow and crunch, do not lean back'],
    bad: ['Falling to guard with a loose grip, giving up top position', 'Squeezing for a full minute and burning out the arms'],
    note: 'Pressure on the front of the neck hurts the windpipe quickly. Apply gradually and tap early.',
    ctr: [['side', 'They pass to the side away from the choking arm and it loses its power.'], ['bodylock', 'Head up and drive before the hands connect.']], next: ['hipbump', 'mount'] }, [
    k(0, 600, A(-.52, { hip: [-.02, .8, 0], neck: [.12, 1.24, 0], lh: [.44, 1.08, -.1], rh: [.4, 1.06, .12], look: [1, -.4, 0] }), turn({ ...shotA, hip: [-.42, .54, 0], neck: [-.0, .86, -.1], lf: [-.18, .08, -.24], rf: [-.84, .1, .14], lh: [.3, .6, -.18], rh: [.3, .6, .18] }), 'They shoot head-down', 'The neck arrives in front of your armpit.'),
    k(330, 420, A(-.42, { hip: [-.08, .78, 0], neck: [.18, 1.18, 0], cf: [.8, -.6, 0], pf: [1, -.2, 0], rh: ['o.chin', -.02, .0, -.02], lh: ['s.rw', .02, .02, -.02], re: [.4, -.2, 1], le: [.2, -.2, -1], look: [1, -.5, 0], lf: [.1, .08, -.22], rf: [-.36, .1, .2] }), { ...HLB, hip: [.62, .6, 0], neck: [.16, .72, -.02], lh: ['o.rthigh', .05, 0, .05], rh: ['o.lthigh', .05, 0, -.05] }, 'Wrap the neck', 'Forearm slides under the chin and your hands lock.'),
    k(300, 0, turn({ ...OPEN, hip: [.24, .2, 0], neck: [.62, .42, 0], rh: ['o.chin', .02, -.01, .02], lh: ['s.rw', -.02, .02, .02], look: [-.6, .5, 0], hu: [.6, 1, 0] }), turn({ ...GT, hip: [-.2, .42, 0], neck: [.2, .62, .06], cf: [.5, -1, 0], look: [1, -.8, 0], hu: [1, -.1, 0], lh: [.3, .1, -.4], rh: [.3, .1, .4] }), undefined, undefined, { e: 'fall' }),
    k(300, 420, turn({ ...GB, hip: [.24, .16, 0], neck: [.66, .32, 0], rh: ['o.chin', .02, -.01, .02], lh: ['s.rw', -.02, .02, .02], look: [-.6, .5, 0], hu: [.6, 1, 0] }), turn({ ...GT, hip: [-.16, .38, 0], neck: [.26, .52, .06], cf: [.5, -1, 0], look: [1, -.8, 0], hu: [1, -.1, 0], lh: ['o.rhip', 0, 0, -.1], rh: ['o.lhip', 0, 0, .1] }), 'Sit to guard', 'Sit under them and close your legs around the waist so they cannot escape sideways.'),
    k(500, 1100, turn({ ...GB, hip: [.2, .2, 0], neck: [.62, .38, 0], rh: ['o.chin', .02, .04, .02], lh: ['s.rw', -.02, .02, .02], look: [-.6, .4, 0], hu: [.4, 1, 0], lf: [-.44, .6, -.05], rf: [-.44, .54, .06] }), turn({ ...GT, hip: [-.2, .38, 0], neck: [.22, .52, .06], cf: [.5, -1, 0], look: [1, -.6, 0], hu: [1, .1, 0], lh: ['o.rhip', 0, 0, -.1], rh: ['o.lthigh', 0, .06, .1] }), 'Push away, pull up', 'Legs push the hips away while the forearm lifts. The neck is caught between.', { hit: 'b.throat' })]);
  T('kimura', { n: 'Kimura', aka: 'Double wrist lock', p: 'submission', d: 'bjj', lv: 2, from: 'guard', to: 'finish', cam: [30, 20], bottom: true,
    sum: 'A figure-four grip that twists the arm up behind the back. It is also a steering wheel: the grip alone sweeps, takes the back and stops takedowns.',
    good: ['Grab the wrist, then your own wrist', 'Keep their elbow bent at a right angle', 'Pin the elbow to your chest and move your whole body', 'Hips out to the side before you rotate'],
    bad: ['Twisting with the arms alone', 'Leaving their elbow free to straighten', 'Staying flat under them'],
    note: 'The shoulder gives little warning. Rotate slowly in training.',
    ctr: [['side', 'They grip their own shorts and pass to the free side.'], ['armbar', 'Straightening the arm escapes the twist but offers the elbow.']], next: ['hipbump', 'guillotine', 'back'] }, [
    k(0, 600, GB, { ...GT, neck: [.14, .72, 0], rh: [.42, .07, .34], lh: ['o.chest', 0, .06, -.05] }, 'Catch the posted hand', 'A palm on the mat beside your hip is the signal. Take the wrist.'),
    k(480, 420, { ...GB, hip: [.14, .16, 0], neck: [.46, .42, .12], look: [-.6, -.1, .9], hu: [.4, 1, .1], lh: ['o.rw', .02, .04, .03], rh: ['s.lw', -.03, .05, -.03], re: [-.6, .9, .2], cf: [-.6, .6, .5] }, { ...GT, neck: [.1, .74, -.02], rh: [.4, .07, .34], lh: [.4, .07, -.3] }, 'Sit up and figure four', 'Reach over the shoulder and under the arm to grab your own wrist.'),
    k(520, 420, { ...GB, hip: [.2, .15, -.12], neck: [.56, .18, .16], look: [-.7, .5, .6], pf: [-.4, .8, .5], cf: [-.3, .9, .4], lh: ['o.rw', .02, .04, .03], rh: ['s.lw', -.03, .05, -.03], re: [-.4, .9, .1], lf: [-.46, .5, .08] }, { ...GT, hip: [-.24, .38, 0], neck: [.16, .6, .02], cf: [.5, -1, 0], look: [.8, -.8, -.4], rh: [.26, .34, .42], re: [.6, -.2, 1], lh: [.42, .07, -.3] }, 'Hip out', 'Lie back at an angle and pin their elbow against you.'),
    k(600, 1100, { ...GB, hip: [.2, .15, -.14], neck: [.56, .18, .14], look: [-.7, .5, .6], pf: [-.4, .8, .5], cf: [-.3, .9, .4], lh: ['o.rw', .02, .04, .03], rh: ['s.lw', -.03, .05, -.03], re: [-.4, .9, .1], lf: [-.46, .5, .08] }, { ...GT, hip: [-.24, .36, 0], neck: [.18, .52, .0], cf: [.4, -1, .1], look: [.8, -.8, -.4], rh: [.0, .62, .34], re: [.5, .0, 1], lh: ['o.rthigh', 0, .1, -.05] }, 'Rotate behind the back', 'Turn your torso and take the hand toward the back of their head.', { hit: 'b.rs' })]);
  T('armtriangle', { n: 'Arm triangle', aka: 'Kata gatame', p: 'submission', d: 'bjj', lv: 2, from: 'mount', to: 'finish', cam: [165, 26],
    sum: 'Trap their own arm against their neck and hug everything shut. A favourite of strong top fighters because it costs no position to try.',
    good: ['Their arm across their own face, your head holding it there', 'Get off to the side of the trapped arm', 'Drop your hips flat and walk toward their head', 'Squeeze with the chest and shoulder as you breathe out'],
    bad: ['Finishing from mount with your arms alone', 'Leaving your head high, which frees the arm'],
    note: 'The choke can feel mild until it is not. Tap when you feel pressure on both sides of the neck.',
    ctr: [['half', 'They answer the phone: hand to ear, elbow in, space made.'], ['upa', 'Bridging before you dismount can tip you.']], next: ['side', 'mount', 'armbar'] }, [
    k(0, 600, { ...MT, lh: ['o.rw', 0, .05, 0], rh: ['o.lw', 0, .05, 0], neck: [.32, .78, 0] }, { ...MB, lh: [.5, .5, .16], rh: [.5, .5, -.16] }, 'Push the arm across', 'Punches make them reach. Shove one elbow over their face.'),
    k(500, 420, { ...MT, hip: [.12, .33, 0], neck: [.5, .42, .06], cf: [.3, -1, 0], look: [1, -.4, .3], hu: [1, .1, .1], lh: ['o.nape', .03, .0, .1], rh: ['s.lw', .0, .02, .03], le: [.5, .4, -1], re: [.4, .3, 1] }, { ...LIE, lh: [.86, .4, -.12], le: [.5, 1, .2], rh: ['o.lhip', 0, .06, -.1] }, 'Trap it with your head', 'Your ear pins their triceps. One arm goes under the neck and the hands lock.'),
    k(600, 420, { ...SDT, hip: [.2, .22, .52], neck: [.5, .34, .1], pf: [0, -.7, -1], cf: [.1, -1, -.3], look: [.7, -.4, -.5], hu: [.3, .2, -1], lf: [-.1, .08, 1.14], rf: [.5, .08, 1.2], lk: [-.2, -1, -.6], rk: [.2, -1, -.6], lh: ['o.nape', .02, .0, .02], rh: ['s.lw', .02, .03, .02], le: [-.4, .2, .2], re: [1, .2, 0] }, { ...LIE, lh: [.86, .36, -.1], le: [.5, 1, .3], rh: [.3, .3, -.1] }, 'Dismount to the arm side', 'Slide off on the side of the trapped arm without loosening the hug.'),
    k(600, 1100, { ...SDT, hip: [.44, .17, .54], neck: [.54, .3, .1], pf: [0, -1, -.4], cf: [.1, -1, -.2], look: [.4, -.5, -.8], hu: [.1, .1, -1], lf: [.3, .08, 1.24], rf: [.85, .08, 1.16], lk: [-.2, -1, -.2], rk: [.2, -1, -.2], lh: ['o.nape', .02, .0, .02], rh: ['s.lw', .02, .03, .02], le: [-.4, .2, .2], re: [1, .2, 0] }, { ...LIE, lh: [.86, .32, -.1], le: [.5, 1, .3], rh: ['o.back', -.1, .1, 0] }, 'Flatten and walk', 'Hips on the mat, walk toward their head, breathe out and squeeze.', { hit: 'b.throat' })]);
  T('hipbump', { n: 'Hip bump sweep', p: 'escape', d: 'bjj', lv: 1, from: 'guard', to: 'mount', cam: [26, 16], bottom: true,
    sum: 'Sit up, trap an arm and throw your hips through them. It turns your worst habit from guard, lying flat, into top position.',
    good: ['Open the guard and post a hand behind you', 'Reach over their shoulder and trap that arm', 'Lift the hips up and over, not just forward', 'Threaten the kimura with the same reach'],
    bad: ['Bumping while they are already heavy on you', 'Letting the trapped arm post'],
    ctr: [['kneeslice', 'An opened guard gives them the pass.'], ['side', 'They base out wide and drive you flat.']], next: ['mount', 'kimura', 'guillotine'] }, [
    k(0, 600, GB, GT, 'They posture up', 'When they sit tall their weight is behind them. Go with it.'),
    k(420, 300, { ...GB, hip: [.18, .16, 0], neck: [.18, .64, .06], pf: [-1, .3, 0], cf: [-1, 0, .3], look: [-1, 0, .2], hu: [0, 1, 0], lf: [-.42, .1, .34], rf: [-.42, .1, -.34], rh: ['o.rs', -.1, .02, .06], lh: [.56, .06, .2], re: [0, .5, -1], le: [1, 0, .3] }, { ...GT, hip: [-.24, .42, 0], neck: [-.16, .88, 0], cf: [1, 0, 0], look: [1, -.2, 0], lh: ['o.rhip', 0, .1, -.06], rh: [.1, .4, .24] }, 'Sit up and reach over', 'One hand posts behind you, the other goes over their shoulder.'),
    k(420, 60, { ...GB, hip: [-.12, .46, .0], neck: [-.3, .88, .06], pf: [-1, .1, .2], cf: [-1, -.1, .3], look: [-1, -.4, 0], hu: [0, 1, 0], lf: [-.24, .08, .4], rf: [-.12, .08, -.36], lk: [-1, 0, .8], rk: [-1, 0, -.8], rh: ['o.rs', -.1, .04, .06], lh: [.24, .3, .4], re: [0, .5, -1] }, { ...GT, hip: [-.44, .3, .03], neck: [-.78, .6, .08], pf: [.7, .7, 0], cf: [.7, .7, .1], look: [.8, .4, 0], hu: [-.5, 1, 0], lf: [-.1, .08, -.2], rf: [-.12, .08, .24], lk: [.5, .7, -.4], rk: [.5, .7, .4], lh: ['o.rhip', 0, .1, -.06], rh: [-.9, .4, .4] }, 'Bump the hips through', 'Drive off your foot and hand. Your hips hit their belly and tip them.', { e: 'snap' }),
    k(420, 1000, move(turn({ ...MT, lh: ['o.chest', .02, .08, .08], rh: ['o.chest', .02, .08, -.08] }), -.45), move(turn({ ...MB, lh: ['o.belly', -.02, -.04, -.09], rh: ['o.belly', -.02, -.04, .09] }), -.45), 'Ride into mount', 'Go over with them and land with your knees either side.', { e: 'fall' })]);
  const upB = [{ ...MB, lh: ['o.rw', -.04, .04, .02], rh: ['o.rw', .04, .0, -.03], lf: [-.3, .08, .34], rf: [-.36, .08, -.16] }, { ...MT, neck: [.32, .74, 0], rh: ['o.chest', -.02, .08, .06], lh: ['o.chest', 0, .08, -.08] }];
  T('upa', { n: 'Trap and roll', aka: 'Upa, bridge escape', p: 'escape', d: 'bjj', lv: 1, from: 'mount', to: 'guard', cam: [30, 18], bottom: true,
    sum: 'The first mount escape everyone learns. Take away the hand and foot on one side and there is nothing to stop them rolling that way.',
    good: ['Trap arm and foot on the same side', 'Heels close to your hips before you bridge', 'Bridge up first, then over the shoulder', 'Look where you want to go'],
    bad: ['Bridging straight up with nothing trapped', 'Rolling flat along the mat', 'Reaching up and offering an armbar'],
    ctr: [['armbar', 'Pushing with straight arms gives away the elbow.'], ['back', 'Turning away too far gives up the back.']], next: ['kneeslice', 'gnp', 'standup'] }, [
    k(0, 700, MB, MT, 'Protect first', 'Elbows in, hands guarding the face and hips. Wait for a hand to land on you.'),
    k(420, 420, upB[0], upB[1], 'Trap one side', 'Hug the arm to your chest and step your foot over theirs.'),
    k(320, 80, { ...upB[0], hip: [.0, .42, 0], neck: [.46, .2, 0], pf: [.2, 1, 0], lf: [-.3, .08, .3], rf: [-.3, .08, -.16], look: [0, .8, .7] }, { ...upB[1], hip: [.22, .62, .02], neck: [.5, .92, .06], cf: [.8, -.7, 0], lf: [-.16, .22, -.27], rf: [-.22, .1, .28], lh: [.95, .3, -.25] }, 'Bridge high', 'Explode off both feet. Their weight goes over your head.', { e: 'snap' }),
    k(330, 40, spinX({ ...upB[0], hip: [.02, .3, 0], neck: [.48, .2, 0], lh: [.36, .4, .06], rh: [.36, .4, -.06] }, 95, .3, .1), spinX({ ...upB[1], hip: [.12, .56, 0], neck: [.42, .72, 0], cf: [.5, -.9, 0], rh: [.4, .34, .1], lh: [.6, .3, -.2] }, 95, .3, .1), 'Roll over the shoulder', 'Turn toward the trapped side. They have no post.'),
    k(360, 950, move({ ...GT, lh: ['o.rs', -.08, .1, .02], rh: ['o.ls', -.08, .1, -.02] }, .1, .25), move({ ...GB, lh: ['o.rw', .05, .04, .02], rh: ['o.lw', .05, .04, -.02] }, .1, .25), 'You are on top', 'You land in their guard with posture. Hit, pass or stand.')]);
  T('elbowescape', { n: 'Elbow-knee escape', aka: 'Shrimping', p: 'escape', d: 'bjj', lv: 1, from: 'mount', to: 'guard', cam: [24, 22], bottom: true,
    sum: 'Turn on your side, frame, slide your hips away and bring a knee through the gap. The hip escape is the most repeated movement in ground fighting.',
    good: ['Get on your side before you move', 'Frame on the hip with a straight wrist, elbow on the mat', 'Move your hips, not theirs', 'Chain it with the bridge: one fails, the other opens'],
    bad: ['Pushing at the chest with straight arms', 'Trying it flat on your back', 'Stopping at half guard with no underhook'],
    ctr: [['armtriangle', 'An elbow that floats up gets trapped.'], ['back', 'Turning away too far exposes the back.']], next: ['guard', 'standup', 'half'] }, [
    k(0, 600, MB, MT, 'Frame', 'Forearm across their hip, other hand on the same knee.'),
    k(480, 380, { ...LIE, hip: [-.02, .18, -.08], neck: [.46, .16, .06], pf: [0, .5, 1], cf: [0, .8, .7], look: [-.5, .5, .8], lh: ['o.rk', 0, .08, 0], rh: ['o.rhip', .04, .02, .06], lf: [-.44, .1, .1], rf: [-.36, .08, -.2], lk: [-.1, .2, 1], rk: [-.2, 1, .1] }, { ...MT, hip: [.1, .37, .04], neck: [.28, .82, .02] }, 'Turn to your side', 'Flat hips cannot move. On your side, they can.'),
    k(480, 380, { ...LIE, hip: [.06, .15, -.24], neck: [.46, .16, .06], pf: [-.3, .5, 1], cf: [-.1, .8, .6], look: [-.5, .5, .7], lh: ['o.rk', 0, .1, 0], rh: ['o.belly', .02, 0, 0], lf: [-.3, .16, .02], rf: [-.38, .08, -.42], lk: [.1, .4, 1], rk: [-.3, 1, 0] }, { ...MT, hip: [-.04, .38, .1], neck: [.18, .82, .06], lf: [-.42, .07, -.16], rf: [-.36, .07, .36], lh: [.42, .1, -.3], rh: ['o.chest', 0, .1, .1] }, 'Shrimp the hips out', 'Push off the foot and slide your hips away from them. A gap opens.', { e: 'out' }),
    k(380, 0, { ...OPEN, hip: [.2, .15, -.04], lh: ['o.rw', .05, .04, .02], rh: ['o.lw', .05, .04, -.02] }, { ...GT, hip: [-.26, .42, .02], neck: [.02, .84, .02], lh: [.3, .5, -.16], rh: [.3, .5, .16] }),
    k(320, 1000, GB, GT, 'Knee through, guard back', 'The bottom knee slides in, the leg wraps and the guard closes.')]);

  /* ==================== SAMBO ==================== */
  const legB = { ...LIE, hip: [.2, .14, 0], neck: [.64, .3, 0], look: [-.9, .5, 0], hu: [.6, 1, 0], rf: [-.2, .08, -.3], rk: [-.2, 1, -.4], lh: [.7, .06, .4], rh: [.66, .06, -.4], le: [.3, 0, 1], re: [.3, 0, -1] };
  T('anklelock', { n: 'Straight ankle lock', aka: 'Achilles lock', p: 'submission', d: 'sambo', lv: 2, from: 'guard', to: 'finish', cam: [30, 18],
    sum: 'Trap the foot under your armpit and arch. Sambo made leg attacks a first option, and this is the one every beginner may safely learn.',
    good: ['Wrist bone on the Achilles, just above the heel', 'Knees pinch their thigh', 'A foot on the hip stops them standing into you', 'Arch back and look behind you'],
    bad: ['Holding the calf, which does nothing', 'Lying flat with no leg control', 'Ignoring their free leg'],
    note: 'Twisting the heel turns this into a heel hook, which damages the knee before it hurts. Leave that for supervised, experienced training.',
    ctr: [['gnp', 'They stand over you, hide the foot and punch.'], ['mount', 'Pushing your foot off the hip lets them climb up.']], next: ['kneebar', 'standup'] }, [
    k(0, 550, { ...GT, hip: [-.34, .5, .06], neck: [-.1, .92, .04], rh: ['o.lcalf', -.02, .06, .04], lh: ['o.rk', 0, .08, 0] }, { ...legB, lf: [-.3, .3, .24], lk: [0, 1, .3] }, 'Catch the foot', 'As you open the guard, clamp a leg under your arm.'),
    k(480, 450, { hip: [-.46, .13, .1], neck: [-.6, .59, .06], pf: [1, .2, 0], cf: [1, -.1, 0], look: [1, -.3, 0], rf: [.12, .24, -.02], lf: [.2, .18, -.14], rk: [.1, .6, 1], lk: [.1, 1, -.5], rh: ['s.lw', .02, -.02, .02], lh: ['o.la', .04, -.1, -.04], re: [-.5, -.5, 1], le: [0, -.5, -1] }, { ...legB, lf: ['o.rs', .02, -.14, .1], lk: [0, 1, .2] }, 'Sit and pinch', 'Sit down close. Your knees squeeze their thigh, one foot on the hip.', { e: 'fall' }),
    k(550, 1200, { hip: [-.44, .22, .1], neck: [-.86, .36, .12], pf: [.8, .7, 0], cf: [.6, 1, 0], look: [-.1, 1, .1], hu: [-1, .1, 0], rf: [.12, .24, -.02], lf: [.22, .18, -.14], rk: [.1, .6, 1], lk: [.1, 1, -.5], rh: ['s.lw', .02, -.02, .02], lh: ['o.la', .02, -.09, -.04], re: [-.3, -.8, 1], le: [0, -.8, -1] }, { ...legB, neck: [.62, .36, 0], lf: ['o.rs', .04, -.04, .1], lk: [0, 1, .2] }, 'Arch', 'Hips forward, shoulders back. The foot bends away over your wrist.', { hit: 'b.la' })]);
  T('kneebar', { n: 'Kneebar', p: 'submission', d: 'sambo', lv: 3, from: 'half', to: 'finish', cam: [172, 26],
    sum: 'An armbar for the leg. Hug the shin to your chest and push the hips through the knee.',
    good: ['Hips above their kneecap, never below it', 'Hug the heel to your ear', 'Squeeze your knees round the thigh', 'Triangle the feet to stop them turning'],
    bad: ['Extending with your hips under the knee joint', 'Facing the wrong way and losing track of the free leg', 'Jerking the finish'],
    note: 'Knee ligaments do not warn you. Move slowly and tap as soon as the leg is straight.',
    ctr: [['back', 'They sit up and follow your back as you turn.'], ['gnp', 'A free top leg lets them hammer.']], next: ['anklelock', 'back'] }, [
    k(0, 600, { ...HFT, neck: [.3, .66, 0], hip: [-.06, .42, 0], cf: [.6, -.8, 0], lh: ['o.chest', 0, .08, -.06], rh: ['o.lk', .02, .06, .02] }, HFB, 'Start in half guard', 'Their legs hold one of yours, so one of theirs is yours.'),
    k(500, 320, { hip: [-.04, .42, .06], neck: [-.32, .74, .12], pf: [-.8, -.2, -.6], cf: [-.8, -.4, -.5], look: [-1, -.4, -.2], lf: [.2, .1, .34], rf: [.12, .1, -.34], lk: [.2, .3, 1], rk: [-.2, .3, -1], lh: ['o.la', .06, .05, .07], rh: ['o.la', .04, .07, -.05] }, { ...legB, lf: [-.36, .38, .1], lk: [0, 1, .2], neck: [.66, .22, 0], hip: [.2, .14, 0] }, 'Turn to face the foot', 'Knee slides through as you spin and hug the shin.'),
    k(500, 400, { hip: [-.06, .24, .24], neck: [-.52, .26, .28], pf: [0, .1, -1], cf: [0, .1, -1], look: [-.2, 0, -1], hu: [-1, .1, 0], lf: [.24, .14, -.14], rf: [.2, .34, -.16], lk: [.5, -.2, -1], rk: [.5, .7, -.8], lh: ['o.la', .05, -.05, -.05], rh: ['o.la', .03, .05, -.03], le: [0, -1, -.3], re: [0, 1, -.3] }, { ...legB, lf: ['o.ls', -.06, .16, -.16], lk: [0, 1, .1], hip: [.24, .14, 0], neck: [.7, .24, 0] }, 'Fall to the side', 'Thighs clamp above the knee. The foot sits by your ear.', { e: 'fall' }),
    k(600, 1100, { hip: [-.06, .24, .2], neck: [-.5, .28, .36], pf: [.1, .1, -1], cf: [-.2, .1, -1], look: [-.2, .1, -1], hu: [-1, .1, .2], lf: [.24, .14, -.16], rf: [.2, .34, -.18], lk: [.5, -.2, -1], rk: [.5, .7, -.8], lh: ['o.la', .05, -.05, -.05], rh: ['o.la', .03, .05, -.03], le: [0, -1, -.3], re: [0, 1, -.3] }, { ...legB, lf: ['o.ls', -.06, .16, -.12], lk: [0, 1, .1], hip: [.24, .14, 0], neck: [.66, .36, 0] }, 'Hips through', 'Pull the heel, push the hips. The leg straightens and they tap.', { hit: 'b.lk' })]);

  /* ==================== CAGE CRAFT ==================== */
  T('gnp', { n: 'Ground and pound', p: 'strike', d: 'mma', lv: 1, from: 'mount', to: 'finish', cam: [24, 14],
    sum: 'Striking on the floor: posture, pin, punch. It belongs to no single art, and it is what makes MMA grappling different from grappling.',
    good: ['Posture first: power needs height', 'Pin a wrist, hit with the free hand', 'Mix punches with elbows as they cover', 'Let strikes open submissions, and the other way round'],
    bad: ['Swinging wildly and floating off the hips', 'Punching the mat or the top of the skull', 'Forgetting to breathe'],
    note: 'The back of the head and the spine are illegal targets.',
    ctr: [['upa', 'A posted arm gets trapped and rolled.'], ['elbowescape', 'Punching tall lightens your hips.'], ['triangle', 'From guard, one arm in and one out is a triangle.']], next: ['armbar', 'rnc', 'armtriangle'] }, [
    k(0, 550, MT, { ...MB, lh: [.56, .38, .12], rh: [.56, .38, -.12] }, 'Settle', 'Hips heavy, knees tight. Nothing starts until you are stable.'),
    k(380, 180, { ...MT, neck: [.16, .84, .0], cf: [.75, 0, .6], lh: ['o.rw', 0, .05, 0], rh: [.0, 1.04, .32], re: [-.6, .3, 1] }, { ...MB, lh: [.56, .38, .12], rh: [.56, .38, -.12] }, 'Pin and posture', 'One hand clears their guard, the other loads from the shoulder.'),
    k(170, 260, { ...MT, neck: [.3, .74, 0], cf: [.7, -.5, -.5], lh: ['o.rw', 0, .05, 0], rh: ['o.face', -.02, .04, .02], re: [-.4, .6, 1] }, { ...MB, look: [-.1, 1, -.5], lh: [.62, .32, .2], rh: [.52, .34, -.16] }, 'Drop the punch', 'Straight down with your weight behind it.', { e: 'snap', hit: 'b.face' }),
    k(280, 100, { ...MT, neck: [.18, .84, 0], cf: [.75, 0, -.6], rh: ['o.lw', 0, .05, 0], lh: [.0, 1.04, -.32], le: [-.6, .3, -1] }, { ...MB, lh: [.56, .38, .12], rh: [.56, .38, -.12] }, 'Switch hands', 'As they cover one side, the other opens.'),
    k(170, 450, { ...MT, neck: [.3, .74, 0], cf: [.7, -.5, .5], rh: ['o.lw', 0, .05, 0], lh: ['o.face', -.02, .04, -.02], le: [-.4, .6, -1] }, { ...MB, look: [-.1, 1, .5], lh: [.52, .34, .16], rh: [.62, .32, -.2] }, 'Again', 'Steady, accurate shots win stoppages. Wild ones win reversals.', { e: 'snap', hit: 'b.face' }),
    k(420, 400, MT, { ...MB, lh: [.56, .38, .12], rh: [.56, .38, -.12] })]);
  T('standup', { n: 'Technical stand-up', p: 'escape', d: 'mma', lv: 1, from: 'guard', to: 'stance', cam: [22, 10], bottom: true,
    sum: 'Get off the floor without giving up your back or eating a kick. If you learn one ground skill first, make it this one.',
    good: ['Post the hand behind you, opposite foot planted', 'Other hand guards your face the whole way', 'Lift the hips and thread the leg back under', 'Land in stance, already moving away'],
    bad: ['Standing by pushing off both knees', 'Looking at the floor', 'Turning your back'],
    ctr: [['double', 'They shoot as you rise.'], ['knee', 'A slow rise with a low head invites a strike.']], next: ['stance', 'jab', 'teep'] }, [
    k(0, 650, A(-.6, { hip: [.0, .13, 0], neck: [-.2, .56, 0], pf: [1, .3, .2], cf: [1, .1, .3], lf: [.42, .08, -.16], rf: [.52, .3, .12], lk: [.3, 1, -.2], rk: [.4, 1, .2], lt: [1, 0, 0], rt: [.2, 1, 0], lh: [.12, .74, -.06], rh: [-.34, .06, .22], re: [-1, 0, .4] }), B(.7, { hip: [0, .8, 0], neck: [.12, 1.23, 0], look: [1, -.6, 0] }), 'Sit up and guard', 'One hand posts behind, the other guards. The opposite foot stays planted and the free foot keeps them away.'),
    k(280, 250, A(-.6, { hip: [.02, .24, 0], neck: [-.26, .62, 0], pf: [1, .3, .2], cf: [1, .1, .3], lf: [.34, .08, -.16], rf: ['o.lk', -.05, .02, 0], lk: [.3, 1, -.2], rk: [.4, 1, .2], lt: [1, 0, 0], rt: [.1, 1, 0], lh: [.1, .8, -.06], rh: [-.36, .06, .22], re: [-1, 0, .4] }), B(.74, { hip: [-.06, .84, 0], neck: [.1, 1.27, 0], look: [1, -.6, 0], lk: [1, 0, 0] }), 'Kick to make space', 'Push off the knee or thigh. They step back; that is your cue.', { e: 'snap', hit: 'b.lk' }),
    k(420, 160, A(-.62, { hip: [-.04, .46, 0], neck: [-.1, .9, .06], pf: [1, 0, .5], cf: [1, -.2, .5], lf: [.3, .08, -.1], lk: [.7, .8, -.3], rf: [-.2, .16, .12], rk: [1, -.2, .4], rt: [1, 0, .2], lh: [.28, 1.02, -.08], rh: [-.36, .06, .3], re: [-.6, 0, 1] }), B(.95), 'Thread the leg back', 'Weight on one hand and one foot. The leg that kicked swings under you to the rear.'),
    k(420, 900, A(-.75), B(.75), 'Stand in stance', 'Hand comes off last. You are up, facing them, guard set.')]);
  T('wallwalk', { n: 'Wall walk', p: 'escape', d: 'mma', lv: 2, from: 'turtle', to: 'overunder', cam: [34, 12], fence: -.78, bottom: true,
    sum: 'Use the cage to climb back to your feet. Modern MMA is full of takedowns that never become top control because of this skill.',
    good: ['Get your back or shoulder to the fence quickly', 'Underhook on one side, wrist control on the other', 'Feet under you before you push', 'Turn to face them as soon as you are up'],
    bad: ['Sitting flat with your legs out', 'Turning belly to the fence and giving up your back', 'Grabbing the fence, which is a foul'],
    ctr: [['double', 'They drag your hips back off the wall.'], ['back', 'Turning away gives them the hooks.']], next: ['overunder', 'clinch', 'elbow'] }, [
    k(0, 700, { ...at(-.55, 0, 0, { hip: [0, .13, 0], neck: [-.06, .6, 0], pf: [1, .3, 0], cf: [1, .1, 0], look: [1, -.3, 0], lf: [.62, .08, -.2], rf: [.62, .08, .2], lk: [0, 1, -.3], rk: [0, 1, .3], lh: ['o.rs', 0, .06, 0], rh: ['o.ls', 0, .06, .02] }) }, turn({ ...GT, hip: [-.42, .4, 0], neck: [.02, .56, .04], cf: [.6, -1, 0], look: [1, -.5, .3], hu: [1, .3, 0], lh: ['o.rhip', 0, .02, -.12], rh: ['o.lhip', 0, .02, .12], lf: [-.72, .07, -.17], rf: [-.72, .07, .17] }), 'Back to the wall', 'Scoot until the fence holds you upright. It does half the work.'),
    k(480, 420, { ...at(-.55, 0, 0, { hip: [0, .2, 0], neck: [-.06, .67, 0], pf: [1, .3, 0], cf: [1, .1, 0], look: [1, -.3, 0], lf: [.3, .08, -.22], rf: [.32, .08, .22], lk: [.3, 1, -.4], rk: [.3, 1, .4], rh: ['o.back', 0, .02, 0], lh: ['o.rw', 0, .04, -.02], re: [0, -.4, 1] }) }, turn({ ...GT, hip: [-.42, .44, 0], neck: [-.02, .68, .06], cf: [.7, -.9, 0], look: [1, -.4, .3], hu: [.8, .7, 0], lh: ['o.rhip', 0, .06, -.12], rh: ['o.lhip', 0, .06, .12], lf: [-.72, .07, -.17], rf: [-.72, .07, .17] }), 'Underhook and feet under', 'Dig an arm under theirs and pull your heels to your hips.'),
    k(600, 300, { ...at(-.55, 0, 0, { hip: [0, .6, 0], neck: [-.02, 1.08, 0], pf: [1, 0, 0], cf: [1, 0, 0], look: [1, -.3, 0], lf: [.24, .08, -.2], rf: [.24, .08, .2], lk: [1, .3, -.3], rk: [1, .3, .3], rh: ['o.back', 0, .02, 0], lh: ['o.rs', 0, .04, 0], re: [0, -.2, 1] }) }, turn({ ...GT, hip: [-.3, .62, 0], neck: [.06, .96, .08], cf: [.8, -.6, 0], look: [.8, -.2, .6], hu: [.4, 1, 0], lh: ['o.small', -.02, 0, .04], rh: ['o.small', -.02, 0, -.04], lf: [-.3, .08, -.2], rf: [-.72, .1, .17], lk: [1, .2, -.2], rk: [1, -.8, .2] }), 'Slide up', 'Push your back into the fence and walk your hips up it.'),
    k(500, 950, move(ouA, -.3), move(ouB, -.28), 'Square up', 'You are standing with an underhook. Turn them onto the fence and it is your turn.')]);

  const byId = Object.fromEntries(M.map(m => [m.id, m])); M.forEach(m => Rig.timing(m));

  const STYLES = [
    { id: 'boxing', n: 'Boxing', show: 'cross', range: 'Punching range', line: 'Hands, head movement and footwork.', wins: 'Fast damage with the least energy, and the best defence for the head.', needs: 'A sprawl and a check. A pure boxing stance is heavy on the lead leg and low on takedown defence.' },
    { id: 'muaythai', n: 'Muay Thai', show: 'highkick', range: 'Kicking range to clinch', line: 'Fists, elbows, knees and shins.', wins: 'Weapons at every standing distance, and control of the clinch.', needs: 'A lower stance. Standing tall with a square guard is easy to shoot on.' },
    { id: 'karate', n: 'Karate and taekwondo', show: 'backkick', range: 'Long range', line: 'Distance, timing and spinning attacks.', wins: 'Hits from outside the other person’s reach, from angles they rarely train against.', needs: 'Tight boxing for when the distance closes, and care with low hands.' },
    { id: 'wrestling', n: 'Wrestling', show: 'double', range: 'Shot to mat', line: 'Takedowns, scrambles and cage pressure.', wins: 'Decides where the fight happens. Freestyle brings the shots, Greco-Roman the body locks.', needs: 'Submission awareness: a good shot with a low head is a gift to a guillotine.' },
    { id: 'judo', n: 'Judo', show: 'hipthrow', range: 'Clinch', line: 'Throws and trips from close contact.', wins: 'Uses their pressure against them and usually lands past the legs, in side control.', needs: 'New grips. With no jacket, underhooks and head ties replace sleeve and lapel.' },
    { id: 'bjj', n: 'Brazilian jiu-jitsu', show: 'triangle', range: 'Ground', line: 'Positions, passes, chokes and joint locks.', wins: 'Ends fights from top or bottom and keeps you calm when you are losing.', needs: 'A way to get the fight down, and guard work that accounts for punches.' },
    { id: 'sambo', n: 'Sambo', show: 'anklelock', range: 'Clinch and legs', line: 'Throws into leg attacks, with strikes in combat sambo.', wins: 'Joins striking, throwing and submissions in one flow, and attacks legs others ignore.', needs: 'Care for position: a missed leg lock often ends with you underneath.' },
    { id: 'mma', n: 'Cage craft', show: 'gnp', range: 'Everywhere', line: 'What only exists when the rules allow everything.', wins: 'The seams between arts: hitting on the ground, standing up, using the fence.', needs: 'All of the above. This is the glue, not a substitute.' }];
  const PHASES = { position: 'Positions', strike: 'Strikes', takedown: 'Takedowns', control: 'Passes', submission: 'Submissions', defence: 'Defence', escape: 'Escapes' };
  const PATH = [
    { n: 'Stand and hit', w: 'Weeks 1–2', ids: ['stance', 'jab', 'cross', 'lowkick', 'check'] },
    { n: 'Stay on your feet', w: 'Weeks 3–4', ids: ['sprawl', 'overunder', 'standup', 'wallwalk'] },
    { n: 'Take them down', w: 'Weeks 5–6', ids: ['double', 'single', 'ouchi', 'side', 'mount'] },
    { n: 'Survive underneath', w: 'Weeks 7–8', ids: ['guard', 'elbowescape', 'upa', 'hipbump'] },
    { n: 'Finish', w: 'Weeks 9–10', ids: ['gnp', 'back', 'rnc', 'armbar', 'guillotine'] }];
  return { MOVES: byId, STYLES, PATH, PHASES };
})();
