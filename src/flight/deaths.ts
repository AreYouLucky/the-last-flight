import type { Bar, Flyer, Obstacle } from './course.ts';

/** What ended a flight. Each one has a picture in `world/portrait.ts`. */
export type Cause =
  | 'rock' | 'log' | 'branch' | 'fire' | 'lightning' | 'bird' | 'bat' | 'piranha' | 'arrow'
  | 'eagle' | 'dragon' | 'medusa' | 'ufo' | 'yeti' | 'zeus' | 'geyser' | 'whale' | 'net'
  | 'ghost' | 'demon' | 'lava' | 'angel' | 'column' | 'meteor' | 'cog' | 'piston' | 'wrench'
  | 'bomb' | 'king' | 'hex' | 'rival'
  | 'knife' | 'pan' | 'steam' | 'market' | 'tsinelas' | 'traffic' | 'lechon' | 'kwitis' | 'string' | 'drawing' | 'echo'
  // This one was his own idea.
  | 'rocket';

const CAUSES: Record<Bar['look'] | Flyer['look'], Cause> = {
  rock: 'rock', log: 'log', branch: 'branch', bolt: 'lightning', ray: 'ufo', geyser: 'geyser',
  bird: 'bird', bat: 'bat', blaze: 'fire', piranha: 'piranha', arrow: 'arrow', feather: 'eagle', eagle: 'eagle',
  fireball: 'dragon', snake: 'medusa', laser: 'ufo', yetimite: 'yeti', spark: 'zeus', whale: 'whale', net: 'net',
  fang: 'rock', lava: 'lava', ghost: 'ghost', skull: 'demon', column: 'column', angel: 'angel', light: 'angel',
  bomb: 'bomb', balloon: 'bomb', king: 'king', hex: 'hex', blade: 'rival', rival: 'rival',
  spoon: 'log', steam: 'steam', knife: 'knife', pan: 'pan', stall: 'market', bangus: 'market', umbrella: 'market', tsinelas: 'tsinelas',
  concrete: 'traffic', jeepney: 'traffic', bus: 'traffic', cone: 'traffic', string: 'string', bamboo: 'log', kwitis: 'kwitis', lechon: 'lechon',
  crayon: 'drawing', plane: 'drawing', doodle: 'drawing', pencil: 'drawing', echo: 'echo',
  asteroid: 'meteor', meteor: 'meteor', saucer: 'ufo', beam: 'ufo', wheel: 'cog', cog: 'cog', piston: 'piston', wrench: 'wrench',
};

/** Why he crashed into this part of an obstacle. */
export function causeOf(part: Bar | Flyer, { boss }: Obstacle): Cause {
  if (part.look === 'log' && 'burning' in part && part.burning) return 'fire';
  if (part.look === 'bolt' && boss?.kind === 'zeus') return 'zeus';
  if (boss?.kind === 'rival') return 'rival';
  return CAUSES[part.look];
}

interface Report {
  /** Follows "Cause of death:". */
  name: string;
  /** What is written under his picture. One is picked each time. */
  jokes: readonly string[];
}

export const REPORTS: Record<Cause, Report> = {
  rock: { name: 'a rock', jokes: ['The rock did not move. It had one job.', 'He was sure it would blink first.', 'Flat chicken. No refunds.'] },
  log: { name: 'a wooden log', jokes: ['He knocked on wood. With his face.', 'The log won. The log always wins.', 'Who leaves a tree lying in the sky?'] },
  branch: { name: 'a branch', jokes: ['Out on a limb. Then off it.', 'Trees 1, chicken 0.', 'He finally found somewhere to hang out.'] },
  fire: { name: 'a burning log', jokes: ['Extra crispy.', 'He only wanted a warm welcome.', 'Smells great, though.'] },
  lightning: { name: 'lightning', jokes: ['He always wanted to light up a room.', 'Fully charged. Do not touch.', 'Shocking. Simply shocking.'] },
  bird: { name: 'a bird', jokes: ['A real bird showed him how it’s done.', 'Hit by a bird with no licence.', 'The bird had the right of way.'] },
  bat: { name: 'a bat', jokes: ['The bat was asleep. What’s his excuse?', 'Drove him batty.', 'It thought he was a pillow.'] },
  piranha: { name: 'a piranha', jokes: ['The fish ordered chicken.', 'Something was fishy. He found it.', 'Sushi’s revenge.'] },
  arrow: { name: 'a goblin’s arrow', jokes: ['He got the point.', 'Bullseye. Chickeneye. Close enough.', 'Shot in the tail. And in the pride.'] },
  eagle: { name: 'an eagle’s feather', jokes: ['Beaten by a feather. He owns hundreds.', 'The eagle doesn’t share the sky.', 'Pinned, like a nice poster.'] },
  dragon: { name: 'a dragon', jokes: ['Chicken inasal. Unlimited rice.', 'Medium rare. The dragon wanted well done.', 'Dinner is served.'] },
  medusa: { name: 'Medusa', jokes: ['Everyone told him not to look. He looked.', 'A rock solid performance.', 'Now a popular spot for pigeons.'] },
  ufo: { name: 'aliens', jokes: ['They came in peace. He left in pieces.', 'The aliens gave him one star.', 'They asked for the leader. They got him.'] },
  yeti: { name: 'the yeti', jokes: ['Now in the frozen food section.', 'Chilled chicken. Best before: today.', 'He told everyone to stay cool.'] },
  zeus: { name: 'Zeus', jokes: ['Free charging, straight from the sky.', '100% battery. 0% chicken.', 'Zeus had one bolt left. Guess where it is.'] },
  geyser: { name: 'a sudden bath', jokes: ['Washed, rinsed and gone.', 'He did not ask for a bath.', 'Almost chicken soup.'] },
  whale: { name: 'a whale', jokes: ['He’s fine. It’s dark, and smells of fish.', 'The whale thought he was a snack. He was.', 'Swallowed whole. Whaled whole?'] },
  net: { name: 'the raft nomads', jokes: ['Catch of the day.', 'They wanted tuna. They’ll manage.', 'He is legally a fish now.'] },
  ghost: { name: 'a ghost', jokes: ['Boo. That was all it took.', 'Now he haunts the henhouse.', 'He gave up the ghost. The ghost gave him back.'] },
  demon: { name: 'a demon', jokes: ['He took a wing and a prayer. Wrong place.', 'Hell’s kitchen has a new special.', 'The devil wears feathers now.'] },
  lava: { name: 'lava', jokes: ['The floor was lava. So was the air.', 'Slow roasted. Actually, very fast.', 'He dipped one toe. Then all of them.'] },
  angel: { name: 'an angel', jokes: ['At least the trip to heaven was short.', 'Wings like that, and he still got a fine.', 'Guardian angel. Of something else.'] },
  column: { name: 'a marble column', jokes: ['2,000 years old, and he never saw it.', 'A pillar of the community. Ouch.', 'He left his mark on history.'] },
  meteor: { name: 'a space rock', jokes: ['Same as the dinosaurs. Good company.', 'One small step. One big rock.', 'In space, no one can hear you cluck.'] },
  cog: { name: 'a cogwheel', jokes: ['He was just a cog in the machine.', 'Something in there needs plucking.', 'Out of order. Chicken in the gears.'] },
  piston: { name: 'a piston', jokes: ['Pressed for time. And pressed.', 'Now he fits under the door.', 'One flat chicken, factory fresh.'] },
  bomb: { name: 'a goblin bomb', jokes: ['Special delivery. No signature needed.', 'He was the bomb. Briefly.', 'Goblins 1, airspace rules 0.'] },
  king: { name: 'the Piranha King', jokes: ['The king has dined. Burp.', 'A royal snack, with feathers.', 'He saw the shadow. He liked the shade.'] },
  hex: { name: 'the Warp Witch', jokes: ['He left through three doors at once.', 'Return to sender. He was the sender.', 'His beak is still in another world.'] },
  rival: { name: 'his rival', jokes: ['Beaten with his own ideas.', 'He should have asked for a patent.', 'Copy, paste, delete.'] },
  knife: { name: 'a kitchen knife', jokes: ['Cut into twelve pieces. Family size.', 'Chop chop. That was the sound.', 'The cook says thanks for coming in.'] },
  pan: { name: 'a frying pan', jokes: ['Out of the fire, into the pan.', 'Bong. Dinner is ready.', 'Non-stick, they said. He stuck.'] },
  steam: { name: 'hot steam', jokes: ['Steamed. The healthy option.', 'Dim sum. Then dimmer.', 'A free sauna, and no way out.'] },
  market: { name: 'the palengke', jokes: ['Fresh today. Very fresh.', 'Someone asked for a discount on him.', 'He came to look. He was bought.'] },
  tsinelas: { name: 'a flying tsinelas', jokes: ['Nobody escapes the tsinelas.', 'Thrown with love. And perfect aim.', 'His mother would be proud of that throw.'] },
  traffic: { name: 'EDSA traffic', jokes: ['Para po! Too late.', 'Two hours late, and then this.', 'He should have taken the MRT.'] },
  lechon: { name: 'a lechon balloon', jokes: ['Beaten by the main dish.', 'The pig is fine. The pig is air.', 'There can only be one star of the fiesta.'] },
  kwitis: { name: 'a fiesta rocket', jokes: ['Happy new year! Not for him.', 'He was the grand finale.', 'Ooooh, said the crowd. Ouch, said he.'] },
  string: { name: 'a string of flags', jokes: ['Tangled up in the party.', 'Now he is part of the decoration.', 'He always wanted to be the main act.'] },
  drawing: { name: 'his own drawing', jokes: ['He should have drawn a door.', 'Out of the lines. Again.', 'Everyone is a critic. Even the art.'] },
  echo: { name: 'himself', jokes: ['His own worst enemy. Literally.', 'He met himself. It went badly.', 'Both of them say the other one started it.'] },
  rocket: { name: 'his own rocket', jokes: ['He held on. That was the whole problem.', 'Rocket science. Failed the test.', 'Boom, said the rocket. Bok, said he.'] },
  wrench: { name: 'a flying wrench', jokes: ['The union does not allow chickens.', 'He needed fixing. They threw the tool.', 'A few screws loose. And one wrench.'] },
};

/** The joke told last, so the same one isn't told twice in a row. */
let told = '';

/** What to write under his picture. */
export function epitaph(cause: Cause, random: () => number = Math.random): { title: string; joke: string } {
  const { name, jokes } = REPORTS[cause];
  const fresh = jokes.filter((joke) => joke !== told);
  told = fresh[Math.floor(random() * fresh.length)];
  return { title: `Cause of death: ${name}`, joke: told };
}
