/**
 * Imagery for every value a guard can name. plain is used in the clearest
 * worlds; veiled and deep are the cryptic forms. Every phrase must be true of
 * every word with that value, so they speak about the value, never about a
 * particular word. Phrases follow the slot's grammar:
 *
 * place: a phrase that completes "You find it ..." ("in a kitchen").
 * material: a noun phrase that completes "It is made of ...".
 * use: a verb phrase that completes "People keep it to ...".
 * touch: an adjective phrase that completes "It feels ...".
 * color: a noun phrase that completes "It wears ...".
 * size: an adjective phrase that completes "It is ...".
 * kind, cls: a noun phrase with its article that completes "It is ...".
 * life, origin, era, motion, power, state: a whole clause about "it".
 */

export interface Image {
  plain: string;
  veiled: string[];
  deep: string[];
}

const img = (plain: string, veiled: string[], deep: string[]): Image => ({ plain, veiled, deep });

export const PLACE: Record<string, Image> = {
  home: img('in a home', ['under a family roof', 'where people kick off their shoes at night'], ['behind a front door, among the things a family forgets it owns', 'where the lights go on at dusk and the keys hang by the door']),
  kitchen: img('in a kitchen', ['where pots rattle over a flame', 'near the stove and the bread knife'], ['in the room where fire is tamed to make supper', 'where steam climbs the window every evening']),
  bathroom: img('in a bathroom', ['where the taps drip and the mirror fogs', 'beside the tub and the toothbrush'], ['in the small room of running water and closed doors', 'where every morning starts with a splash']),
  bedroom: img('in a bedroom', ['where the day ends and the lamp clicks off', 'near a pillow'], ['in the room that keeps your dreams', 'where you lie down when the house goes quiet']),
  garden: img('in a garden', ['among the beds and the watering can', 'where someone kneels in the soil'], ['where the earth is tended by patient hands', 'between the hedge and the back door']),
  farm: img('on a farm', ['among the barns and the fields', 'where the day starts before the sun'], ['where the land is ploughed and the rooster wakes everyone', 'among the furrows and the fences']),
  forest: img('in a forest', ['under the trees, where the light comes green', 'among the trunks and the fallen leaves'], ['where the canopy closes over the path like a roof', 'in the green dark between the oaks']),
  jungle: img('in a jungle', ['where the air is wet and the vines hang low', 'in the hot green tangle near the equator'], ['where it rains most afternoons and the leaves are wider than doors', 'in the steaming green where the canopy hums']),
  grassland: img('in open grassland', ['where the grass runs to the horizon', 'on the wide plains'], ['where the wind combs the grass for miles', 'on the open plain where nothing hides the sky']),
  desert: img('in a desert', ['where the sand is hot and the rain rare', 'among the dunes'], ['where the days bake and the nights turn cold', 'where water is worth more than gold']),
  mountain: img('in the mountains', ['up where the air thins', 'among the high rocks and the snowline'], ['where the paths climb and the clouds sit below you', 'up on the shoulders of the earth']),
  cave: img('in a cave', ['inside the rock, out of the light', 'in the dark under the hill'], ['where daylight gives up and water drips from stone', 'in the hollow belly of a hill']),
  sea: img('in the sea', ['where the tide decides everything', 'out in the salt water'], ['in the deep salt where the light thins to blue', 'beneath the waves, where the moon pulls the water']),
  shore: img('on the shore', ['where the waves meet the sand', 'along the coast'], ['on the line where the sea gives up and the land begins', 'where the tide leaves its gifts twice a day']),
  freshwater: img('in rivers and lakes', ['in water that is not salty', 'where streams run and ponds sit still'], ['in the sweet water that runs down from the hills', 'where the river bends and the reeds lean']),
  polar: img('in the frozen far north or south', ['where the ice never quite melts', 'at the cold ends of the earth'], ['where the sun hides for months and the snow stays', 'at the white edges of the map']),
  sky: img('in the sky', ['overhead, where you have to look up', 'up in the air'], ['above the rooftops, where the wind lives', 'where birds and clouds share the room']),
  space: img('in space', ['far above the air', 'beyond the sky'], ['out past the last breath of air, where it is always night', 'in the black between the stars']),
  underground: img('underground', ['beneath your feet, in the soil or rock', 'under the earth'], ['down where roots and darkness meet', 'below, where the light never reaches']),
  town: img('in towns and cities', ['where people crowd together', 'in the streets of a town'], ['among the rooftops and the traffic', 'where a thousand windows look onto one street']),
  road: img('on the road', ['on the tarmac and the highway', 'out where traffic runs'], ['where the white lines run on ahead', 'on the long grey ribbon between towns']),
  shop: img('in shops', ['on a shelf with a price tag', 'where things are bought and sold'], ['behind a counter, waiting for a buyer', 'where coins change hands']),
  school: img('in a school', ['among desks and the blackboard', 'where the bell sends children running'], ['in the halls where the lessons echo', 'where children learn their letters']),
  office: img('in an office', ['on a desk near a keyboard', 'where people work from nine to five'], ['where the day is counted in meetings', 'among the desks and the humming lights']),
  hospital: img('in a hospital', ['where doctors and nurses work', 'on the wards'], ['where people go to mend', 'in the building of white coats and quiet corridors']),
  workshop: img('in a workshop', ['on a workbench among the shavings', 'where things are built and fixed'], ['where sawdust gathers in the corners', 'beside the vice and the toolbox']),
  factory: img('in a factory', ['where the machines run all day', 'on a production line'], ['where things are made by the thousand', 'in the loud halls where engines never rest']),
  stage: img('on a stage', ['under the spotlights', 'where the curtain rises'], ['where an audience watches in the dark', 'in the glare beyond the footlights']),
  'sports ground': img('at a sports ground', ['on a pitch or court', 'where crowds cheer a game'], ['where the whistle blows and the crowd roars', 'on the marked grass where games are won']),
  museum: img('in a museum', ['behind glass with a little label', 'where old things are kept for visitors'], ['in the quiet halls where the past is kept', 'under glass, where nobody may touch']),
  library: img('in a library', ['among the shelves', 'where everyone whispers'], ['in the house of shelves and silence', 'where the stories wait in rows']),
  restaurant: img('in a restaurant', ['where food is served at tables', 'where a waiter brings the bill'], ['where strangers eat together under one roof', 'where the menu is read by candlelight']),
  harbour: img('in a harbour', ['where boats tie up', 'by the docks'], ['where the ropes creak and the gulls argue', 'where ships rest between voyages']),
  station: img('at a station', ['where trains or planes come and go', 'where travellers wait'], ['where people wait with their bags and watch the boards', 'where journeys begin and end']),
  castle: img('in a castle', ['behind thick stone walls', 'in an old fortress'], ['behind the moat and the high stone', 'where kings once kept their court']),
  tower: img('in a tower', ['high up in a tower', 'at the top of tall walls'], ['high above the street, where only the stairs reach', 'up where the pigeons roost']),
  playground: img('in a playground', ['where children play', 'by the swings and the slide'], ['where the shouts of children carry', 'among the swings after school']),
  worn: img('on the body', ['worn by a person', 'close to the skin'], ['where it goes everywhere its wearer goes', 'on a person, moving as they move']),
  anywhere: img('almost anywhere', ['all over the place', 'in more places than you could list'], ['wherever people are, and many places they are not', 'in every corner of the world']),
};

export const MATERIAL: Record<string, Image> = {
  metal: img('metal', ['metal, cold and dug from the ground', 'metal that once ran hot'], ['what the furnace gives back when it cools', 'ore that fire turned obedient']),
  gold: img('gold', ['the yellow metal kings hoard', 'the metal that never rusts'], ['the metal that kings counted', 'the sun\'s colour, dug from the earth']),
  silver: img('silver', ['the bright pale metal', 'the moon-coloured metal'], ['the pale metal that tarnishes black', 'the metal of mirrors and old spoons']),
  iron: img('iron', ['iron, the blacksmith\'s metal', 'dark metal that rusts in the rain'], ['the metal that bleeds red when it rusts', 'the anvil\'s own metal']),
  wood: img('wood', ['wood, from something that once stood as a tree', 'timber'], ['what a tree leaves behind', 'the grain of something that once had leaves']),
  glass: img('glass', ['glass, sand melted until it ran clear', 'something you can see through'], ['sand that fire taught to be clear', 'a hardness that light walks straight through']),
  plastic: img('plastic', ['plastic, moulded in a factory', 'something made from oil'], ['oil that was poured into a shape and set', 'a factory\'s patient copy of other things']),
  fabric: img('fabric', ['woven cloth', 'threads woven together'], ['threads that agreed to hold hands', 'a weave of thread']),
  wool: img('wool', ['the fleece of sheep, spun', 'spun fleece'], ['what a sheep gives up in spring', 'fleece twisted into thread']),
  silk: img('silk', ['the thread of a caterpillar', 'smooth shining thread'], ['thread spun by a worm that dreams of wings', 'the cocoon\'s thread, unwound']),
  cotton: img('cotton', ['cotton, from a soft white plant', 'plant fluff spun into thread'], ['the white fluff of a plant, spun and woven', 'a field\'s soft harvest']),
  paper: img('paper', ['paper, pressed from plant pulp', 'thin sheets of pulp'], ['wood pulp pressed thin enough to write on', 'a tree flattened into pages']),
  stone: img('stone', ['stone', 'rock cut from the earth'], ['the patient rock of the hills', 'what the quarry gives']),
  clay: img('clay', ['clay, earth you can shape with wet hands', 'earth that holds a shape'], ['mud that learned to hold its shape', 'the earth a potter shapes']),
  rubber: img('rubber', ['rubber, stretchy and bouncy', 'tree sap made springy'], ['the sap that learned to bounce', 'a stretch that snaps back']),
  leather: img('leather', ['leather, from an animal\'s hide', 'tanned hide'], ['the hide of a beast, cured and softened', 'skin that outlived its owner']),
  wax: img('wax', ['wax', 'something soft that melts by a flame'], ['what bees build with and flames undo', 'a softness that weeps near heat']),
  water: img('water', ['water', 'what fills the rivers'], ['what falls as rain and fills the sea', 'the thing every living cell asks for']),
  ice: img('ice', ['frozen water', 'ice'], ['water that has forgotten how to flow', 'winter, held in a solid form']),
  air: img('air', ['air and gas', 'the stuff you breathe'], ['the invisible stuff in every breath', 'what fills a balloon and your lungs']),
  flesh: img('flesh and blood', ['a body of flesh', 'flesh and bone'], ['muscle and blood', 'what a body is built from']),
  bone: img('bone', ['bone', 'the hard frame inside a body'], ['the white frame a body hangs on', 'what remains when the rest is gone']),
  shell: img('shell', ['shell', 'a hard outer case'], ['armour that was grown, never forged', 'a hard case grown by a living thing']),
  fur: img('fur', ['fur', 'a coat of hair'], ['hair thick enough to keep out winter', 'a pelt of soft hair']),
  feathers: img('feathers', ['feathers', 'a coat of feathers'], ['the stuff of wings', 'light quills that keep it warm']),
  scales: img('scales', ['scales', 'small overlapping plates'], ['armour laid like roof tiles', 'plates as small as fingernails']),
  'plant matter': img('plant matter', ['something that grew from the soil', 'what plants are made of'], ['sun and rain, turned green and solid', 'what a root and a leaf can build']),
  grain: img('grain', ['grain from the fields', 'ground grain'], ['the wheat field, ground fine', 'a harvest turned to powder']),
  sugar: img('sugar', ['sugar', 'something sweet'], ['sweetness boiled out of a cane or a beet', 'the sweet dust that ants walk miles for']),
  dairy: img('milk', ['milk from a cow or a goat', 'dairy'], ['what a mother gives her calf or kid', 'the white of the milking pail']),
  egg: img('egg', ['egg', 'something laid by a hen'], ['what the hen leaves in the straw', 'a beginning in a shell']),
  oil: img('oil', ['oil', 'something slippery that floats on water'], ['the slick that floats and will not mix', 'what is pressed from olives and drilled from rock']),
  sand: img('sand', ['sand', 'countless grains of crushed rock'], ['the beach in tiny pieces', 'rock that the sea ground down']),
  salt: img('salt', ['salt', 'the white crystals the sea leaves behind'], ['the white the sea leaves when it dries', 'the white that tastes of tears']),
  electronics: img('electronics', ['circuits and wires', 'chips and circuits'], ['wires too fine to see and a quiet current', 'circuits that think in on and off']),
  light: img('light', ['light itself', 'pure light'], ['brightness with no weight at all', 'what the sun sends every morning']),
  fire: img('fire', ['flame', 'fire'], ['a hunger that eats and glows', 'heat you can see']),
  gem: img('a gemstone', ['a precious stone', 'a crystal that catches the light'], ['a stone the earth pressed until it shone', 'a hard sparkle dug from the dark']),
  concrete: img('concrete', ['concrete', 'poured stone'], ['grey stone poured like porridge and left to set', 'the stuff of pavements and bridges']),
  ink: img('ink', ['ink', 'dark liquid for writing'], ['what a pen bleeds', 'the dark that words are made of']),
};

export const USE: Record<string, Image> = {
  cut: img('cut things', ['part one thing from another', 'slice and divide'], ['make two of one', 'open a path through what was whole']),
  hold: img('hold things', ['keep things inside it', 'hold what you give it'], ['keep what is put into it until someone wants it back', 'be emptied and filled again']),
  carry: img('carry things', ['take a load from here to there', 'bear what you give it'], ['shoulder a load so your arms do not have to', 'move what you cannot easily move']),
  travel: img('travel', ['get from one place to another', 'cover distance'], ['shrink the miles', 'turn a long road into a short one']),
  measure: img('measure things', ['tell you how much or how far', 'put a number on the world'], ['turn guesses into numbers', 'answer the question "how much?"']),
  signal: img('send a signal', ['warn or call', 'get attention'], ['speak without words to many at once', 'tell a crowd that something is happening']),
  music: img('make music', ['make a melody', 'fill a room with tune'], ['turn air into tune', 'carry a song']),
  light: img('give light', ['push back the dark', 'help you see at night'], ['keep the night at arm\'s length', 'make the dark a little smaller']),
  heat: img('give warmth', ['keep the cold away', 'make things warmer'], ['bring summer indoors', 'chase the shiver out of a room']),
  cool: img('cool things down', ['keep the heat away', 'make things colder'], ['bring a little winter to a hot day', 'steal heat away']),
  clean: img('clean things', ['wash away dirt', 'make grime disappear'], ['undo the mess of a day', 'leave things as they were before the dust']),
  write: img('write', ['put words down', 'leave marks that mean something'], ['make thoughts stay put', 'turn speech into marks']),
  draw: img('draw or paint', ['make pictures', 'put colour on a surface'], ['make an image where there was none', 'turn a blank page into a scene']),
  protect: img('protect', ['keep something safe', 'stand between harm and what it shields'], ['take the blow so something else does not', 'keep danger out']),
  decorate: img('decorate', ['make things look nicer', 'add beauty'], ['make a plain place pleasing', 'be looked at and admired']),
  eat: img('feed people', ['end up on a plate', 'fill a hungry stomach'], ['end up at a hungry table', 'answer hunger']),
  drink: img('make a drink', ['quench a thirst', 'end up in a cup'], ['end a thirst', 'find its way into a cup and then a throat']),
  play: img('play', ['give people fun', 'pass the time with a game'], ['turn an afternoon into a game', 'make children laugh']),
  wear: img('dress people', ['keep a body covered', 'go on a body'], ['go wherever its wearer goes', 'be put on in the morning and taken off at night']),
  sit: img('sit on', ['give you a seat', 'rest your legs'], ['take your weight when your legs are tired', 'let you rest']),
  sleep: img('sleep on', ['help you rest', 'give a place to sleep'], ['hold you through the night', 'catch your dreams']),
  build: img('build things', ['help make things', 'raise walls and roofs'], ['make something stand where nothing stood', 'join pieces into something bigger']),
  grow: img('grow things', ['help plants grow', 'tend the soil'], ['coax green from the dirt', 'help seeds become harvests']),
  lock: img('lock and open things', ['keep doors shut or open them', 'guard a way in'], ['decide who may pass', 'stand between an outside and an inside']),
  see: img('help you see', ['bring far or small things into view', 'show you what your eyes miss'], ['lend you sharper eyes', 'bring the hidden into view']),
  'tell time': img('tell the time', ['keep track of the hours', 'count the day'], ['keep count of the hours so you do not have to', 'measure the day out loud or in silence']),
  fasten: img('fasten things together', ['hold two things together', 'join and secure'], ['keep apart what wants to be apart, together', 'make two things behave as one']),
  cook: img('cook food', ['prepare a meal', 'help turn raw into ready'], ['turn the raw into supper', 'help heat make a meal']),
  store: img('store things', ['keep things for later', 'put things away'], ['keep things safe until they are needed', 'hold on to what is not wanted yet']),
  dig: img('dig', ['move earth', 'make holes'], ['open the ground', 'go down where the worms are']),
  heal: img('heal', ['help people get better', 'ease pain'], ['help a body mend', 'make the hurt smaller']),
  count: img('count', ['help with numbers', 'keep a tally'], ['keep the numbers straight', 'turn many into a number']),
  learn: img('help people learn', ['teach', 'pass on what is known'], ['carry knowledge from one mind to another', 'fill a head with something new']),
  communicate: img('send messages', ['let people talk across a distance', 'pass words along'], ['carry words further than a voice can', 'let one person reach another']),
  pay: img('pay for things', ['be traded for goods', 'buy things'], ['change hands in exchange for things', 'settle a debt']),
  catch: img('catch things', ['trap or snare', 'hold what tries to get away'], ['close around what runs or swims', 'keep what wants to escape']),
  lift: img('lift things', ['raise heavy loads', 'carry weight upward'], ['make heavy things climb', 'help the weak lift the heavy']),
  shelter: img('shelter people', ['keep people out of the weather', 'give a place to live'], ['keep the rain off a sleeping head', 'stand between people and the weather']),
  power: img('give power', ['make energy', 'drive machines'], ['put strength into the wires', 'keep the lights burning']),
  fly: img('fly', ['take to the air', 'leave the ground behind'], ['make the sky a road', 'cut a path through the clouds']),
  fight: img('fight', ['take part in a struggle', 'win a contest'], ['settle a quarrel', 'come out on top']),
};

export const TOUCH: Record<string, Image> = {
  hard: img('hard', ['hard under the thumb', 'unyielding'], ['stubborn under the hand', 'like it would rather break your nail than bend']),
  soft: img('soft', ['soft enough to press', 'gentle in the hand'], ['like it would rather give way than argue', 'as gentle as a held breath']),
  smooth: img('smooth', ['smooth to the fingers', 'smooth, without a bump'], ['like a fingertip could slide across it forever', 'as smooth as still water']),
  rough: img('rough', ['rough under the fingers', 'coarse'], ['like it would scuff a careless palm', 'like bark, or a cat\'s tongue']),
  sharp: img('sharp', ['sharp at the edge', 'keen enough to sting'], ['like it would bite a careless finger', 'edged enough to draw a bead of blood']),
  wet: img('wet', ['wet to the touch', 'damp'], ['like the inside of a cloud', 'like rain that stayed']),
  dry: img('dry', ['dry', 'dry, without a drop of damp'], ['as dry as an old letter', 'like the desert got there first']),
  sticky: img('sticky', ['sticky', 'tacky, clinging to your fingers'], ['like it would rather keep your fingers', 'like honey left in the sun']),
  cold: img('cold', ['cold to the touch', 'cool on the skin'], ['like winter has a hand in it', 'cold enough to make you pull back']),
  warm: img('warm', ['warm to the touch', 'pleasantly warm'], ['like a hand that has just let go', 'warm as a sleeping cat']),
  hot: img('hot', ['hot', 'hot enough to sting'], ['like it would leave a mark on you', 'like the inside of an oven']),
  furry: img('furry', ['furry', 'covered in soft hair'], ['like a coat with someone inside it', 'thick and soft as a winter hat']),
  feathery: img('feathery', ['feathery', 'covered in feathers'], ['as light as down', 'like the breath of a wing']),
  slimy: img('slimy', ['slimy', 'slippery and wet'], ['like it is trying to slip away from you', 'like the bottom of a pond']),
  prickly: img('prickly', ['prickly', 'spiky'], ['like a hedgehog\'s back', 'like it is armed against you']),
  heavy: img('heavy', ['heavy in the hand', 'weighty'], ['heavier than you would like to carry far', 'like the floor wants it more than you do']),
  light: img('light', ['light in the hand', 'easy to lift'], ['so light it barely argues with the wind', 'lighter than it looks']),
  fragile: img('fragile', ['fragile', 'easy to break'], ['like one careless moment would end it', 'like it has a quarrel with floors']),
  bendy: img('bendy', ['flexible', 'easy to bend'], ['like it would bow before it breaks', 'supple as a young branch']),
  squishy: img('squishy', ['squashy', 'soft enough to squeeze'], ['like it gives way and slowly comes back', 'squeezable as dough']),
  grainy: img('grainy', ['grainy', 'gritty'], ['like a beach in your palm', 'full of tiny grains']),
  scaly: img('scaly', ['scaly', 'covered in small plates'], ['like a roof made of fingernails', 'tiled like a snake\'s back']),
};

export const COLOR: Record<string, Image> = {
  red: img('red', ['red', 'the red of a stop sign'], ['the colour of a warning', 'the shade of a ripe cherry']),
  orange: img('orange', ['orange', 'the orange of a sunset'], ['the colour of a dying fire', 'the shade of autumn leaves']),
  yellow: img('yellow', ['yellow', 'the yellow of a lemon'], ['the colour of the noon sun', 'the shade of a buttercup']),
  green: img('green', ['green', 'the green of a leaf'], ['the colour of spring grass', 'the shade of a forest in May']),
  blue: img('blue', ['blue', 'the blue of a clear sky'], ['the colour of deep water', 'the shade of a summer sky']),
  purple: img('purple', ['purple', 'the purple of a plum'], ['the colour of kings and bruises', 'the shade of dusk']),
  pink: img('pink', ['pink', 'the pink of a rose'], ['the colour of a blush', 'the shade of dawn']),
  brown: img('brown', ['brown', 'the brown of earth'], ['the colour of soil and bark', 'the shade of a tree trunk']),
  black: img('black', ['black', 'the black of night'], ['the colour of a moonless night', 'the shade of coal']),
  white: img('white', ['white', 'the white of snow'], ['the colour of fresh snow', 'the shade of a blank page']),
  grey: img('grey', ['grey', 'the grey of rain clouds'], ['the colour of ash', 'the shade of a winter sky']),
  gold: img('gold', ['gold', 'a golden shine'], ['the colour of treasure', 'the shade of late sunlight']),
  silver: img('silver', ['silver', 'a silver gleam'], ['the colour of the moon on water', 'the shade of a new coin']),
  clear: img('no colour at all', ['nothing, you can see straight through it', 'clearness'], ['the colour of nothing, so the world shows through it', 'invisibility, nearly']),
  many: img('many colours', ['every colour, depending on which one you meet', 'more than one colour'], ['a whole paintbox', 'whatever colour it pleases']),
};

export const SIZE: Record<string, Image> = {
  tiny: img('tiny, smaller than a fingertip', ['small enough to lose in a pocket', 'tiny'], ['small enough for a crumb to hide it', 'so small your thumb could cover it']),
  small: img('small enough to hold in one hand', ['palm sized', 'small enough to carry easily'], ['small enough for a palm to close around it', 'something a child could carry off']),
  medium: img('somewhere between a shoebox and a person', ['about the size of a chair or a child', 'too big for a pocket, too small to block a doorway'], ['the size of a sleeping dog or an armchair', 'too big to hide in your hand, small enough to share a room with']),
  large: img('bigger than a person', ['bigger than you, smaller than a house', 'too big to carry alone'], ['bigger than any person, smaller than a house', 'too big to fit through a front door']),
  huge: img('bigger than a house', ['enormous', 'bigger than a building'], ['big enough to dwarf a house', 'so big you would see it from far away']),
};

export const KIND: Record<string, Image> = {
  animal: img('an animal', ['a creature', 'something with a heartbeat'], ['a creature with its own will', 'something that hunts or is hunted']),
  plant: img('a plant', ['a growing thing', 'something rooted'], ['something that drinks light', 'a thing with roots']),
  fungus: img('a fungus', ['a growing thing that is not a plant', 'something that feeds on the dead and the damp'], ['a thing that grows without drinking light', 'a quiet eater of rot']),
  seaweed: img('a seaweed', ['a growing thing of the sea', 'something that sways under the waves'], ['a thing that drinks light under salt water', 'a meadow the tide owns']),
  food: img('food', ['something for the table', 'something to eat'], ['something that ends its days on a plate', 'an answer to hunger']),
  drink: img('a drink', ['something poured', 'something to drink'], ['something that ends in a cup', 'an answer to thirst']),
  object: img('an object people made', ['a made thing', 'something shaped by hands'], ['a thing shaped by hands and kept for a reason', 'something a maker meant']),
  vehicle: img('a vehicle', ['something that carries people', 'a way of travelling'], ['something that eats distance', 'a carrier of travellers']),
  building: img('a building or structure', ['something people built to stand', 'a built thing'], ['walls that someone raised', 'a thing that stands where hands set it']),
  place: img('a place', ['somewhere you can go', 'a place people visit'], ['somewhere, not something', 'a where, more than a what']),
  nature: img('a part of nature', ['a piece of the wild world', 'something nature made'], ['something the earth made without asking anyone', 'a piece of the world no one built']),
  sky: img('something in the sky', ['something overhead', 'a thing of the heavens'], ['something you look up to find', 'a resident of the heavens']),
  material: img('a material', ['a substance', 'stuff that things are made of'], ['stuff, before it becomes a thing', 'what things are made of']),
  abstract: img('an idea, with no body at all', ['something you cannot hold', 'a thing of the mind'], ['something with no body and no weight', 'a thing that lives only in minds']),
  event: img('an event', ['something that happens', 'an occasion'], ['a happening, more than a thing', 'something that takes place and then is over']),
  time: img('a stretch of time', ['a time', 'a part of the calendar or the clock'], ['a slice cut from the clock', 'a part of the day or the year']),
};

export const LIFE: Record<string, Image> = {
  alive: img('it is alive', ['it is a living thing', 'it breathes or grows'], ['it has a pulse of its own, or roots that drink', 'it is born, it grows, and one day it ends']),
  once: img('it came from something living', ['it grew once, as part of something alive', 'it was made from something that lived'], ['life passed through it once and moved on', 'it remembers being part of something that grew']),
  never: img('it is not alive and never was', ['it has never drawn breath', 'no life ever ran through it'], ['it has never drawn breath', 'no heartbeat, no roots, never once']),
  /** Places, landscapes, buildings and things in the sky: not alive, though life may fill them. */
  ground: img('it is not a living thing itself', ['it is a where more than a who', 'it is not alive, though living things may come and go there'], ['it holds life without being alive', 'living things may pass through it, but it has no pulse of its own']),
};

export const ORIGIN: Record<string, Image> = {
  nature: img('nature made it', ['no hand made it', 'the world made it on its own'], ['no maker signed it', 'it needed no hands to exist']),
  made: img('people made it', ['hands made it', 'someone designed it'], ['a maker shaped it on purpose', 'it would not exist if people had not wanted it']),
};

export const STATE: Record<string, Image> = {
  solid: img('it is solid', ['it holds its own shape', 'it is solid'], ['it keeps its shape whatever you pour it into', 'it stands firm']),
  liquid: img('it is a liquid', ['it flows and takes the shape of its cup', 'it pours'], ['it takes the shape of whatever holds it', 'it pours and spills']),
  gas: img('it is a gas', ['it floats and spreads', 'it is like air'], ['it fills any room it is given', 'it drifts like breath']),
  energy: img('it is energy more than stuff', ['you can sense it but not hold it', 'it has no solid body'], ['you can feel it or see it, yet your hand closes on nothing', 'it is felt more than held']),
  abstract: img('it has no body at all', ['you cannot touch it', 'it exists only in minds'], ['it has no weight and casts no shadow', 'it lives only in minds and words']),
};

export const ERA: Record<string, Image> = {
  always: img('it was here long before people', ['it is older than any name for it', 'the world had it before people arrived'], ['it was old before the first word was spoken', 'it waited out the whole of history']),
  ancient: img('people have known it for thousands of years', ['it is ancient, known since early history', 'people knew it in the time of the first cities'], ['the first cities already knew it', 'it is older than most of the stories people tell']),
  old: img('it is centuries old, though not ancient', ['it came along centuries ago, after the ancient world', 'it is older than engines, younger than the pyramids'], ['it arrived after the ancient world and before the age of engines', 'it was known when people still travelled by horse']),
  modern: img('it is modern, from the last hundred years or so', ['it is young, from the age of engines', 'it is newer than your great grandparents'], ['it is younger than the oldest people alive', 'a hundred years ago it would have puzzled everyone']),
};

export const MOTION: Record<string, Image> = {
  lives: img('it moves by itself', ['it moves on its own', 'it goes where it wants'], ['it moves by its own will', 'nobody needs to push it']),
  flows: img('nature moves it', ['wind or water moves it', 'it moves, though nobody pushes it'], ['the world moves it, the way wind moves a cloud', 'it drifts, though it has no will of its own']),
  machine: img('it moves when a motor drives it', ['it moves under power', 'an engine moves it'], ['it moves when something burns or hums inside it', 'it travels when it is given power']),
  still: img('it does not move by itself', ['it stays where it is put', 'it goes nowhere on its own'], ['it waits wherever it is left', 'it moves only when someone moves it']),
};

export const POWER: Record<string, Image> = {
  true: img('it needs power: electricity, batteries or fuel', ['it needs a battery, a plug or fuel', 'it runs on power'], ['it starves without a current or a fuel', 'cut its power and it falls silent']),
  false: img('it needs no electricity or fuel', ['no plug, no battery', 'it works with no power at all'], ['it asks nothing of a wire or a battery', 'it would work in a world without plugs']),
};

export const KINGDOM: Record<string, Image> = {
  animal: img('animal', ['the animal side', 'animal'], ['the side with heartbeats', 'animal, or born of animals']),
  vegetable: img('vegetable', ['the green side', 'vegetable'], ['the side with roots', 'vegetable, or born of plants']),
  mineral: img('mineral', ['the side with no life in it', 'mineral'], ['the side that never breathed', 'mineral, in the old sense: nothing that ever lived']),
  both: img('both animal and vegetable', ['part animal, part vegetable', 'a little of both the animal and the green side'], ['born partly of animals and partly of plants', 'both the side with heartbeats and the side with roots']),
  none: img('none of those three', ['none of the three', 'outside all three'], ['none of the three, because it has no body', 'outside the old three entirely']),
};

/** Numbers as things, for letter and syllable counts. */
export const NUMBER: Record<number, string[]> = {
  1: ['one', 'a single one'],
  2: ['two', 'as many as a pair of shoes'],
  3: ['three', 'as many as the sides of a triangle'],
  4: ['four', 'as many as the legs of a chair'],
  5: ['five', 'as many as the fingers on one hand'],
  6: ['six', 'as many as the legs of an insect'],
  7: ['seven', 'as many as the days of a week'],
  8: ['eight', 'as many as the legs of a spider'],
  9: ['nine', 'as many as the players on a baseball side'],
  10: ['ten', 'as many as the fingers on two hands'],
  11: ['eleven', 'as many as the players in a football team'],
  12: ['twelve', 'as many as the months of a year'],
};

/** Class names with their article. */
export const CLASS_PHRASE: Record<string, string> = {
  animal: 'an animal', mammal: 'a mammal', bird: 'a bird', fish: 'a fish', insect: 'an insect', reptile: 'a reptile', amphibian: 'an amphibian', spider: 'a spider',
  worm: 'a worm', shellfish: 'a shellfish', 'sea creature': 'a sea creature', pet: 'a pet', 'farm animal': 'a farm animal', 'wild animal': 'a wild animal',
  predator: 'a predator', plant: 'a plant', tree: 'a tree', flower: 'a flower', grass: 'a grass', herb: 'a herb', bush: 'a bush', cactus: 'a cactus', fungus: 'a fungus',
  seaweed: 'a seaweed', food: 'food', fruit: 'a fruit', vegetable: 'a vegetable', grain: 'a grain', nut: 'a nut', seed: 'a seed', spice: 'a spice', sweet: 'a sweet',
  dessert: 'a dessert', 'baked good': 'something baked', dairy: 'dairy', meat: 'meat', snack: 'a snack', dish: 'a dish', sauce: 'a sauce', drink: 'a drink',
  tool: 'a tool', machine: 'a machine', device: 'a device', 'electronic device': 'an electronic device', instrument: 'an instrument',
  'musical instrument': 'a musical instrument', 'measuring instrument': 'a measuring instrument', toy: 'a toy', game: 'a game', 'sports equipment': 'sports gear',
  container: 'a container', furniture: 'furniture', bedding: 'bedding', 'soft furnishing': 'a soft furnishing', toiletry: 'a toiletry', utensil: 'a utensil', 'kitchen item': 'a kitchen thing', clothing: 'clothing', footwear: 'footwear',
  headwear: 'headwear', jewelry: 'jewellery', accessory: 'an accessory', decoration: 'a decoration', 'light source': 'a light', vehicle: 'a vehicle', boat: 'a boat',
  aircraft: 'an aircraft', building: 'a building', room: 'a room', structure: 'a structure', document: 'a document', book: 'a book', artwork: 'a work of art',
  weapon: 'a weapon', fastener: 'a fastener', signal: 'a signal', symbol: 'a symbol', money: 'money', fabric: 'a fabric', material: 'a material', metal: 'a metal',
  gem: 'a gem', rock: 'a rock', mineral: 'a mineral', liquid: 'a liquid', gas: 'a gas', fuel: 'a fuel', landform: 'a landform', 'body of water': 'a body of water',
  weather: 'weather', 'celestial body': 'something in the heavens', 'natural event': 'a natural event', 'plant part': 'part of a plant', 'animal part': 'part of an animal',
  place: 'a place', 'natural place': 'a natural place', feeling: 'a feeling', idea: 'an idea', quality: 'a quality', time: 'a time', season: 'a season', event: 'an event',
  celebration: 'a celebration', activity: 'an activity', sport: 'a sport', 'art form': 'an art form', science: 'a field of study', sound: 'a sound', shape: 'a shape',
  color: 'a colour', number: 'a number', language: 'a language',
  object: 'an object', nature: 'a part of nature', sky: 'something of the sky', abstract: 'an idea', vehicleKind: 'a vehicle',
};

/** Veiled names for the classes players ask about most. Others fall back to the plain phrase. */
export const CLASS_VEILED: Record<string, string[]> = {
  animal: ['a creature', 'a thing with a heartbeat'], mammal: ['a warm blooded creature that nurses its young', 'one of the furred and milk fed'],
  bird: ['a feathered thing', 'one of the feathered'], fish: ['a creature with gills', 'one of the finned'], insect: ['a six legged thing', 'one of the six legged'],
  reptile: ['a cold blooded scaled thing', 'one of the scaled and sun warmed'], plant: ['a rooted thing', 'a green thing that drinks light'],
  tree: ['one of the tall rooted', 'a trunk and a crown of leaves'], flower: ['a bloom', 'a blossom'], fruit: ['something that ripens on a branch or vine', 'the sweet part a plant offers'],
  vegetable: ['something from the vegetable patch', 'a thing from the garden bed'], food: ['something for the table', 'something meant for a mouth'],
  drink: ['something poured', 'something for a cup'], tool: ['a thing for the hand and a job', 'something a worker reaches for'], machine: ['a thing of moving parts', 'something with an engine\'s will'],
  toy: ['a plaything', 'something for a child\'s hands'], furniture: ['something a room is furnished with', 'part of a room\'s furnishings'], bedding: ['something that belongs on a bed', 'part of what makes a bed'], 'soft furnishing': ['a soft thing that dresses a room', 'cloth that makes a room feel lived in'], toiletry: ['something kept by the bathroom sink', 'part of the morning wash'],
  clothing: ['something worn', 'something you dress in'], vehicle: ['a carrier of people', 'something that travels'], building: ['something with walls and a roof', 'a raised and roofed thing'],
  'musical instrument': ['a maker of tunes', 'a thing that plays songs'], container: ['a holder of other things', 'something with an inside meant for filling'],
  weather: ['a mood of the sky', 'something the sky does'], feeling: ['a stirring of the heart', 'something felt inside'], 'sea creature': ['one of the sea\'s residents', 'a creature of the salt water'],
};
