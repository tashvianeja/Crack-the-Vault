import type { ClassName, Color, Kind, Material, Place, Size, Touch, Use } from '../schema';

/**
 * Words players use, mapped onto the pool's closed lists. Keys are lowercase
 * and singular; multi-word keys are matched before single words. To teach the
 * parser a new word, add it here and a phrasing to the parser tests in tests/unit/deduce.test.ts.
 */

/** Class words. A class may also stand for a whole kind ("an object"). */
export const CLASS_WORDS: Record<string, ClassName | { kind: Kind }> = {
  animal: 'animal', creature: 'animal', beast: 'animal', critter: 'animal', 'living creature': 'animal',
  mammal: 'mammal', bird: 'bird', fish: 'fish', insect: 'insect', bug: 'insect', reptile: 'reptile', amphibian: 'amphibian',
  spider: 'spider', arachnid: 'spider', worm: 'worm', shellfish: 'shellfish', crustacean: 'shellfish', mollusc: 'shellfish', mollusk: 'shellfish',
  'sea creature': 'sea creature', 'sea animal': 'sea creature', 'marine animal': 'sea creature', 'ocean animal': 'sea creature', 'water animal': 'sea creature',
  pet: 'pet', 'farm animal': 'farm animal', livestock: 'farm animal', 'wild animal': 'wild animal', predator: 'predator', hunter: 'predator', carnivore: 'predator',
  plant: 'plant', tree: 'tree', flower: 'flower', grass: 'grass', herb: 'herb', bush: 'bush', shrub: 'bush', cactus: 'cactus',
  fungus: 'fungus', mushroom: 'fungus', seaweed: 'seaweed', alga: 'seaweed', algae: 'seaweed',
  food: 'food', 'something to eat': 'food', 'something you eat': 'food', fruit: 'fruit', vegetable: 'vegetable', veggie: 'vegetable', veg: 'vegetable',
  grain: 'grain', cereal: 'grain', nut: 'nut', seed: 'seed', spice: 'spice', seasoning: 'spice', sweet: 'sweet', candy: 'sweet', sweetie: 'sweet',
  dessert: 'dessert', pudding: 'dessert', 'baked good': 'baked good', pastry: 'baked good', bake: 'baked good', dairy: 'dairy', 'dairy product': 'dairy',
  meat: 'meat', snack: 'snack', dish: 'dish', meal: 'dish', sauce: 'sauce', drink: 'drink', beverage: 'drink', 'something to drink': 'drink',
  tool: 'tool', machine: 'machine', device: 'device', gadget: 'device', appliance: 'device', 'electronic device': 'electronic device', electronic: 'electronic device',
  instrument: 'instrument', 'musical instrument': 'musical instrument', 'measuring instrument': 'measuring instrument', 'measuring tool': 'measuring instrument',
  'scientific instrument': 'measuring instrument', toy: 'toy', game: 'game', 'sports equipment': 'sports equipment', 'sports gear': 'sports equipment',
  container: 'container', receptacle: 'container', furniture: 'furniture', bedding: 'bedding', bedclothes: 'bedding', 'soft furnishing': 'soft furnishing', 'soft furnishings': 'soft furnishing', toiletry: 'toiletry', toiletries: 'toiletry', utensil: 'utensil', 'kitchen item': 'kitchen item', kitchenware: 'kitchen item',
  'kitchen tool': 'kitchen item', 'kitchen utensil': 'utensil', clothing: 'clothing', clothes: 'clothing', garment: 'clothing', 'piece of clothing': 'clothing',
  'item of clothing': 'clothing', outfit: 'clothing', footwear: 'footwear', headwear: 'headwear', jewelry: 'jewelry', jewellery: 'jewelry', accessory: 'accessory',
  decoration: 'decoration', ornament: 'decoration', 'light source': 'light source', vehicle: 'vehicle', transport: 'vehicle', 'mode of transport': 'vehicle',
  boat: 'boat', vessel: 'boat', watercraft: 'boat', aircraft: 'aircraft', building: 'building', room: 'room', structure: 'structure', construction: 'structure',
  document: 'document', book: 'book', artwork: 'artwork', 'work of art': 'artwork', 'piece of art': 'artwork', weapon: 'weapon', fastener: 'fastener',
  signal: 'signal', symbol: 'symbol', sign: 'symbol', money: 'money', currency: 'money', fabric: 'fabric', cloth: 'fabric', textile: 'fabric',
  material: 'material', substance: 'material', metal: 'metal', gem: 'gem', gemstone: 'gem', jewel: 'gem', rock: 'rock', stone: 'rock', mineral: 'mineral',
  liquid: 'liquid', fluid: 'liquid', gas: 'gas', fuel: 'fuel', landform: 'landform', 'land form': 'landform', 'body of water': 'body of water',
  weather: 'weather', 'celestial body': 'celestial body', 'space object': 'celestial body', 'heavenly body': 'celestial body', 'natural event': 'natural event',
  phenomenon: 'natural event', 'natural phenomenon': 'natural event', 'plant part': 'plant part', 'part of a plant': 'plant part', 'animal part': 'animal part',
  'part of an animal': 'animal part', place: 'place', location: 'place', 'natural place': 'natural place', feeling: 'feeling', emotion: 'feeling', mood: 'feeling',
  idea: 'idea', concept: 'idea', notion: 'idea', quality: 'quality', trait: 'quality', virtue: 'quality', time: 'time', 'period of time': 'time', 'time of day': 'time',
  season: 'season', event: 'event', occasion: 'event', happening: 'event', celebration: 'celebration', party: 'celebration', holiday: 'celebration', festivity: 'celebration',
  activity: 'activity', hobby: 'activity', pastime: 'activity', sport: 'sport', 'art form': 'art form', science: 'science', subject: 'science', 'field of study': 'science',
  sound: 'sound', noise: 'sound', shape: 'shape', color: 'color', colour: 'color', number: 'number', language: 'language',
  object: { kind: 'object' }, item: { kind: 'object' }, 'physical object': { kind: 'object' }, thing: { kind: 'object' }, 'man made object': { kind: 'object' },
};

/** Places. "water" covers both salt and fresh. */
export const PLACE_WORDS: Record<string, Place[]> = {
  home: ['home', 'kitchen', 'bathroom', 'bedroom'], house: ['home', 'kitchen', 'bathroom', 'bedroom'], household: ['home', 'kitchen', 'bathroom', 'bedroom'],
  kitchen: ['kitchen'], bathroom: ['bathroom'], bedroom: ['bedroom'], garden: ['garden'], yard: ['garden'], backyard: ['garden'], farm: ['farm'], field: ['farm', 'grassland'],
  forest: ['forest'], wood: ['forest'], woods: ['forest'], woodland: ['forest'], jungle: ['jungle'], rainforest: ['jungle'], grassland: ['grassland'], meadow: ['grassland'],
  savanna: ['grassland'], savannah: ['grassland'], prairie: ['grassland'], desert: ['desert'], mountain: ['mountain'], hill: ['mountain'], cave: ['cave'],
  sea: ['sea'], ocean: ['sea'], 'the sea': ['sea'], shore: ['shore'], beach: ['shore'], coast: ['shore'], seaside: ['shore'], river: ['freshwater'], lake: ['freshwater'],
  pond: ['freshwater'], stream: ['freshwater'], freshwater: ['freshwater'], water: ['sea', 'freshwater'], arctic: ['polar'], antarctic: ['polar'], polar: ['polar'],
  ice: ['polar'], pole: ['polar'], sky: ['sky'], air: ['sky'], space: ['space'], 'outer space': ['space'], underground: ['underground'], ground: ['underground'],
  town: ['town'], city: ['town'], village: ['town'], street: ['road', 'town'], road: ['road'], highway: ['road'], shop: ['shop'], store: ['shop'], market: ['shop'],
  supermarket: ['shop'], mall: ['shop'], school: ['school'], classroom: ['school'], office: ['office'], hospital: ['hospital'], clinic: ['hospital'],
  workshop: ['workshop'], garage: ['workshop'], shed: ['workshop', 'garden'], factory: ['factory'], stage: ['stage'], theatre: ['stage'], theater: ['stage'],
  concert: ['stage'], stadium: ['sports ground'], gym: ['sports ground'], 'sports ground': ['sports ground'], pitch: ['sports ground'], court: ['sports ground'],
  museum: ['museum'], gallery: ['museum'], library: ['library'], restaurant: ['restaurant'], cafe: ['restaurant'], harbour: ['harbour'], harbor: ['harbour'],
  port: ['harbour'], dock: ['harbour'], station: ['station'], airport: ['station'], castle: ['castle'], palace: ['castle'], tower: ['tower'], playground: ['playground'],
  park: ['playground', 'garden', 'town'], body: ['worn'], 'on the body': ['worn'], anywhere: ['anywhere'], everywhere: ['anywhere'],
};

export const INDOOR: Place[] = ['home', 'kitchen', 'bathroom', 'bedroom', 'shop', 'school', 'office', 'hospital', 'workshop', 'factory', 'stage', 'museum', 'library', 'restaurant', 'station'];
export const OUTDOOR: Place[] = ['garden', 'farm', 'forest', 'jungle', 'grassland', 'desert', 'mountain', 'cave', 'sea', 'shore', 'freshwater', 'polar', 'sky', 'space', 'road', 'town', 'sports ground', 'playground', 'harbour', 'tower', 'castle'];

/** Materials. "metal" also covers the named metals. */
export const MATERIAL_WORDS: Record<string, Material[]> = {
  metal: ['metal', 'gold', 'silver', 'iron'], metallic: ['metal', 'gold', 'silver', 'iron'], steel: ['iron', 'metal'], iron: ['iron'], gold: ['gold'], silver: ['silver'],
  copper: ['metal'], brass: ['metal'], bronze: ['metal'], tin: ['metal'], aluminium: ['metal'], aluminum: ['metal'], wood: ['wood'], wooden: ['wood'], timber: ['wood'],
  glass: ['glass'], plastic: ['plastic'], fabric: ['fabric', 'wool', 'silk', 'cotton'], cloth: ['fabric', 'wool', 'silk', 'cotton'], textile: ['fabric', 'wool', 'silk', 'cotton'],
  wool: ['wool'], silk: ['silk'], cotton: ['cotton'], paper: ['paper'], cardboard: ['paper'], stone: ['stone'], rock: ['stone'], marble: ['stone'], clay: ['clay'],
  ceramic: ['clay'], pottery: ['clay'], porcelain: ['clay'], rubber: ['rubber'], leather: ['leather'], wax: ['wax'], water: ['water', 'ice'], ice: ['ice'], air: ['air'],
  gas: ['air'], flesh: ['flesh'], meat: ['flesh'], bone: ['bone'], shell: ['shell'], fur: ['fur'], hair: ['fur'], feather: ['feathers'], feathers: ['feathers'],
  scale: ['scales'], scales: ['scales'], plant: ['plant matter'], plants: ['plant matter'], vegetable: ['plant matter'], grain: ['grain'], flour: ['grain'], wheat: ['grain'],
  sugar: ['sugar'], milk: ['dairy'], dairy: ['dairy'], cheese: ['dairy'], cream: ['dairy'], egg: ['egg'], eggs: ['egg'], oil: ['oil'], sand: ['sand'], salt: ['salt'],
  electronics: ['electronics'], circuit: ['electronics'], chip: ['electronics'], light: ['light'], fire: ['fire'], flame: ['fire'], gem: ['gem'], crystal: ['gem'],
  concrete: ['concrete'], cement: ['concrete'], brick: ['clay', 'concrete'], ink: ['ink'],
};

/** Verbs and nouns for what something is for. */
export const USE_WORDS: Record<string, Use> = {
  cut: 'cut', cutting: 'cut', slice: 'cut', slicing: 'cut', chop: 'cut', hold: 'hold', holding: 'hold', contain: 'hold', carry: 'carry', carrying: 'carry',
  travel: 'travel', travelling: 'travel', traveling: 'travel', transport: 'travel', ride: 'travel', riding: 'travel', drive: 'travel', driving: 'travel', journey: 'travel',
  measure: 'measure', measuring: 'measure', weigh: 'measure', signal: 'signal', signalling: 'signal', warn: 'signal', warning: 'signal', alert: 'signal',
  music: 'music', 'make music': 'music', 'play music': 'music', light: 'light', lighting: 'light', illuminate: 'light', 'see in the dark': 'light', heat: 'heat',
  heating: 'heat', warm: 'heat', warming: 'heat', 'keep warm': 'heat', cool: 'cool', cooling: 'cool', chill: 'cool', clean: 'clean', cleaning: 'clean', wash: 'clean',
  washing: 'clean', write: 'write', writing: 'write', draw: 'draw', drawing: 'draw', paint: 'draw', painting: 'draw', art: 'draw', protect: 'protect', protection: 'protect',
  defend: 'protect', 'keep safe': 'protect', guard: 'protect', decorate: 'decorate', decoration: 'decorate', eat: 'eat', eating: 'eat', food: 'eat', drink: 'drink',
  drinking: 'drink', play: 'play', playing: 'play', fun: 'play', games: 'play', entertainment: 'play', wear: 'wear', wearing: 'wear', dress: 'wear', sit: 'sit', sitting: 'sit',
  seat: 'sit', sleep: 'sleep', sleeping: 'sleep', rest: 'sleep', build: 'build', building: 'build', construction: 'build', grow: 'grow', growing: 'grow', farming: 'grow',
  lock: 'lock', locking: 'lock', open: 'lock', security: 'lock', see: 'see', seeing: 'see', look: 'see', looking: 'see', watch: 'see', view: 'see', 'tell time': 'tell time',
  'tell the time': 'tell time', time: 'tell time', timekeeping: 'tell time', fasten: 'fasten', fastening: 'fasten', tie: 'fasten', attach: 'fasten', join: 'fasten',
  cook: 'cook', cooking: 'cook', bake: 'cook', baking: 'cook', store: 'store', storing: 'store', storage: 'store', keep: 'store', dig: 'dig', digging: 'dig',
  heal: 'heal', healing: 'heal', medicine: 'heal', cure: 'heal', count: 'count', counting: 'count', maths: 'count', math: 'count', calculate: 'count', learn: 'learn',
  learning: 'learn', teach: 'learn', teaching: 'learn', study: 'learn', studying: 'learn', read: 'learn', reading: 'learn', school: 'learn', communicate: 'communicate',
  communication: 'communicate', talk: 'communicate', talking: 'communicate', message: 'communicate', messages: 'communicate', call: 'communicate', pay: 'pay', paying: 'pay',
  buy: 'pay', buying: 'pay', trade: 'pay', catch: 'catch', catching: 'catch', trap: 'catch', fishing: 'catch', lift: 'lift', lifting: 'lift', raise: 'lift',
  shelter: 'shelter', live: 'shelter', 'live in': 'shelter', housing: 'shelter', power: 'power', energy: 'power', fly: 'fly', flying: 'fly', fight: 'fight', fighting: 'fight',
};

/** Words for how something feels. */
export const TOUCH_WORDS: Record<string, Touch> = {
  hard: 'hard', solid: 'hard', firm: 'hard', soft: 'soft', smooth: 'smooth', silky: 'smooth', rough: 'rough', bumpy: 'rough', coarse: 'rough', sharp: 'sharp',
  pointy: 'sharp', pointed: 'sharp', spiky: 'prickly', prickly: 'prickly', thorny: 'prickly', wet: 'wet', damp: 'wet', moist: 'wet', dry: 'dry', sticky: 'sticky',
  cold: 'cold', chilly: 'cold', icy: 'cold', cool: 'cold', warm: 'warm', hot: 'hot', burning: 'hot', furry: 'furry', fluffy: 'furry', hairy: 'furry', fuzzy: 'furry',
  feathery: 'feathery', slimy: 'slimy', slippery: 'slimy', heavy: 'heavy', light: 'light', lightweight: 'light', fragile: 'fragile', delicate: 'fragile',
  breakable: 'fragile', bendy: 'bendy', flexible: 'bendy', squishy: 'squishy', squashy: 'squishy', spongy: 'squishy', grainy: 'grainy', gritty: 'grainy', scaly: 'scaly',
};

export const COLOR_WORDS: Record<string, Color> = {
  red: 'red', orange: 'orange', yellow: 'yellow', green: 'green', blue: 'blue', purple: 'purple', violet: 'purple', pink: 'pink', brown: 'brown', black: 'black',
  white: 'white', grey: 'grey', gray: 'grey', gold: 'gold', golden: 'gold', silver: 'silver', clear: 'clear', transparent: 'clear', 'see through': 'clear',
  colourful: 'many', colorful: 'many', multicoloured: 'many', multicolored: 'many',
};

/** Size words: each sets the sizes a "yes" needs. */
export const SIZE_WORDS: Record<string, Size[]> = {
  big: ['large', 'huge'], large: ['large', 'huge'], huge: ['huge'], giant: ['huge'], enormous: ['huge'], massive: ['huge'], gigantic: ['huge'], tall: ['large', 'huge'],
  small: ['tiny', 'small'], little: ['tiny', 'small'], tiny: ['tiny'], miniature: ['tiny'], microscopic: ['tiny'], 'medium sized': ['medium'], 'medium size': ['medium'],
  medium: ['medium'], portable: ['tiny', 'small'], handheld: ['small'], 'hand sized': ['small'], 'pocket sized': ['tiny', 'small'],
};

/** Reference things for "bigger than a ..." questions, by their size. */
export const SIZE_REFS: Record<string, Size> = {
  ant: 'tiny', coin: 'tiny', grain: 'tiny', pea: 'tiny', button: 'tiny', marble: 'tiny', fingernail: 'tiny', finger: 'tiny', bee: 'tiny',
  hand: 'small', fist: 'small', phone: 'small', apple: 'small', mouse: 'small', cup: 'small', mug: 'small', book: 'small', pocket: 'small', ball: 'small', shoe: 'small',
  breadbox: 'medium', 'bread box': 'medium', shoebox: 'medium', microwave: 'medium', chair: 'medium', dog: 'medium', cat: 'medium', suitcase: 'medium', person: 'medium',
  human: 'medium', man: 'medium', woman: 'medium', me: 'medium', you: 'medium', child: 'medium', table: 'medium', bike: 'medium', bicycle: 'medium', door: 'medium',
  car: 'large', horse: 'large', bed: 'large', sofa: 'large', cow: 'large', elephant: 'large', room: 'large', van: 'large', bus: 'large', truck: 'large',
  house: 'large', tree: 'large', building: 'huge', mountain: 'huge', ship: 'huge', city: 'huge', stadium: 'huge', whale: 'huge', skyscraper: 'huge',
};
export const SIZE_ORDER: Size[] = ['tiny', 'small', 'medium', 'large', 'huge'];

/** Simple singular form for lookups. Leaves short words and -ss words alone. */
export function singular(word: string): string {
  if (word.length <= 3 || /ss$|us$|is$/.test(word)) return word;
  if (/ies$/.test(word)) return word.slice(0, -3) + 'y';
  if (/(ches|shes|xes|sses|zes|oes)$/.test(word)) return word.slice(0, -2);
  if (/s$/.test(word)) return word.slice(0, -1);
  return word;
}
