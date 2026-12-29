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
  ['Snap the head down', 'snapdown', 2, 'They are leaning, so half of the work is done. You need a grip first.', [4, 2, 2]]] },
{ id: 'slipped-jab', t: 'You are red. You have just slipped outside blue’s jab, and their arm is still out.', show: 'slip', at: 1, who: 'a', c: [
  ['Cross over the top of the arm', 'cross', 3, 'Their arm is out, so nothing covers that side of the chin. Your slip has already loaded the hip for it.', [5, 2, 2]],
  ['Hook the body', 'bodyhook', 2, 'The ribs under a straight arm are open. It takes a little longer than the cross, so go at once.', [4, 2, 2]],
  ['Shoot for both legs', 'double', 2, 'You are outside their arm and already lower. A good answer if they always bring the jab back fast.', [4, 3, 4]],
  ['Stand up straight and look', 'stance', 0, 'You did the difficult half. The next punch is the cross, and your head has just come back to the middle.', [1, 4, 1]]] },
{ id: 'leg-in-hand', t: 'You are red. You have their leg off the mat and they are hopping.', show: 'single', at: 2, who: 'a', c: [
  ['Turn and pull the leg down', 'single', 3, 'They have one foot to stand on. Take the leg to where that foot is not, and there is nothing to step with.', [5, 2, 3]],
  ['Trip the leg they stand on', 'ouchi', 2, 'Also right, and best when they are good at hopping. You need them close to reach it.', [4, 3, 3]],
  ['Let go and throw the cross', 'cross', 1, 'It may land, since they are off balance. You paid for a takedown and took one punch.', [2, 2, 2]],
  ['Hug the leg and rest', 'headlock', 0, 'Your hands are busy and your face is free. They will hit it, or wrap your neck.', [1, 4, 2]]] },
{ id: 'on-one-leg', t: 'You are blue. Red is holding one of your legs up.', show: 'single', at: 2, who: 'b', c: [
  ['Drive the hip down and push their head away', 'sprawl', 3, 'The head on your ribs is what steers you. Move it, make the leg heavy, and the foot goes back to the mat.', [4, 2, 4]],
  ['Hop to the fence', 'wallwalk', 2, 'A wall does the work of the missing leg. You are still caught, but you will not fall over.', [3, 2, 3]],
  ['Wrap the neck and sit', 'guillotine', 1, 'Only if their head is outside and low. Otherwise you have taken yourself down.', [4, 4, 3]],
  ['Pull the leg back hard', 'stance', 0, 'Two arms are stronger than one leg, and pulling brings your weight over them.', [1, 4, 5]]] },
{ id: 'over-turtle', t: 'You are red. They have curled up on their hands and knees.', show: 'turtle', at: 0, who: 'a', c: [
  ['Get the hooks in and take the back', 'turtle', 3, 'Stay heavy on the hips, seatbelt first, then one foot at a time. This is the best position in the sport.', [5, 2, 3]],
  ['Punch round the arms', 'gnp', 2, 'The side of the head is legal and the back of it is not. It also opens the elbows for your hooks.', [3, 1, 3]],
  ['Move to the front and hold the head', 'headlock', 2, 'Safe, and the neck is close. They can still sit back to guard or stand up.', [3, 2, 2]],
  ['Fall back for an armbar', 'armbar', 0, 'The arms are folded under them. You would give up the top for something that is not there.', [2, 5, 4]]] },
{ id: 'under-side', t: 'You are blue. Red is chest to chest across you in side control.', show: 'side', at: 0, who: 'b', c: [
  ['Frame, turn on your side, bring the knee in', 'elbowescape', 3, 'Your arms hold the space and your hips use it. A knee in between them and you is a guard again.', [4, 1, 3]],
  ['Bridge and turn to your knees', 'turtle', 2, 'You are off your back, which is something. Keep going, because staying there gives up your back.', [3, 3, 4]],
  ['Bridge to roll them over', 'upa', 1, 'They are lying across you with their legs wide. Use the bridge to make space, not to turn them.', [2, 2, 5]],
  ['Hug them tight', 'headlock', 0, 'You are holding them exactly where they wanted to be, and your arms are away from your ribs.', [1, 4, 3]]] },
{ id: 'arm-over-face', t: 'You are in mount. You have pushed one of their arms across their own face.', show: 'armtriangle', at: 0, who: 'a', c: [
  ['Put your head down beside the arm', 'armtriangle', 3, 'Your head keeps the arm there while your hands go round the neck. Now their own shoulder does half of the choke.', [5, 1, 3]],
  ['Let them turn, and take the back', 'back', 2, 'With the arm across, they can only turn away from you. If they go, go with them.', [4, 2, 2]],
  ['Spin for the armbar', 'armbar', 1, 'It is a bent arm held to their own face. You leave mount to look for a straight one.', [3, 4, 4]],
  ['Sit up and punch', 'gnp', 1, 'The arm comes straight back. It is still mount, so nothing is lost except the chance.', [2, 1, 2]]] },
{ id: 'leg-over-shoulder', t: 'You are blue. Red has thrown a leg over your shoulder, and one of your arms is in with your head.', show: 'triangle', at: 1, who: 'b', c: [
  ['Sit up tall and pull the elbow back', 'guard', 3, 'The feet are not locked yet. A straight back and an elbow at your own hip leave nothing to squeeze.', [4, 1, 2]],
  ['Stack them on their neck', 'kneeslice', 2, 'Walk in and fold them, and they cannot turn to the side they need. It costs more once the feet are locked.', [3, 3, 4]],
  ['Punch with the free hand', 'gnp', 1, 'Each punch brings your head lower, and that is where they are pulling it.', [2, 4, 3]],
  ['Put your head down and wait', 'triangle', 0, 'They get the angle, they lock the feet, and you have a few seconds.', [1, 5, 1]]] },
{ id: 'neck-wrapped', t: 'You are blue. You shot, red wrapped your neck, and now red is sitting down to guard.', show: 'guillotine', at: 3, who: 'b', c: [
  ['Hold the choking wrist and go round to the other side of your head', 'side', 3, 'On that side they cannot close the arm on your neck, and your shoulder presses on theirs. It ends in side control.', [5, 2, 3]],
  ['Peel the hand with both of yours', 'rnc', 2, 'It keeps you breathing, which comes first. You still have to move your body to get out.', [3, 2, 3]],
  ['Pull your head straight out', 'headlock', 0, 'The chin catches on the forearm, and pulling tightens it. This is what they are leaning back for.', [1, 5, 4]],
  ['Pick them up and drop them', 'double', 1, 'Allowed under the Unified Rules, since you are the one being choked. It is slow, and you are being choked while you do it.', [3, 5, 5]]] },
{ id: 'front-headlock', t: 'You are red. They are on their knees and you are on top of their head.', show: 'headlock', at: 0, who: 'a', c: [
  ['Circle round and take the back', 'back', 3, 'The head stays heavy while your feet walk. They cannot turn as fast as you can go round.', [5, 1, 3]],
  ['Knee them in the head', 'knee', 0, 'They are on their knees, so it is a foul. You can lose a point or the fight.', [1, 5, 2]],
  ['Go for the guillotine', 'guillotine', 2, 'The neck is right there. If it fails while you are on your back, you have swapped places.', [4, 4, 3]],
  ['Let go and step back', 'stance', 1, 'Safe, and good if you want to box. You were winning here.', [1, 1, 1]]] },
{ id: 'inside-guard', t: 'You are blue. You are on top, but red’s legs are locked round your waist.', show: 'guard', at: 0, who: 'b', c: [
  ['Sit up, open the legs, then cut a knee through', 'kneeslice', 3, 'You cannot pass locked feet. Posture opens them, and the knee goes through before they lock again.', [5, 2, 4]],
  ['Sit up and punch', 'gnp', 2, 'With a straight back they cannot reach you. It often opens the legs for you.', [3, 2, 3]],
  ['Put both hands on the mat and lean in', 'kimura', 0, 'A hand on the mat is a wrist to catch. This is how the kimura begins.', [1, 5, 1]],
  ['Fall back on a foot', 'anklelock', 1, 'The feet are behind you and locked. You would give up the top to look for them.', [2, 4, 3]]] },
{ id: 'hands-come-down', t: 'You are red. After three low kicks, blue’s hand drops every time your hip turns.', show: 'lowkick', at: 1, who: 'a', c: [
  ['Same start, kick to the head', 'highkick', 3, 'You taught them what that hip means. Now the hip says the same thing and the foot goes somewhere else.', [5, 4, 4]],
  ['Another low kick', 'lowkick', 2, 'A hand is not a check, so it still hurts the leg. Keep the head kick for later.', [3, 2, 2]],
  ['Fake the kick and throw the overhand', 'overhand', 2, 'The dropped hand was guarding that side of the jaw. You need to be one step closer.', [4, 3, 3]],
  ['Spin with the backfist', 'backfist', 0, 'You turn your back to someone who is standing still and watching your hip.', [2, 5, 3]]] },
{ id: 'pulls-head-up', t: 'You are red. You have both hands behind their head, and they are pulling it straight up.', show: 'clinch', at: 1, who: 'a', c: [
  ['Let the head go up and elbow it', 'elbow', 3, 'All of their strength is going up, so nothing is guarding. You are at the right distance already.', [4, 2, 2]],
  ['Change level under them', 'double', 3, 'They are standing tall for you. Tall hips are the easiest to pick up.', [5, 3, 4]],
  ['Knee at once', 'knee', 1, 'The knee wants the head coming down to meet it. Going up, it only gets the belly and costs you a foot.', [2, 3, 3]],
  ['Hang on the neck', 'clinch', 0, 'Your arms against their back. The back is stronger and does not get tired first.', [1, 3, 5]]] },
{ id: 'straight-arms', t: 'You are in mount. They push on your chest with both arms.', show: 'armbar', at: 0, who: 'a', c: [
  ['Hug one arm and turn for the armbar', 'armbar', 3, 'They have straightened it for you. Weight on the chest first, then the leg over the head.', [5, 3, 3]],
  ['Knock the arms aside and punch', 'gnp', 2, 'Nothing guards the face while both hands are on you. You keep mount.', [3, 1, 2]],
  ['Lean back away from the push', 'hipbump', 0, 'Now your weight is off them. They sit up behind the push, and mount is gone.', [1, 5, 1]],
  ['Push one arm across the face', 'armtriangle', 2, 'A straight arm is easy to move sideways. Slower than the armbar and safer.', [4, 1, 3]]] },
{ id: 'standing-over', t: 'You are red, sitting on the mat. Blue is standing over you.', show: 'standup', at: 0, who: 'a', c: [
  ['One hand back, one hand up, stand in base', 'standup', 3, 'One leg keeps them off and the other goes back under you. You face them all the way up.', [5, 2, 2]],
  ['Kick at their front knee', 'teep', 2, 'It keeps them away, and that is worth having. It does not get you up unless you use the time.', [3, 2, 2]],
  ['Turn round and push up off the mat', 'turtle', 0, 'For one second you are on hands and knees with your back to them. That is all they need.', [2, 5, 3]],
  ['Lie back and wait in guard', 'guard', 1, 'They do not have to come in. They can kick your legs, or the referee stands you up.', [1, 3, 1]]] },
{ id: 'foot-caught', t: 'You are blue. Red has your foot under the armpit and is sitting back.', show: 'anklelock', at: 1, who: 'b', c: [
  ['Sit up and come forward on top of them', 'standup', 3, 'The lock needs them to lean back with your leg straight. Over your own foot, there is nothing to bend.', [4, 2, 3]],
  ['Pull their hands apart first', 'rnc', 2, 'It slows the arch. Then you still have to come up or free the knee.', [3, 2, 3]],
  ['Go for their foot too', 'anklelock', 1, 'Now it is a race, and they started first.', [3, 5, 3]],
  ['Wait until it hurts', 'kneebar', 0, 'Joints can go before the pain is bad. If you cannot move and it is on, tap.', [1, 5, 1]]] },
{ id: 'on-their-heels', t: 'You are red, tied up close. Blue is leaning back on their heels.', show: 'osoto', at: 0, who: 'a', c: [
  ['Step beside them and reap the leg', 'osoto', 3, 'They are half way over backwards. Take away the leg that carries the weight and they finish it for you.', [5, 2, 3]],
  ['Hook the inside leg and drive', 'ouchi', 3, 'The same direction from the inside. It is easier when your feet are between theirs.', [4, 2, 3]],
  ['Turn in for the hip throw', 'hipthrow', 0, 'That one needs them coming forward over your hip. They are going the other way, and you gave them your back.', [2, 5, 5]],
  ['Snap the head down', 'snapdown', 1, 'You are pulling against the lean. If it makes them pull back harder, the reap is even better.', [2, 2, 4]]] },
{ id: 'pushes-in', t: 'You are red, tied up close. Blue is pushing into you with all their weight.', show: 'hipthrow', at: 0, who: 'a', c: [
  ['Turn in and throw over the hip', 'hipthrow', 3, 'They bring the force and you bring a hip to trip over. Turn while they are pushing, not after.', [5, 3, 3]],
  ['Snap the head down', 'snapdown', 3, 'Someone who leans on you falls when you are not there. Step back and take the head with you.', [4, 1, 2]],
  ['Reap the leg backwards', 'osoto', 0, 'You would have to stop the push and then turn it round. That is two jobs, and both are uphill.', [2, 4, 5]],
  ['Push back', 'overunder', 1, 'Fine for the crowd. The heavier one wins, and both of you are tired.', [1, 2, 5]]] }
];
