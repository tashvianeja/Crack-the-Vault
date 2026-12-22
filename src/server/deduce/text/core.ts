/**
 * The first sentence of an answer: what the guard says about the exact point
 * asked. Keyed by topic, then verdict (or value), then band:
 * clear (World 1, practice), veiled (Worlds 2 and 3), deep (Worlds 4 and 5).
 *
 * Slots come from the imagery bank ({place}, {material}, {life}...) or the
 * word's own facts ({does}, {sound}, {shape}...). [a|b] picks one. Every
 * template must stay true for any word that reaches it: it may only state
 * what its slots and its verdict say.
 */

export type Band = 'clear' | 'veiled' | 'deep';
export type Lines = Record<Band, string[]>;

const L = (clear: string[], veiled: string[], deep: string[]): Lines => ({ clear, veiled, deep });

export const CORE: Record<string, Record<string, Lines>> = {
  life: {
    alive: L(
      ['Yes, {life}.', 'It is alive, and like anything living it needs water to go on.', 'A living thing, yes: it began small and it grows.'],
      ['{Life}. It wakes, it feeds, it grows.', 'Something beats or grows inside it. {Life}.', 'Put your ear close and you would find life there: {life}.'],
      ['{Life}. Leave it in the dark too long and it would notice.', 'It keeps a pulse or a root of its own, and it will not last forever.', 'It began small and it will end, and in between it grows.'],
    ),
    once: L(
      ['Not now, but {life}.', '{Life}. Whatever lived has moved on.', 'It is not alive now. {Life}.'],
      ['{Life}. Ask it about growing and it would have stories, but no breath.', 'There is no life in it today, though {life}.', 'It grew once. It does not grow now.'],
      ['{Life}. A ghost of growing, nothing more.', 'Something lived so that it could exist, and that something is gone.', 'It carries the memory of life the way a shell carries the sound of the sea.'],
    ),
    ground: L(
      ['No. {Life}.', 'Not alive, no. {Life}.'],
      ['{Life}. It is somewhere, not someone.', 'No. {Life}.'],
      ['{Life}, the way a stage holds actors.', 'No. {Life}. Ask a doctor for its heartbeat and the doctor would shrug.'],
    ),
    never: L(
      ['No. {Life}.', '{Life}. Nothing about it eats, grows or breathes.', 'Not alive, no. {Life}.'],
      ['{Life}. It does not eat, it does not grow, it does not tire.', 'No pulse. No root. {Life}.', 'It has never needed food or rest. {Life}.'],
      ['{Life}, and it never will.', 'Life has never once visited it.', 'Ask a doctor to find its heartbeat and the doctor would leave empty handed.'],
    ),
  },
  class: {
    yes: L(
      ['Yes. It is {cls}.', 'Right. You can call it {cls}.', 'Yes, {cls} is a fair name for its kind.'],
      ['You have its family right: {clsVeiled}.', 'Yes. It belongs to that family.', 'Put it on the shelf marked {clsPlain} and you would not be wrong.'],
      ['You have found its family, though not its name.', 'It would answer to that family name, if it answered to anything.', 'Yes. Of all the shelves in the world, it sits on that one.'],
    ),
    no: L(
      ['No, it is not {cls}.', 'Not {cls}. It is {kind}.', 'No. Try a different family: it is {kind}.'],
      ['It is no {clsPlain}. Look in a different family.', 'Wrong family. It is {kindVeiled}.', 'Not {cls}. It is {kindVeiled}.'],
      ['That family would not claim it.', 'You knocked on the wrong door. It lives elsewhere, as {kindVeiled}.', 'No. The family you named would not know it from a stranger.'],
    ),
  },
  kingdom: {
    info: L(
      ['{Kingdom}.', 'Of the three, it is {kingdom}.'],
      ['Of the old three, I would say {kingdomVeiled}.', 'It falls on {kingdomVeiled}.'],
      ['Of the three old doors, it walks through the one marked {kingdomVeiled}.', 'The parlour game would file it under {kingdomVeiled}.'],
    ),
  },
  origin: {
    nature: L(
      ['{Origin}. Nobody built it.', 'It is natural. Nobody made it.', 'Found, not made: {origin}.'],
      ['{Origin}. It needed no factory and no workshop.', 'No hands shaped it. {Origin}.', 'It is the world\'s own work.'],
      ['{Origin}. Its only maker is time.', 'No signature, no patent, no workshop. It simply is.', 'It was here before anyone thought to want it.'],
    ),
    made: L(
      ['Made by people, yes. {Origin}, on purpose.', 'It is made by people, yes.', 'Made, not found: {origin}.'],
      ['{Origin}. Someone had to want it first.', 'Hands shaped it. It did not grow on its own.', 'It owes its existence to a maker.'],
      ['{Origin}. Without people it would never have been.', 'A mind imagined it before hands made it.', 'It began as somebody\'s idea.'],
    ),
  },
  state: {
    yes: L(['Yes. {State}.', 'That is right: {state}.'], ['{State}. You read it right.', 'Yes, {state}.'], ['{State}. You have its body right, or its lack of one.', 'Yes, {state}.']),
    no: L(['No. {State}.', 'Not that. {State}.'], ['Not so. {State}.', 'No. {State}.'], ['No. {State}.', 'That is not its nature. {State}.']),
  },
  size: {
    info: L(
      ['It is {size}.', 'Size? {Size}.', 'Think {size}.'],
      ['Picture something {size}.', 'It is {size}.', 'Measure it and you would find it {size}.'],
      ['It is {size}.', 'Stand beside it and you would find it {size}.', 'In size it is {size}.'],
    ),
    range: L(
      ['It comes in many sizes, from {sizeLow} to {sizeHigh}.', 'That depends on the one you meet: some are {sizeLow}, some {sizeHigh}.'],
      ['Ask two of them and you get two answers: some are {sizeLow}, others {sizeHigh}.', 'It has no single size. It runs from {sizeLow} to {sizeHigh}.'],
      ['It wears many sizes, from {sizeLow} to {sizeHigh}.', 'A sparrow and a tower would give you different answers about its size.'],
    ),
    yes: L(['Yes. It is {size}.', 'Yes, it fits that. {Size}.'], ['Yes. Picture it {size}.', 'You have its measure. {Size}.'], ['Yes. It is {size}.', 'Your measure fits it.']),
    no: L(['No. It is {size}.', 'Not that size. It is {size}.'], ['No. Think {size}.', 'Wrong size. It is {size}.'], ['No. It is {size}.', 'Your measure misses it. It is {size}.']),
    mixed: L(
      ['Some are, some are not: it runs from {sizeLow} to {sizeHigh}.', 'Sometimes. It comes {sizeLow}, and it comes {sizeHigh}.'],
      ['Yes and no. It comes {sizeLow}, and also {sizeHigh}.', 'It depends on the one you meet: some are {sizeLow}, some {sizeHigh}.'],
      ['Both answers are true, depending on which one you meet.', 'Some would fit your words and some would laugh at them.'],
    ),
    none: L(['It has no size you could measure. {State}.', 'Size does not apply. {State}.'], ['A tape measure would find nothing to measure. {State}.', 'It has no size. {State}.'], ['Measure it and your ruler would come back empty.', 'It takes up no room at all.']),
  },
  where: {
    info: L(
      ['You would find it {place}.', 'Look {place}.', 'It is usually found {place}.'],
      ['Look {place}.', 'It keeps to places like this: {place}.', 'You would meet it {place}.'],
      ['It belongs {place}.', 'Seek it {place}.', 'Its home is {place}.'],
    ),
    yes: L(['Yes, you would find it {place}.', 'Yes. It is found {place}.'], ['Yes. You would meet it {place}.', 'Yes. It is no stranger {place}.'], ['Yes. It belongs {place}.', 'It knows that place well.']),
    mixed: L(
      ['It is not tied to that place or any other. You would find it {place}.', 'That place, and every other: it turns up {place}.'],
      ['No single place holds it. It turns up {place}.', 'It keeps no home of its own. Look {place}.'],
      ['It has no ground to call its own. It goes {place}.', 'You could look there, or anywhere. It drifts {place}.'],
    ),
    soft: L(
      ['Not usually. You would find it {place}.', 'Not really. Look {place} instead.'],
      ['Rarely, if ever. It keeps to places like this: {place}.', 'You would be unlucky to find it there. Try {place}.'],
      ['Not where you are looking. It keeps to other ground: {place}.', 'You searched the wrong place. It belongs {place}.'],
    ),
  },
  indoor: {
    yes: L(['Yes. You would find it {place}.', 'Yes, mostly.'], ['Yes. Its usual place is {place}.', 'Yes, that is its side of the door.'], ['Yes. That is its side of the door.', 'You have its side right.']),
    no: L(['No. You would find it {place}.', 'Not usually. It is found {place}.'], ['No, the other side of the door. It is found {place}.', 'No. Look {place}.'], ['No. It belongs on the other side of the door.', 'Wrong side of the wall.']),
    mixed: L(['Both. It turns up inside and outside.', 'It can be either, indoors or out.'], ['It walks both sides of the front door.', 'Inside and out, depending on the day.'], ['A door does not stop it. It belongs to both sides.', 'Both sides of the wall know it.']),
    none: L(['It is not found in a place at all. {State}.', 'Neither. {State}.'], ['Neither inside nor out. {State}.', 'It is not in any place. {State}.'], ['No door holds it. {State}.', 'It has no address.']),
  },
  material: {
    info: L(
      ['It is made of {material}.', 'Mostly {material}.', 'It is made of {material}.'],
      ['Break it open and you would find {material}.', 'Its stuff is {material}.', 'It is made of {material}.'],
      ['It is made of {material}.', 'Inside and out, it is {material}.', 'Open it and you would find {material}.'],
    ),
    yes: L(['Yes, it is made of {material}.', 'Yes. {Material}.'], ['Yes. There is {material} in it.', 'Yes, {material}.'], ['Yes. {Material}, as you say.', 'You have its stuff right.']),
    soft: L(['Not usually. It is made of {material}.', 'No, it is mostly {material}.'], ['Not that. Its stuff is {material}.', 'No. Look to {material} instead.'], ['That is not its stuff. It is {material}.', 'No. It is {material}.']),
    link: L(['Yes, that is part of it.', 'Yes, in a way.'], ['That is part of its story, yes.', 'Yes, that is in it.'], ['There is truth in that.', 'That is woven into it.']),
    none: L(['It is not made of anything. {State}.', 'Nothing at all. {State}.'], ['It is made of nothing you could weigh. {State}.', 'No stuff at all. {State}.'], ['It is made of nothing. {State}.', 'There is no stuff in it.']),
  },
  use: {
    info: L(
      ['It is used to {use}.', 'People use it to {use}.', 'Its job: to {use}.'],
      ['People keep it to {use}.', 'Its work is to {use}.', 'Its purpose: to {use}.'],
      ['It exists to {use}.', 'Its whole work is to {use}.', 'Take it away and people would lose a way to {use}.'],
    ),
    yes: L(['Yes, people use it to {use}.', 'Yes. That is its job.'], ['Yes. That is its work.', 'You have its purpose.'], ['Yes. You have found its purpose.', 'That is exactly what it is for.']),
    soft: L(['Not usually. It is used to {use}.', 'Not that. People use it to {use}.'], ['Not that. Its work is to {use}.', 'No. Its purpose lies elsewhere: to {use}.'], ['That is not its purpose. It exists to {use}.', 'No. Its work is to {use}.']),
    no: L(['No. It is not something people use for a job.', 'No. It has no job to do.'], ['No. It does no work for anyone.', 'No. Nobody keeps it for a task.'], ['No. It answers to no one\'s needs.', 'It works for nobody.']),
    none: L(['It is not used for anything. It just is.', 'People do not use it for a job.'], ['It has no job. It simply goes about its life.', 'It does no work for people.'], ['It serves no one. It keeps its own business.', 'No task was ever set for it.']),
  },
  edible: {
    yes: L(['Yes, you can eat it.', 'Yes. People eat it.'], ['Yes, it ends up on plates.', 'Yes. It answers hunger.'], ['Yes. Many have met it at the table.', 'It ends its days in a mouth.']),
    no: L(['No, you would not eat it.', 'No. It is not food.'], ['Keep it away from your plate.', 'No. Your teeth would regret it.'], ['No. No cook would serve it.', 'A hungry mouth would get no comfort from it.']),
  },
  sound: {
    info: L(['It makes {sound}.', 'You might hear {sound}.'], ['Listen and you might hear {sound}.', 'Its voice: {sound}.'], ['Its voice is {sound}.', 'If it speaks at all, it speaks in {sound}.']),
    yes: L(['Yes. It makes {sound}.', 'Yes, you can hear it: {sound}.'], ['Yes. Listen for {sound}.', 'It has a voice: {sound}.'], ['It has a voice: {sound}.', 'Yes. Its voice is {sound}.']),
    no: L(['Not really. It makes {sound}.', 'No. Its sound is {sound}.'], ['Not quite. Its voice is {sound}.', 'No. Listen and you will hear {sound}.'], ['That is not its voice. Its voice is {sound}.', 'No. It speaks in {sound}.']),
    silent: L(['No. It makes no sound of its own.', 'It is silent.'], ['It keeps quiet. It makes no sound of its own.', 'No voice at all.'], ['It has never made a sound of its own.', 'Silence is its whole song.']),
    quietYes: L(['Yes. It makes no sound of its own.', 'Yes, it is silent.'], ['Yes. It keeps entirely quiet.', 'Yes, silent.'], ['Yes. Silence is its whole song.', 'It has never raised its voice.']),
  },
  touch: {
    info: L(['It feels {touch}.', 'To the touch, it feels {touch}.'], ['Pick it up and it would feel {touch}.', 'It feels {touch}.'], ['Under your fingers it would feel {touch}.', 'Touch it and it feels {touch}.']),
    yes: L(['Yes, it feels {touch}.', 'Yes. {Touch}.'], ['Yes. Your fingers would agree.', 'Yes, it feels {touch}.'], ['Your fingers would agree with you.', 'Yes. {Touch}.']),
    no: L(['No, it feels {touch}.', 'No. It feels {touch}.'], ['No. Under your fingers it would feel {touch}.', 'No, it feels {touch}.'], ['No. It feels {touch}.', 'Your fingers would argue. It feels {touch}.']),
    unsure: L(['What stands out is that it feels {touch}.', 'Mostly, it feels {touch}.'], ['What your fingers would notice first: it feels {touch}.', 'It feels {touch}.'], ['Under the hand it feels {touch}.', 'It feels {touch}.']),
    none: L(['There is nothing to touch. {Kind}.', 'Your hand would find nothing. {Kind}.'], ['Your hand would close on nothing. {KindVeiled}.', 'There is nothing to hold. {KindVeiled}.'], ['Your fingers would find nothing at all.', 'Reach for it and you hold air.']),
  },
  color: {
    info: L(['It is usually {color}.', 'Mostly {color}.'], ['It wears {color}.', 'Think of {color}.'], ['It wears {color}.', 'Its colour is {color}.']),
    yes: L(['Yes, it can be {color}.', 'Yes. Often {color}.'], ['Yes, it wears {color}.', 'Yes. You have its colour.'], ['Yes. It wears that colour.', 'You have its colour.']),
    soft: L(['Not usually. It is {color}.', 'No, it is usually {color}.'], ['Not usually. It wears {color}.', 'No. Think of {color}.'], ['Not that colour. It wears {color}.', 'No. Its colour is {color}.']),
    none: L(['It has no colour. {State}.', 'No colour at all. {State}.'], ['No colour at all. {State}.', 'It has no colour to see. {State}.'], ['It is colourless, because it has no body.', 'There is no colour to it.']),
  },
  shape: {
    info: L(['Its shape: {shape}.', 'Picture it: {shape}.'], ['Picture it: {shape}.', 'Its shape is {shape}.'], ['Its outline: {shape}.', 'Draw it and you would draw this: {shape}.']),
    yes: L(['Yes. Its shape is {shape}.', 'Yes, more or less: {shape}.'], ['Yes. Picture it: {shape}.', 'Yes: {shape}.'], ['Yes. Its outline is {shape}.', 'You have its outline.']),
    none: L(['It has no shape. {State}.', 'No shape at all. {State}.'], ['It has no outline. {State}.', 'No shape. {State}.'], ['No outline holds it.', 'It has no edges to draw.']),
  },
  smell: {
    info: L(['It smells {smell}.', 'Smell? {Smell}.'], ['Your nose would find it {smell}.', 'It smells {smell}.'], ['To a nose, it is {smell}.', 'It smells {smell}.']),
    yes: L(['Yes. It smells {smell}.', 'Yes: {smell}.'], ['Yes. Your nose would find it {smell}.', 'Yes, {smell}.'], ['Yes. A nose would know it as {smell}.', 'Yes, {smell}.']),
    none: L(['It has no smell worth noting.', 'Not really. It has no real smell.'], ['Your nose would find nothing to tell you.', 'It keeps no smell.'], ['It leaves no trail for a nose.', 'Your nose would come back empty.']),
  },
  taste: {
    info: L(['It tastes {taste}.', 'Taste? {Taste}.'], ['On the tongue it is {taste}.', 'It tastes {taste}.'], ['Your tongue would call it {taste}.', 'It tastes {taste}.']),
    yes: L(['Yes. It tastes {taste}.', 'Yes: {taste}.'], ['Yes. Your tongue would agree: {taste}.', 'Yes, {taste}.'], ['Yes. It tastes {taste}.', 'Your tongue would agree.']),
    none: L(['You would not taste it. It is not food.', 'It is not something you taste.'], ['Your tongue has no business with it.', 'It is not for tasting.'], ['No tongue should ever meet it.', 'It was never meant for a mouth.']),
  },
  motion: {
    yes: L(['Yes. {Motion}.', 'It moves, yes. {Motion}.'], ['Yes. {Motion}.', 'It does not stay still. {Motion}.'], ['Yes. {Motion}.', 'It is never quite where you left it.']),
    no: L(['No. {Motion}.', 'Not by itself. {Motion}.'], ['No. {Motion}.', 'It waits. {Motion}.'], ['No. {Motion}.', 'It is patient. It will stay where it is left.']),
    info: L(['{Motion}.', 'How it moves: {motion}.'], ['{Motion}.', 'As for moving, {motion}.'], ['{Motion}.', 'As for moving, {motion}.']),
  },
  power: {
    true: L(['Yes. {Power}.', 'It needs power, yes.'], ['Yes. {Power}.', 'It runs on power.'], ['Yes. {Power}.', 'Without its power, it is dead weight.']),
    false: L(['No. {Power}.', 'No power needed.'], ['No. {Power}.', 'No plug, no battery.'], ['No. {Power}.', 'It would work fine in a world without electricity.']),
  },
  era: {
    always: L(['{Era}.', 'Very old: {era}.'], ['{Era}.', 'Old beyond counting. {Era}.'], ['{Era}.', 'It has watched every empire come and go.']),
    ancient: L(['Very old: {era}.', 'Old. {Era}.'], ['{Era}.', 'Old indeed. {Era}.'], ['{Era}.', 'The pharaohs might have known it.']),
    old: L(['{Era}.', 'Fairly old: {era}.'], ['{Era}.', 'Not ancient, but not new. {Era}.'], ['{Era}.', 'It is old enough to have a history.']),
    modern: L(['It is modern. {Era}.', 'New, as these things go. {Era}.'], ['{Era}.', 'Young. {Era}.'], ['{Era}.', 'Your grandparents\' grandparents would not have known it.']),
  },
  parts: {
    info: L(['It has {part}.', 'Parts? {Part}, for one.'], ['Look closely and you will find {part}.', 'It has {part}.'], ['It is built around {part}.', 'Among its parts: {part}.']),
    yes: L(['Yes, it has {part}.', 'Yes. {Part}.'], ['Yes. Look for {part}.', 'Yes, it has that.'], ['Yes. That is part of it.', 'Yes. It carries that.']),
    unsure: L(['What stands out on it is {part}.', 'It has {part}.'], ['What you would notice first is {part}.', 'Look instead for {part}.'], ['What it carries is {part}.', 'Look for {part} instead.']),
    none: L(['It has no parts to speak of.', 'Not really. It is all one piece.'], ['It has no parts worth naming.', 'It is all one thing.'], ['It cannot be taken apart.', 'It has no pieces to name.']),
  },
  related: {
    info: L(['Words that go with it: {related}.', 'Think of these: {related}.'], ['It keeps company with these: {related}.', 'Its company: {related}.'], ['These walk beside it: {related}.', 'Follow these threads: {related}.']),
    yes: L(['Yes, there is a strong link.', 'Yes, very much so.'], ['Yes. That thread runs straight to it.', 'Yes. You are pulling the right thread.'], ['That thread is tied to it.', 'You are pulling the right thread.']),
    mixed: L(['A little. There is a link.', 'Loosely, yes.'], ['There is a thread there, though not the main one.', 'Somewhat. The tie exists.'], ['A thin thread connects them.', 'There is a tie, a slender one.']),
    soft: L(['Not really. A word that goes with it: {related}.', 'Not much. Think of this instead: {related}.'], ['I see no strong thread there. Its company is this: {related}.', 'Not really. Follow this thread instead: {related}.'], ['That thread leads nowhere. Follow this one: {related}.', 'Not that thread. Try this one: {related}.']),
  },
  does: {
    info: L(['It {does}.', 'What it does: it {does}.'], ['Watch it long enough and you will find that it {does}.', 'It {does}.'], ['Its habit: it {does}.', 'Given time, it {does}.']),
    yes: L(['Yes. {Link}', 'Yes, it can.'], ['Yes. {Link}', 'It can, yes.'], ['Yes. {Link}', 'It can.']),
    no: L(['No. It cannot do that.', 'No.'], ['No. That is beyond it.', 'No, never.'], ['No. That is not in its nature.', 'Never.']),
    unsure: L(['What it is known for: it {does}.', 'It is better known for this: it {does}.'], ['Better to know this: it {does}.', 'What it does best: it {does}.'], ['What it is known for is this: it {does}.', 'Watch for this instead: it {does}.']),
  },
  opposite: {
    info: L(['Its opposite is {opposite}.', 'The opposite would be {opposite}.'], ['Its opposite is {opposite}.', 'Turn it inside out and you find {opposite}.'], ['Its shadow twin is {opposite}.', 'Where it ends, {opposite} begins.']),
    none: L(['It has no clear opposite.', 'Nothing is its opposite.'], ['It has no opposite worth the name.', 'No clear opposite.'], ['Nothing stands against it.', 'It has no twin and no opposite.']),
  },
  length: {
    info: L(['It has {n} letters.', 'Its name is {n} letters long.'], ['Its name has {nPlain} letters.', 'Count its letters: {nWord}.'], ['Count its letters: {nWord}.', 'Its letters, counted, come to {nWord}.']),
  },
  syllables: {
    info: L(['Spoken aloud, its name has {beats}.', 'Say it aloud and you get {beats}.'], ['Spoken aloud, it has {beatsVeiled}.', 'Clap it out: {beatsVeiled}.'], ['Spoken, it lands in {beatsVeiled}.', 'Clap its name out and count: {beatsVeiled}.']),
  },
  rhyme: {
    info: L(['It rhymes with {rhyme}.', 'Say {rhyme}: it rhymes with that.'], ['Its name rhymes with {rhyme}.', 'Say {rhyme} and you are close to its sound.'], ['Its echo lives in {rhyme}.', 'Its name and {rhyme} would make a couplet.']),
    beats: L(['Its name has {beats}. Find its rhymes yourself.', 'Say it aloud and you get {beats}.'], ['Its name has {beatsVeiled}. The rhyme is yours to find.', 'Spoken aloud, it has {beatsVeiled}.'], ['Its name lands in {beatsVeiled}. The rhyme, you must find yourself.', 'Its echo is yours to find, in {beatsVeiled}.']),
    none: L(['Nothing common rhymes with it.', 'It has no easy rhymes.'], ['Poets would struggle to rhyme it.', 'No common rhyme.'], ['No poet has an easy rhyme for it.', 'It rhymes with almost nothing.']),
  },
  describe: {
    info: L(
      ['It is {kind}, and {life}.', 'It is {kind}. {Life}.'],
      ['You are hunting {kindVeiled}. {Life}.', 'Think {kindVeiled}. {Life}.'],
      ['It is {kindVeiled}, and {life}.', 'You seek {kindVeiled}. {Life}.'],
    ),
  },
};

/**
 * The second sentence: a detail that connects to the topic asked. Keyed by
 * source. Each source is only used when the word has that fact.
 */
export const DETAIL: Record<string, Lines> = {
  does: L(['It {does}.', 'Sometimes it {does}.'], ['Watch it and you would find that it {does}.', 'It {does}.'], ['Its habit is that it {does}.', 'Given the chance, it {does}.']),
  does2: L(['It also {does}.', 'It {does}, too.'], ['It also {does}.', 'And it {does}.'], ['And yet it {does}.', 'It also {does}.']),
  sound: L(['It makes {sound}.', 'You might hear {sound}.'], ['Listen for {sound}.', 'Its voice is {sound}.'], ['Its voice is {sound}.', 'When it speaks, it speaks in {sound}.']),
  touch: L(['It feels {touch}.', 'To the touch it feels {touch}.'], ['Pick it up and it would feel {touch}.', 'It feels {touch}.'], ['Under your hand it would feel {touch}.', 'It feels {touch}.']),
  material: L(['It is made of {material}.', 'It is mostly {material}.'], ['Its stuff is {material}.', 'It is made of {material}.'], ['Its body is {material}.', 'It is made of {material}.']),
  place: L(['You would find it {place}.', 'Look {place}.'], ['It keeps to places like this: {place}.', 'You would meet it {place}.'], ['It belongs {place}.', 'Seek it {place}.']),
  place2: L(['It can be found {place2} too.', 'You may also see it {place2}.'], ['It is just as happy {place2}.', 'It is also found {place2}.'], ['It knows other ground too: {place2}.', 'It is also found {place2}.']),
  use: L(['People use it to {use}.', 'It is used to {use}.'], ['People keep it to {use}.', 'Its work is to {use}.'], ['It exists to {use}.', 'Its purpose is to {use}.']),
  era: L(['{Era}.', 'As for its age, {era}.'], ['{Era}.', 'As for age, {era}.'], ['{Era}.', 'As for age, {era}.']),
  kind: L(['It is {kind}.', 'In short, it is {kind}.'], ['It is {kindVeiled}.', 'Think {kindVeiled}.'], ['It is {kindVeiled}.', 'You seek {kindVeiled}.']),
  cls: L(['It is {other}.', 'You could also call it {other}.'], ['It is also {other}.', 'It answers to {other} as well.'], ['It answers to {other} as well.', 'Another family name: {other}.']),
  color: L(['It is usually {color}.', 'Mostly {color}.'], ['It wears {color}.', 'Think of {color}.'], ['It wears {color}.', 'Its colour is {color}.']),
  shape: L(['Its shape: {shape}.', 'Picture it: {shape}.'], ['Picture it: {shape}.', 'Its shape is {shape}.'], ['Its outline is {shape}.', 'Draw it and you would draw this: {shape}.']),
  size: L(['It is {size}.', 'Size: {size}.'], ['It is {size}.', 'Picture it {size}.'], ['It is {size}.', 'In size it is {size}.']),
  sizeRange: L(['It ranges from {sizeLow} to {sizeHigh}.', 'Some are {sizeLow}, some {sizeHigh}.'], ['It comes {sizeLow}, and it comes {sizeHigh}.', 'From {sizeLow} to {sizeHigh}.'], ['It runs from {sizeLow} to {sizeHigh}.', 'It wears every size from {sizeLow} to {sizeHigh}.']),
  taste: L(['It tastes {taste}.', 'Taste it and you get {taste}.'], ['On the tongue it is {taste}.', 'It tastes {taste}.'], ['Your tongue would call it {taste}.', 'It tastes {taste}.']),
  smell: L(['It smells {smell}.', 'It has a smell: {smell}.'], ['Your nose would find it {smell}.', 'It smells {smell}.'], ['To a nose, it is {smell}.', 'It smells {smell}.']),
  motion: L(['{Motion}.', 'As for moving, {motion}.'], ['{Motion}.', 'As for moving, {motion}.'], ['{Motion}.', 'As for moving, {motion}.']),
  life: L(['{Life}.', 'And {life}.'], ['{Life}.', 'And {life}.'], ['{Life}.', 'And {life}.']),
  origin: L(['{Origin}.', 'And {origin}.'], ['{Origin}.', 'And {origin}.'], ['{Origin}.', 'And {origin}.']),
  power: L(['{Power}.', 'And {power}.'], ['{Power}.', 'Also, {power}.'], ['{Power}.', 'Also, {power}.']),
  part: L(['It has {part}.', 'Look for {part}.'], ['Look closely and you will find {part}.', 'It has {part}.'], ['It carries {part}.', 'Among its parts: {part}.']),
  related: L(['A word that goes with it: {related}.', 'Think of this: {related}.'], ['Its company: {related}.', 'A thread to pull: {related}.'], ['It walks beside this: {related}.', 'A thread for you: {related}.']),
  lore: L(['A fact: {lore}', 'Here is something true: {lore}'], ['The records say this: {lore}', 'One more thing: {lore}'], ['Remember this: {lore}', 'An old truth: {lore}']),
  kenning: L(['Think of it as {kenning}.', 'You could call it {kenning}.'], ['Some would call it {kenning}.', 'Picture {kenning}.'], ['It is {kenning}.', 'Call it {kenning}, and you would not be wrong.']),
  link: L(['{Link}', 'Here is the link: {link}'], ['The thread: {link}', '{Link}'], ['Here is the thread: {link}', '{Link}']),
};
