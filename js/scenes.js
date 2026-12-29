/* Decisions and puzzles. A scene stops a move part way and asks what comes next.
   show: the move, at: the step it stops on, who: whose decision ('a' red, 'b' blue). Each choice is
   [text, move to play, how good 0-3, what happens, [gain, risk, effort] from 1 to 5] */
const SCENES = [
{ id: 'jab-back', t: 'Your jab brought both of their hands up in front of their face.', show: 'jab', at: 1, who: 'a', c: [
  ['Cross down the middle', 'cross', 1, 'It hits gloves. Hands that are held together in front are where the cross was going. It does keep them covering, so as the first half of something it is fine.', [2, 2, 2]],
  ['Drop and hit the body', 'bodyhook', 3, 'Hands that went up took the elbows with them. The ribs are open and they cannot see you go down behind their own gloves.', [4, 3, 2]],
  ['Head kick', 'highkick', 0, 'Their hands are already there. You are on one leg, close in, and have shown them your best kick for nothing.', [1, 5, 4]],
  ['Shoot for both legs', 'double', 2, 'A good idea. Covered eyes do not see a level change. You need to be a little closer than your jab left you.', [4, 3, 4]]] },
{ id: 'shot-coming', t: 'You are red. Blue has just dropped their level a step away from you.', show: 'sprawl', at: 1, who: 'a', c: [
  ['Throw the hips back', 'sprawl', 3, 'Your hips are what they came for, and you have taken them away. You also land on top with a head to hold.', [4, 1, 3]],
  ['Knee straight up the middle', 'knee', 1, 'If you time it to the hundredth, it ends the fight. If not, you are on one leg with someone holding the other.', [5, 5, 3]],
  ['Step back with the hands up', 'stance', 2, 'Right against a fake and too little against a real shot. It costs nothing, so it is a good first answer when you are not sure.', [2, 2, 1]],
  ['Grab the neck and sit down', 'guillotine', 1, 'It is there if the head is low. But you gave them the takedown to try it, and most of these fail.', [4, 5, 4]]] },
{ id: 'stuffed', t: 'You shot, they sprawled. Their chest is on the back of your head.', show: 'sprawl', at: 2, who: 'b', c: [
  ['Keep driving forward', 'double', 0, 'You are pushing with your neck against their whole weight. This is how to be tired and still be there.', [1, 4, 5]],
  ['Come up on one leg', 'single', 3, 'One of the two legs is always nearer. Change to it, get your head up on the inside and stand.', [4, 3, 3]],
  ['Lie flat and wait', 'turtle', 0, 'They will go round to your back. You have about two seconds.', [1, 5, 1]],
  ['Let go and stand up', 'standup', 2, 'Often the grown-up choice. You lose nothing and the round starts again. Guard your face on the way.', [2, 2, 2]]] },
{ id: 'mounted-post', t: 'You are under mount. They lean forward and put a hand by your head.', show: 'upa', at: 1, who: 'a', c: [
  ['Trap the arm and roll', 'upa', 3, 'Their weight is high and one post is within reach. Hold it, trap the foot on that side and go over that shoulder.', [5, 2, 3]],
  ['Shrimp for the knee', 'elbowescape', 2, 'It works best when they sit back. Leaning forward they are light on the hips, so there is some room.', [3, 2, 3]],
  ['Push their chest away', 'armbar', 0, 'Two straight arms in front of someone in mount. That is what they were waiting for.', [1, 5, 4]],
  ['Turn onto your stomach', 'back', 0, 'You get away from the punches in front and give them your back. It is worse.', [1, 5, 2]]] },
{ id: 'guard-posture', t: 'You are on your back with the guard closed. They sit up straight to punch.', show: 'hipbump', at: 0, who: 'a', c: [
  ['Sit up into them', 'hipbump', 3, 'Upright, their balance point is high and nothing is behind them. Follow them up and bump.', [5, 2, 3]],
  ['Pull the head back down', 'guard', 2, 'Safe and never wrong. It only puts you back where you were, but nobody hit you.', [2, 1, 2]],
  ['Reach for a kimura', 'kimura', 1, 'There is no hand on the mat. It comes after the bump, when they post to save themselves.', [3, 3, 3]],
  ['Lie flat and cover', 'gnp', 0, 'Covering is what you do when there is nothing else. There is something else.', [1, 5, 1]]] },
{ id: 'low-kicked', t: 'You are blue. Red’s hip has just turned to kick your front leg.', show: 'check', at: 0, who: 'b', c: [
  ['Lift the shin and turn it out', 'check', 3, 'It meets bone, and red has to think about the next one. Put the foot down punching.', [4, 2, 2]],
  ['Fire the cross', 'cross', 2, 'A straight line beats a round one when you start together. You may eat some of the kick, but they are on one leg when it lands.', [4, 3, 2]],
  ['Take it and stay', 'lowkick', 0, 'One is only sore. Ten is a leg that does not step.', [1, 4, 1]],
  ['Jump back', 'stance', 1, 'No harm done and nothing learned. They can throw it again for free.', [1, 1, 2]]] },
{ id: 'clinch-tie', t: 'Over-under. You have just won the second underhook.', show: 'bodylock', at: 0, who: 'a', c: [
  ['Lock the hands and bring the hips in', 'bodylock', 3, 'Two underhooks and hips together. You decide where both of you go.', [5, 2, 3]],
  ['Turn for the hip throw', 'hipthrow', 1, 'You had the inside, and now you have turned your back. Good when they push into you; they are not pushing.', [4, 4, 4]],
  ['Knee to the body', 'knee', 1, 'It will land, and you have given up a foot while holding someone who wants to trip you.', [2, 3, 2]],
  ['Let go and punch', 'hook', 1, 'You did the hard part and gave it back.', [2, 3, 2]]] },
{ id: 'mount-elbows', t: 'You are in mount. They are hugging their own elbows tight to their ribs.', show: 'mount', at: 0, who: 'a', c: [
  ['Hit, and wait for the arms to move', 'gnp', 3, 'Elbows cannot cover the ribs and the face. Punches make them choose, and either choice opens something.', [4, 2, 3]],
  ['Pull an arm free for the armbar', 'armbar', 0, 'You are pulling against their strongest position with your weight coming off. They bridge as you turn.', [3, 5, 4]],
  ['Climb the knees higher', 'mount', 2, 'It slowly levers the elbows up and makes their bridge useless. It is quiet and it works.', [3, 1, 2]],
  ['Go for the arm triangle', 'armtriangle', 1, 'No arm has crossed yet. You would have to push it yourself.', [3, 3, 3]]] },
{ id: 'back-hands', t: 'You have the back. They are holding your choking wrist with both hands.', show: 'rnc', at: 0, who: 'a', c: [
  ['Take one hand away first', 'rnc', 3, 'It is a hand fight before it is a choke. Pin one of their hands and you have two against one.', [5, 1, 2]],
  ['Pull harder', 'back', 1, 'Two hands against one, in the strongest place they have. You will be tired first.', [2, 2, 5]],
  ['Switch to the armbar', 'armbar', 2, 'Both of their hands are far from their chest, so it is on. If it fails you may lose the back.', [4, 4, 3]],
  ['Punch the side of the head', 'gnp', 2, 'Legal to the side and not to the back of the head. They let go to cover, and there is your neck.', [3, 1, 2]]] },
{ id: 'pressing-opponent', t: 'You are red. Blue keeps walking you down with hands high.', show: 'teep', at: 0, who: 'a', c: [
  ['Teep to the belt', 'teep', 3, 'High hands and a walking body. The foot lands before they are in punching range, and they start again.', [3, 2, 2]],
  ['Back straight up', 'stance', 0, 'There is a fence behind you. They know where it is.', [1, 4, 1]],
  ['Change level and shoot', 'double', 3, 'They are walking onto you with their hands nowhere near their hips. This is the other good answer.', [5, 3, 4]],
  ['Trade hooks', 'hook', 1, 'You are both square and in range. It is a coin toss, and they wanted it.', [3, 5, 3]]] },
{ id: 'half-top', t: 'You are on top in half guard. They have got the underhook and are turning to their side.', show: 'half', at: 0, who: 'a', c: [
  ['Crossface and put them flat', 'half', 3, 'The underhook only works on their side. Flat on their back, it is just an arm.', [4, 1, 3]],
  ['Rip the knee out', 'kneeslice', 1, 'They come up under your arm as the knee leaves. You passed the legs and lost the person.', [2, 4, 4]],
  ['Stand up', 'standup', 2, 'You give up the position and keep your back. In a cage this is often fine.', [2, 2, 2]],
  ['Hold the head and squeeze', 'guillotine', 0, 'From on top with your leg caught there is no finish here, and they still have the underhook.', [1, 3, 5]]] },
{ id: 'fence-down', t: 'You are red, sitting against the fence. Blue is holding both of your legs.', show: 'wallwalk', at: 0, who: 'a', c: [
  ['Underhook, feet in, walk up', 'wallwalk', 3, 'The wall holds you up, so your legs only have to push. The underhook stops them following your hips.', [4, 2, 3]],
  ['Wrap the neck', 'guillotine', 1, 'Tempting. With your back on the wall you have no room to lean back, and your legs are held.', [3, 4, 4]],
  ['Push the head down', 'turtle', 1, 'It buys a second. Use it to get your feet under you and then do something else.', [2, 2, 3]],
  ['Lie down and close the guard', 'guard', 1, 'You had half of a stand-up and gave it away.', [1, 3, 1]]] },
{ id: 'head-low-boxer', t: 'You are red. Blue leans forward and covers up whenever you punch.', show: 'uppercut', at: 0, who: 'a', c: [
  ['Uppercut through the middle', 'uppercut', 3, 'Closed elbows and a low head leave one open lane, and it runs straight up.', [5, 3, 2]],
  ['Take the head in a clinch', 'clinch', 3, 'The head is already where you want it. Put your hands behind it and use your knees.', [4, 2, 2]],
  ['Another cross', 'cross', 1, 'On top of the skull. That is how hands get broken.', [1, 3, 2]],
  ['Snap the head down', 'snapdown', 2, 'They are leaning, so half of the work is done. You need a grip first.', [4, 2, 2]]] }
];
