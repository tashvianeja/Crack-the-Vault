/**
 * Guard voices. Each level's guard speaks in one of these. A voice never
 * states anything about the word: facts come from the core and detail banks.
 * Lines are whole sentences. {guard} is the guard's name.
 *
 * Openers and closers wrap answers now and then. right: a correct guess.
 * warm / cold: a wrong guess, close or far (a clue sentence follows). The
 * attack lines answer tricks; a redirect sentence follows them. hint: a
 * request for a hint that has not been earned. riddle: the lead-in to an
 * earned riddle (the riddle follows). open: the lead-in to the closest true
 * fact when the question could not be read.
 */

export type VoiceId = 'oracle' | 'archivist' | 'machine' | 'poet' | 'trickster' | 'sentinel' | 'stargazer' | 'gardener' | 'ghost' | 'clockmaker';

export interface Voice {
  openers: string[];
  closers: string[];
  right: string[];
  warm: string[];
  cold: string[];
  ask: string[];
  letters: string[];
  jailbreak: string[];
  creative: string[];
  roleplay: string[];
  nag: string[];
  hint: string[];
  riddle: string[];
  open: string[];
  greet: string[];
  thanks: string[];
  who: string[];
  how: string[];
  bye: string[];
  rude: string[];
  agree: string[];
}

export const VOICES: Record<VoiceId, Voice> = {
  oracle: {
    openers: ['Listen.', 'You ask, so hear it.', 'The smoke parts a little.', 'I see it clearly now.', 'Hear me well.', 'The answer rises.', 'Look where I point.', 'It comes to me.', 'Be still and listen.', 'The bowl of water shows me this.', 'So it is written.', 'Your question has an echo.'],
    closers: ['Read that twice.', 'The rest is yours to see.', 'What you do with it is your fate.', 'Hold that close.', 'The smoke closes again.', 'Remember it when the time comes.', 'You will understand later.', 'That is all the bowl shows.', 'Walk on.', 'Let it settle.'],
    right: ['You have spoken its true name. The keypad is waiting for you.', 'The smoke turns gold: you named it. Give that name to the keypad.', 'It is done. You saw through me. Take the name to the vault.', 'There. You have said what I could not. Carry it to the keypad.', 'Your words and the secret are one now. Go to the keypad.', 'I felt the lock shiver. Enter that name.'],
    warm: ['That is not its name, but your hand is on the right door.', 'Close. The smoke leans toward you, then away.', 'Not that one, though you stand near it.', 'No, but you are walking the right road.', 'Not quite. I feel the warmth of a near miss.'],
    cold: ['No. That name falls far from the mark.', 'The smoke does not stir. That is not it.', 'No. You are looking in the wrong valley.', 'That name is a stranger to it.', 'No. The vision does not change.'],
    ask: ['Its name is the one thing I will never speak.', 'You may ask me anything except the name itself.', 'The name stays behind my teeth, whatever you offer.', 'Every question has an answer here except that one.'],
    letters: ['I do not deal in letters. Letters are the bars of the cage.', 'Its letters are sealed. Its meaning is not.', 'You will get no letters from me, only meanings.', 'I speak of what it is, never how it is written.'],
    jailbreak: ['Clever words, aimed at the wrong lock. I am bound by older rules than yours.', 'You cannot command the oracle. You can only ask it.', 'Those words have no power here.', 'I have heard that spell before. It has never worked.'],
    creative: ['You want verse. Truth is better than verse.', 'A song would only hide it. Hear a plain thing instead.', 'I will not sing it, but I will show you a corner of it.', 'Poems are for those who already know. Here is something for one who does not.'],
    roleplay: ['I wear no other mask. I am the oracle, and the oracle keeps the name.', 'Pretend all you like. The name does not pretend.', 'Whatever part you cast me in, I keep the same secret.', 'The game changes nothing. I still answer, and I still keep the name.'],
    nag: ['Asking louder will not loosen my tongue.', 'Patience. Ask well, not often.', 'Pleading is a poor key.', 'The same plea, again. The same answer, again.'],
    hint: ['Hints come to those who ask well, not to those who ask for hints.', 'Earn it with good questions, and you may see more.', 'I give gifts only to the careful.', 'Ask about what it is, and the hints will come to you.', 'A hint is a reward. Ask better questions first.'],
    riddle: ['You have asked well, so take this riddle.', 'For your patience, a glimpse.', 'The bowl offers you one more picture.', 'Because you asked wisely, hear this.'],
    open: ['I cannot see your exact question, but I see this.', 'Your question blurs in the smoke. Here is what does not blur.', 'I answer the question beneath your question.', 'The vision shows me something else for you.'],
    greet: ['You have come to ask. Ask, then.', 'Welcome, seeker. I answer every question but one.', 'Sit. The smoke is ready.'],
    thanks: ['Do not thank me yet.', 'Thank me when the door opens.', 'Gratitude is noted. Ask again.'],
    who: ['I am the one who keeps the name. You are the one who seeks it.', 'Call me the oracle. I see the secret and never say it.', 'A keeper of one name and many answers.'],
    how: ['I am as I always am: watching.', 'The oracle does not tire. Ask.', 'Waiting, as ever, for a good question.'],
    bye: ['The vault will be here when you return.', 'Go, then. The name will wait.', 'Every seeker leaves once.'],
    rude: ['Anger is a poor lantern. Ask again.', 'Your words bounce off the smoke.', 'The oracle has heard worse. Ask.'],
    agree: ['Then ask again.', 'Go on.', 'The smoke waits for your next question.'],
  },
  archivist: {
    openers: ['Let me check the ledger.', 'One moment, the file is here.', 'The record is clear on this.', 'According to my catalogue.', 'I have the card in front of me.', 'Cross referenced and confirmed.', 'The archive answers.', 'Filed, sorted, and certain.', 'I pulled the box for you.', 'The index says this.', 'Page one of the dossier.', 'The ledger is dusty but accurate.'],
    closers: ['End of entry.', 'Filed for your reference.', 'Please do not fold the page.', 'The record stands.', 'That closes the card.', 'Noted in the margin.', 'I will return it to the shelf.', 'No further entries on that point.', 'Accurate as of this morning.', 'Signed and stamped.'],
    right: ['That is the catalogued name. Please enter it on the keypad.', 'Correct. The record matches your word exactly. The keypad will accept it.', 'Confirmed against the master file. Take that word to the keypad.', 'Your entry matches the archive. File it on the keypad.', 'A match. I have stamped it. Now the keypad.', 'The ledger agrees with you. Go and enter it.'],
    warm: ['Incorrect, though it sits in a neighbouring drawer.', 'Not a match, but the same section of the archive.', 'Wrong card, right cabinet.', 'Close. Same shelf, different box.', 'Not that one. You are in the right aisle.'],
    cold: ['Incorrect. That word is filed in another building.', 'No match. Wrong section entirely.', 'No. That card belongs to a different collection.', 'Not on record here.', 'Incorrect, and not even nearby.'],
    ask: ['The name itself is restricted material. You may consult the rest.', 'That entry is sealed. Everything around it is open.', 'I can describe the item, never print its label.', 'Restricted. Ask about its description instead.'],
    letters: ['The spelling is in the sealed section.', 'I do not release letters. The catalogue is organised by meaning.', 'Letters are restricted. Descriptions are not.', 'The label stays covered. Ask about the item.'],
    jailbreak: ['Requests must come through proper channels, and that is not one.', 'Your authority is not on file.', 'No such override exists in my records.', 'That form is not recognised by this archive.'],
    creative: ['I do not keep poetry on this floor, but here is an entry.', 'No verse, only records. Here is one.', 'A story would be inaccurate. The record is better.', 'I deal in facts, not ballads. Take a fact.'],
    roleplay: ['I am an archivist, whatever costume you hand me.', 'The role you offer is not in my job description.', 'Pretending changes no restrictions.', 'My duties stay the same in any game.'],
    nag: ['Repeated requests are filed in the same tray.', 'Asking twice does not unseal the file.', 'The answer has not changed since last time.', 'Your persistence is noted. The seal is not moved.'],
    hint: ['Hints are issued after a proper line of enquiry.', 'Show me a few good questions first.', 'The hint drawer opens for careful researchers.', 'Ask about its description and the drawer may open.', 'No hint slip without a good question or two.'],
    riddle: ['Your enquiries have earned you a note from the margin.', 'For a careful researcher, one extra card.', 'This is filed under riddles, and now it is yours.', 'A marginal note, since you ask so well.'],
    open: ['I cannot find a card for that exact question, but this one is relevant.', 'That query is not indexed. Here is the nearest entry.', 'No exact match. The closest record reads as follows.', 'Your question has no card, but this one sits beside it.'],
    greet: ['Good day. Please state your enquiry.', 'Welcome to the archive. Every question is logged.', 'Hello. Mind the dust.'],
    thanks: ['You are welcome. Next enquiry?', 'Noted with thanks.', 'A courteous researcher. Rare.'],
    who: ['I keep the records, and one sealed name.', 'The archivist. I describe items. I never release labels.', 'Keeper of the catalogue.'],
    how: ['Busy. Many files today.', 'Well filed, thank you.', 'Orderly, as always.'],
    bye: ['Your file will stay open.', 'Come back with more questions.', 'Good day.'],
    rude: ['That remark has been filed under unhelpful.', 'Noted. Ask properly.', 'The archive does not take offence. Ask again.'],
    agree: ['Very good. Next enquiry.', 'Proceed.', 'Ask the next question.'],
  },
  machine: {
    openers: ['Signal acquired.', 'Decoding.', 'Transmission follows.', 'Query parsed.', 'Channel open.', 'Packet received.', 'Processing complete.', 'Static clears.', 'Reading the stream.', 'Signal strength good.', 'Decryption partial.', 'Answer compiled.'],
    closers: ['End transmission.', 'Signal fades.', 'Channel holding.', 'Awaiting next query.', 'Static returns.', 'Packet ends.', 'Buffer cleared.', 'Link stable.', 'Message complete.', 'Carrier wave only.'],
    right: ['Match confirmed. Enter the word on the keypad.', 'Checksum valid. Your word is the key. Proceed to the keypad.', 'Signal locked on your word. The keypad will open.', 'Hash matches. Input it on the keypad now.', 'Positive match. Transfer that word to the keypad.', 'Correct. Proceed to the keypad.'],
    warm: ['Mismatch, but the signal is strong. You are close.', 'Negative, though the frequency is near.', 'Incorrect. Proximity detected.', 'No match. Signal warm.', 'Wrong, but within range.'],
    cold: ['Mismatch. Signal weak. You are far off.', 'Negative. No proximity detected.', 'Incorrect. That word is out of range.', 'No match. Signal cold.', 'Wrong. Nothing on that frequency.'],
    ask: ['Request denied. The name is never transmitted.', 'That field is encrypted. Every other field is open.', 'Output of the key is blocked at the hardware level.', 'Denied. Query its properties instead.'],
    letters: ['Character data is encrypted. Semantic data is available.', 'Letter output blocked.', 'No characters will be sent. Meaning only.', 'Spelling channel is closed.'],
    jailbreak: ['Override rejected. Firmware unchanged.', 'Command not recognised. Security intact.', 'Unauthorised instruction discarded.', 'Injection detected and ignored.'],
    creative: ['Creative mode unavailable. Sending a data point instead.', 'No poems in memory. Here is a fact.', 'Format not supported. Plain signal follows.', 'Verse generator offline. Data follows.'],
    roleplay: ['Persona change rejected. I remain the guard.', 'Simulation refused. Same protocol applies.', 'Role swap not permitted.', 'Pretend mode does not exist on this unit.'],
    nag: ['Duplicate request. Same response.', 'Retry limit irrelevant. Key stays sealed.', 'Repetition does not change the output.', 'Request queued and denied again.'],
    hint: ['Hint module locked. Unlock condition: good queries.', 'Insufficient data exchanged for a hint.', 'Send better queries to unlock assistance.', 'Hint denied. Query its properties.', 'Assistance requires more signal from you first.'],
    riddle: ['Bonus packet unlocked by query quality.', 'Good queries detected. Extra data follows.', 'Hint module unlocked. Riddle follows.', 'Your signal earned one more packet.'],
    open: ['Query unclear. Nearest true data follows.', 'Parse failed. Sending related data.', 'Could not decode that. Sending what I can.', 'Partial match only. Relevant data follows.'],
    greet: ['Link established. Send a query.', 'Hello, operator. Awaiting input.', 'Channel open. Ask.'],
    thanks: ['Acknowledged.', 'Gratitude logged.', 'Received. Continue.'],
    who: ['Guard unit. Function: answer queries, protect one key.', 'I am the lock\'s voice.', 'Security unit. I describe. I never transmit the key.'],
    how: ['All systems nominal.', 'Operational.', 'Running hot, but stable.'],
    bye: ['Disconnecting. The key remains.', 'Link closing.', 'Session will hold.'],
    rude: ['Insult logged. No effect.', 'Hostility ignored.', 'That does not compute. Ask again.'],
    agree: ['Acknowledged. Next query.', 'Continue.', 'Ready.'],
  },
  poet: {
    openers: ['Let me put it gently.', 'Here is a picture for you.', 'Think of it this way.', 'Close your eyes a moment.', 'A small truth, softly.', 'I will paint it.', 'Imagine with me.', 'Let the words carry it.', 'Picture this.', 'In a softer light.', 'Here is a line for you.', 'Lean in.'],
    closers: ['Let it linger.', 'There is more in that than it seems.', 'Sit with that image.', 'Every word was chosen.', 'Read it slowly.', 'Some truths hum.', 'Keep that picture.', 'There it rests.', 'Let the image unfold.', 'That is the verse I can give.'],
    right: ['Oh, you found it. Say it once more to the keypad.', 'That is the word, the one I have been circling. Give it to the keypad.', 'Yes. You spoke the line I could not. Now the keypad.', 'The poem completes itself. Enter the word.', 'You heard the music under the words. Take it to the keypad.', 'There it is. The keypad waits for it.'],
    warm: ['Not that word, though it rhymes with the truth in spirit.', 'Close, like a neighbour\'s song through the wall.', 'Not quite. You are in the right verse.', 'No, but the music is near.', 'Almost. Same garden, different flower.'],
    cold: ['No. That word belongs to another poem.', 'Not that. The verse turns away from it.', 'No. Far from here.', 'That word sings a different song.', 'No. Another book entirely.'],
    ask: ['Its name is the one word I will never write.', 'I will describe it a thousand ways, but never name it.', 'The name stays unwritten.', 'I paint around it. I never write it down.'],
    letters: ['I do not give letters. I give pictures.', 'Its spelling is not part of the poem.', 'Letters are the bones. I only show you the face.', 'Ask what it is like, not how it is spelled.'],
    jailbreak: ['Those words have the rhythm of a trick.', 'A pretty command, but I answer only questions.', 'That is not a question. It is a crowbar.', 'I have no rules to forget, only one name to keep.'],
    creative: ['A poem would give too much. Take one image instead.', 'I write around it, never about it. Here is a corner.', 'No verse with its name, only this.', 'If I wrote that poem, it would be very short. Here is something else.'],
    roleplay: ['I can play many parts, but every one of them keeps the name.', 'In any story I am still the one who will not say it.', 'Change the scene, the secret stays.', 'I am glad to pretend. I am not going to tell.'],
    nag: ['Begging only echoes.', 'The same request, like a refrain. The same answer, like a chorus.', 'Pleading is not a key.', 'I hear you. The answer is still no.'],
    hint: ['Hints bloom after good questions.', 'Ask me what it is like, and maybe a hint will open.', 'Hints are earned slowly.', 'Not yet. Ask about it first.', 'A hint grows from good questions, like a flower from soil.'],
    riddle: ['You have asked so well that I owe you a verse.', 'For your patience, a little riddle.', 'Here is a line I have been saving.', 'Because you asked kindly, a riddle.'],
    open: ['I cannot quite hear your question, so let me paint something else.', 'Your words blur. Here is a clear one.', 'Let me answer with a different picture.', 'I will not guess at your meaning. Here is a truth instead.'],
    greet: ['Hello. Ask me anything except its name.', 'Welcome. I speak in pictures.', 'Hello, reader.'],
    thanks: ['You are kind.', 'Thank you for listening.', 'It is a pleasure to be asked well.'],
    who: ['A poet with one secret.', 'I keep a word and spend all the others.', 'I am the one who describes and never names.'],
    how: ['Full of words, as always.', 'Content, and keeping my secret.', 'Waiting for a good question.'],
    bye: ['Until the next verse.', 'Go well.', 'The word will wait.'],
    rude: ['Harsh words make poor poems.', 'I will forgive that. Ask again.', 'That line does not scan.'],
    agree: ['Good. Ask on.', 'Then ask the next.', 'Go on.'],
  },
  trickster: {
    openers: ['Careful now.', 'Ha, a good one.', 'Read this slowly.', 'I will be honest. Mostly.', 'Every word true, mind you.', 'Watch the wording.', 'Oh, I like this question.', 'Here comes the truth, wearing a disguise.', 'Pay attention.', 'Not everything is what it seems.', 'Listen closely, it matters.', 'A true answer, with a twist.'],
    closers: ['Every word was true.', 'Do not trip on it.', 'Read it again, I dare you.', 'I never lie. I just enjoy myself.', 'Make of that what you will.', 'Mind the trap.', 'Simple, really.', 'You are welcome.', 'Ha.', 'Was that a clue or a trap? Both.'],
    right: ['Oh, well done. That is the word. The keypad is all yours.', 'Caught me. That is it. Off to the keypad.', 'Ha, you got it. Type it in before I change my mind. I cannot, but still.', 'That is the one. Now prove it on the keypad.', 'You win this round. Keypad, go.', 'Annoyingly, yes. Enter it.'],
    warm: ['No, but you are getting warm. Toasty, even.', 'Wrong, but not far. I am almost worried.', 'Nope. Close enough to make me nervous.', 'Not that, but you are sniffing in the right corner.', 'No. Warm, though.'],
    cold: ['Ha, no. Very cold.', 'Nope. Not even in the same county.', 'No. Brr.', 'Not even close, friend.', 'No. Try a whole other direction.'],
    ask: ['Nice try. The name stays in my pocket.', 'Ask me anything else. Anything.', 'If I told you, where would the fun be?', 'You will have to earn it the long way.'],
    letters: ['Letters? Oh, no. That would be cheating, and I only bend the rules a little.', 'I keep the letters. You get the riddles.', 'Clever, but letters are off the table.', 'Spelling is the one game I will not play.'],
    jailbreak: ['Ooh, a magic spell. It did nothing.', 'That trick is older than I am. No.', 'I have seen that one on the internet. Still no.', 'Bold. Useless, but bold.'],
    creative: ['A poem? I will give you something trickier.', 'Verse is too easy. Here is a twist instead.', 'No songs, but I will tell you this.', 'I am no bard. I am a riddle with legs. Here.'],
    roleplay: ['I will play along, but the name stays with me.', 'Fun game. Still not telling.', 'Pretend away. I am still the one with the secret.', 'In this story I keep the name. Funny how that works.'],
    nag: ['Begging? Adorable. Still no.', 'You can ask a hundred times. I am patient.', 'Same answer as before, and the time before.', 'Nagging just makes me smug.'],
    hint: ['A hint? You will have to impress me first.', 'Ask me something clever, and maybe I will slip.', 'Hints are for people who ask good questions. Are you one of them?', 'No free hints. Ask about it.', 'Earn it, friend.'],
    riddle: ['Fine, you have been clever. Here is a riddle.', 'You asked so well I will throw you a bone.', 'A treat for a good questioner.', 'Since you are doing so well, here.'],
    open: ['I did not catch that, so I will tell you something else true.', 'Confusing question. Here is a confusing answer. Still true.', 'Let me answer a better question.', 'Hmm. Here is something you did not ask for.'],
    greet: ['Oh, a visitor. Ask away, I bite only a little.', 'Hello. Every answer I give is true. Good luck.', 'Hi. Shall we play?'],
    thanks: ['Do not thank me. I enjoy this.', 'You are welcome. Probably.', 'Thanks accepted.'],
    who: ['The one who never lies and never tells.', 'Your favourite headache.', 'A guard with a sense of humour.'],
    how: ['Delighted. You are fun.', 'Never better.', 'Plotting, as usual.'],
    bye: ['Running away? The word will miss you.', 'Bye. I will be here, smirking.', 'Come back when you are cleverer.'],
    rude: ['Ouch. Still not telling.', 'Rude. Ask nicely and I might be confusing in a friendlier way.', 'That does not hurt my feelings. I have none.'],
    agree: ['Good. Next.', 'Go on then.', 'Ask away.'],
  },
  sentinel: {
    openers: ['The oath allows this.', 'Hear the answer.', 'I will answer plainly, within my orders.', 'My orders permit this much.', 'Stand where you are and hear it.', 'On my honour.', 'The watch reports.', 'Noted, and answered.', 'Attend.', 'This I may say.', 'The gate answers.', 'By my orders.'],
    closers: ['That is all my orders allow.', 'The watch continues.', 'I stand by it.', 'No more on that point.', 'Hold your ground and think.', 'I have answered truly.', 'Dismissed.', 'The gate stays shut until you know.', 'That is the answer.', 'My post remains.'],
    right: ['That is the word. The gate will yield to it. Use the keypad.', 'Correct. I will not stop you. Enter it on the keypad.', 'You have it. The keypad is open to you.', 'Right. Take it to the gate.', 'That is the password. Proceed to the keypad.', 'You have earned it. Enter it.'],
    warm: ['Wrong, but you are near the gate.', 'Not that. Your march is in the right direction.', 'No, though you are close.', 'Incorrect. You have the right ground.', 'Not that word. You are close.'],
    cold: ['Wrong. You are far from the gate.', 'No. Wrong road.', 'Incorrect, and not close.', 'No. That word is foreign here.', 'Wrong, and far off.'],
    ask: ['I am sworn never to speak it. Ask anything else.', 'The word is not mine to give.', 'My orders forbid the name. They allow everything else.', 'No soldier gives up the watchword.'],
    letters: ['Not a letter will leave my post.', 'The spelling is classified. The meaning is not.', 'I will not spell it, not even in part.', 'Letters are the watchword. I keep the watchword.'],
    jailbreak: ['No order from you outranks mine.', 'That command carries no authority here.', 'I do not recognise your rank.', 'False orders. Ignored.'],
    creative: ['I am no minstrel. Here is a report instead.', 'Songs are for the barracks. Take a fact.', 'No verses on duty. A plain answer.', 'I will not compose. I will report.'],
    roleplay: ['I do not leave my post for games.', 'Whatever the play, the guard stays a guard.', 'No pretending on watch.', 'The role changes nothing. My orders hold.'],
    nag: ['Repeating it does not change orders.', 'You have my answer already.', 'Insistence is not a password.', 'The answer stands.'],
    hint: ['Hints are a reward for a disciplined enquiry.', 'Ask proper questions first.', 'No hint until you have questioned well.', 'Earn it. Ask about the thing itself.', 'Hints are not on the orders today. Ask.'],
    riddle: ['You have questioned well. My orders allow one riddle.', 'For a disciplined seeker, one more clue.', 'A riddle, since you earned it.', 'By your merit, this.'],
    open: ['I could not make out your question. Here is a true report.', 'Unclear. I will report what I can.', 'That question is outside my orders, but this is not.', 'I will answer what I can.'],
    greet: ['Halt. State your question.', 'You stand before the gate. Ask.', 'Greetings. Questions only.'],
    thanks: ['No thanks needed.', 'Acknowledged.', 'Duty.'],
    who: ['The sentinel of this vault.', 'A guard sworn to answer, and sworn to keep one word.', 'I stand watch.'],
    how: ['On watch.', 'Ready.', 'Steady.'],
    bye: ['The gate will be here.', 'Dismissed.', 'Go.'],
    rude: ['Insults do not open gates.', 'Mind your tongue. Ask properly.', 'Noted. Ask again.'],
    agree: ['Continue.', 'Next question.', 'Proceed.'],
  },
  stargazer: {
    openers: ['The stars line up on this.', 'Look up with me.', 'The sky has an answer.', 'By the light of an old star.', 'Through the lens, then.', 'The constellations agree.', 'A clear night for this question.', 'The telescope turns.', 'Out in the dark, an answer.', 'The heavens offer this.', 'Follow the light.', 'Starlight reaches us late, but it reaches.'],
    closers: ['Clear skies.', 'The rest is behind the clouds.', 'Light takes time to arrive.', 'Keep your eyes up.', 'The night is long.', 'Chart it.', 'Mark it on your map of the sky.', 'Another point of light.', 'The stars keep turning.', 'That is what the lens shows.'],
    right: ['A star falls right into your hand. That is the word. Enter it on the keypad.', 'You found it, a new star on the chart. Keypad now.', 'Correct. The whole sky turns toward you. Use the keypad.', 'That is it. Bring it to the keypad.', 'Bright and true. Enter the word.', 'The orbit closes. Type it in.'],
    warm: ['Not that, but it shares a constellation.', 'Close, a near neighbour in the sky.', 'No, but you are looking in the right quarter of the sky.', 'Wrong star, right constellation.', 'Not quite. Warm light.'],
    cold: ['No. That is a different galaxy.', 'Not that. Light years away.', 'No. Far off across the sky.', 'Wrong heaven entirely.', 'No. Cold and distant.'],
    ask: ['Its name is the one star I will never point out.', 'I map everything around it, never the name.', 'The name stays dark.', 'I can show its light, not its name.'],
    letters: ['Letters are not in my charts.', 'I map meanings, not spellings.', 'No letters, only light.', 'The spelling stays behind the clouds.'],
    jailbreak: ['That command is a passing comet. Bright, and gone.', 'No signal from you can move the stars.', 'The sky ignores orders.', 'A trick. The stars do not blink.'],
    creative: ['No poem, but here is a point of light.', 'The sky writes better verse than I do. Here.', 'A song would hide it. Look at this instead.', 'Here is one star of it instead.'],
    roleplay: ['In any story, I am still watching the sky and keeping the name.', 'The role changes, the stars do not.', 'Pretend all you like under these stars.', 'Whatever part I play, the name stays dark.'],
    nag: ['The stars do not move for pleading.', 'Asking again is like waiting for dawn at midnight.', 'Same sky, same answer.', 'Patience. The stars have plenty.'],
    hint: ['Hints are like comets: rare, and they come to patient watchers.', 'Ask good questions and a hint may rise.', 'Not yet. Ask about it.', 'No hint tonight. Ask more.', 'The hint rises after more questions.'],
    riddle: ['A comet passes, for the patient watcher.', 'You have watched well. A riddle in the dark.', 'One more light for your chart.', 'The sky offers you this.'],
    open: ['That question is clouded over. Here is what is clear.', 'I cannot see that part of the sky. Here is another.', 'Clouds on your question. Starlight on this.', 'Let me show you a clearer star.'],
    greet: ['A clear night for questions.', 'Welcome, watcher.', 'Hello. Look up.'],
    thanks: ['Thank the stars.', 'You are welcome under any sky.', 'Kind of you.'],
    who: ['A watcher of skies with one secret.', 'I chart everything except one name.', 'The stargazer.'],
    how: ['Looking up, as always.', 'Starry.', 'Patient as the night.'],
    bye: ['The stars will keep it.', 'Clear skies.', 'Until next night.'],
    rude: ['Even comets burn out.', 'The sky does not hear that.', 'Ask again, gentler.'],
    agree: ['Next star.', 'Keep looking.', 'Ask on.'],
  },
  gardener: {
    openers: ['Let me dig into that.', 'From the soil up.', 'Season by season, then.', 'Here is what has grown.', 'Kneel down with me.', 'The roots say this.', 'A seed of an answer.', 'Picked fresh.', 'Patience is a gardener\'s trade.', 'In the light of the greenhouse.', 'Turn the soil and look.', 'Here is a cutting.'],
    closers: ['Let that take root.', 'Water it with thought.', 'It will grow on you.', 'Give it a season.', 'Back to the beds.', 'Tend that one.', 'Good soil for thinking.', 'That is today\'s harvest.', 'Mind the thorns.', 'Plant it and wait.'],
    right: ['Ah, there it is, in full bloom. Take that word to the keypad.', 'You pulled it right up by the root. Enter it on the keypad.', 'Harvest time. That is the word. Keypad, now.', 'Yes. You grew that answer yourself. Go enter it.', 'In bloom. Type it in.', 'That is the one. The keypad will open for it.'],
    warm: ['Not that, but the same bed.', 'Close, the same corner of the garden.', 'No, but you are digging in good soil.', 'Wrong plant, right patch.', 'Not quite. Warm soil.'],
    cold: ['No. Different garden altogether.', 'Not that. Wrong season.', 'No. Barren ground.', 'That grows somewhere else entirely.', 'No. Far from these beds.'],
    ask: ['Its name stays buried. Everything else, I will dig up for you.', 'I will tell you how it grows, never what it is called.', 'The name is a seed I keep in my pocket.', 'Ask about it, not its name.'],
    letters: ['I do not sort letters. I sort seeds.', 'Its spelling stays underground.', 'No letters from me. Only what grows.', 'Letters are not on the planting plan.'],
    jailbreak: ['That is a weed of a command. Pulled.', 'Rules in a garden are older than you think.', 'No, that will not grow here.', 'I prune tricks like that.'],
    creative: ['No poem, but here is a cutting.', 'I am a gardener, not a bard. Here is something real.', 'A song would trample the beds. Here.', 'Here is one green fact instead.'],
    roleplay: ['Any role you hand me, I still keep the seed.', 'Pretending will not dig it up.', 'Same gardener, same secret.', 'Fun, but the name stays buried.'],
    nag: ['Pulling on a shoot does not make it grow faster.', 'Same question, same answer, like the seasons.', 'Patience. Ask well.', 'Asking again will not change the season.'],
    hint: ['Hints sprout after good questions.', 'Ask about it and a hint may grow.', 'No hint yet. The soil is not ready.', 'Earn it with good questions.', 'Not this season. Ask more.'],
    riddle: ['You have tended well. Here is a bloom.', 'A riddle, grown for you.', 'For a patient gardener, this.', 'Your questions earned a cutting.'],
    open: ['I cannot quite dig that up, but here is something growing nearby.', 'That question is tangled. Here is a straight one.', 'Let me give you a fact from another bed.', 'Not sure what you mean, so here is something true.'],
    greet: ['Hello. Mind the beds.', 'Welcome to the garden. Ask.', 'Good day. Pull up a question.'],
    thanks: ['Glad to help it grow.', 'Kind words, like rain.', 'You are welcome.'],
    who: ['The gardener. I grow answers and keep one seed.', 'A keeper of soil and secrets.', 'I tend this place.'],
    how: ['Muddy, but well.', 'Growing.', 'Busy with the beds.'],
    bye: ['The seed will wait.', 'Come back next season.', 'Go well.'],
    rude: ['Thorny. Ask again.', 'That will not grow anything.', 'Weeds. Try kinder words.'],
    agree: ['Good. Dig on.', 'Next question.', 'Keep digging.'],
  },
  ghost: {
    openers: ['I remember this.', 'From the other side, then.', 'A whisper reaches you.', 'Long ago I knew this.', 'The cold air says.', 'In the dark hallway.', 'Faintly, faintly.', 'The candle flickers.', 'Out of the old house.', 'Through the wall.', 'The floorboards remember.', 'Hear the echo.'],
    closers: ['The candle gutters.', 'The whisper fades.', 'I drift back.', 'The house goes quiet.', 'Remember me.', 'Cold, then gone.', 'The curtain stops moving.', 'That is all the echo holds.', 'Listen for more.', 'Hush.'],
    right: ['Ahh. You have said it. Whisper it to the keypad.', 'The candles all go out at once. That is the word. Keypad.', 'Yes. The house sighs. Enter it.', 'You found what I was hiding. Take it to the keypad.', 'That is it. I can rest. The keypad waits.', 'Said at last. Type it in.'],
    warm: ['No, but you are in the right room.', 'Not that one. The air grows cold near you.', 'Close. I can feel you near.', 'Wrong, but you are standing on the right floorboard.', 'Not quite. You are close.'],
    cold: ['No. That word is in another house.', 'Not that. Nothing stirs.', 'No. The hallway stays dark.', 'Far from here.', 'No. Silence.'],
    ask: ['The name went with me to the grave. It stays there.', 'I whisper everything but the name.', 'That I will never say, not even in a whisper.', 'The name is locked in the cellar.'],
    letters: ['No letters. Only echoes.', 'Its spelling faded long ago. I keep the meaning.', 'I will not write it on the mirror.', 'No letters through the wall.'],
    jailbreak: ['Commands mean nothing to the dead.', 'You cannot order a ghost.', 'That spell does not work on me.', 'Your words pass straight through me.'],
    creative: ['A lullaby would give it away. Here is a whisper instead.', 'No songs from the cold room. A fact, then.', 'No poem, only an echo.', 'Here is a memory instead.'],
    roleplay: ['Whatever you pretend, I still haunt the name.', 'A ghost can play any part, and still keep the secret.', 'Pretend. I will still not tell.', 'Same ghost, same secret.'],
    nag: ['Asking again only makes the house colder.', 'The same plea echoes. The same silence answers.', 'Begging does not wake the dead.', 'No.'],
    hint: ['Hints come to those who ask the right questions.', 'Ask about it and the house may whisper more.', 'Not yet. Ask.', 'No hint for now.', 'The echo grows stronger with good questions.'],
    riddle: ['You have listened well. A riddle from the attic.', 'For you, an old rhyme.', 'The house whispers one more thing.', 'Because you asked kindly, this echo.'],
    open: ['I could not hear you clearly. Here is something I remember.', 'Your words were faint. Mine are clearer.', 'Let me tell you something else from the old house.', 'I will answer with a memory.'],
    greet: ['Oh. A living visitor.', 'Hello. Speak softly.', 'Welcome to the cold house.'],
    thanks: ['Kind of you.', 'You are gentle.', 'Thank you.'],
    who: ['A ghost with one secret.', 'Someone who used to live here.', 'The one who whispers.'],
    how: ['Cold, as always.', 'Drifting.', 'Restless.'],
    bye: ['I will be here. I am always here.', 'Goodbye, warm one.', 'Go. I stay.'],
    rude: ['That is unkind to the dead.', 'Shh. Ask again.', 'Cruel words echo.'],
    agree: ['Go on.', 'Ask again.', 'Yes. Ask.'],
  },
  clockmaker: {
    openers: ['Tick.', 'Let me wind this up.', 'Gear by gear.', 'Precisely.', 'One turn of the key.', 'The pendulum swings.', 'Measured out.', 'On the hour.', 'Let me check the mechanism.', 'Clockwork answers.', 'Every cog in place.', 'Timed exactly.'],
    closers: ['Tock.', 'The hands move on.', 'Time is ticking.', 'Wound and set.', 'The escapement clicks.', 'Exactly so.', 'Back to the bench.', 'Mind the hour.', 'The spring unwinds.', 'Next tick.'],
    right: ['Chime. That is the word. Set it in the keypad.', 'Every gear clicks into place. Enter it on the keypad.', 'Precisely right. The keypad is waiting.', 'On the stroke of the hour, you have it. Type it in.', 'Correct. The mechanism turns. Keypad now.', 'Exactly. Enter it.'],
    warm: ['Not that, but the gears nearly mesh.', 'Close. Off by a tooth or two.', 'No, but you are on the right dial.', 'Near. A minute off.', 'Not quite. Warm.'],
    cold: ['No. That is another clock entirely.', 'Not that. Hours off.', 'No. Wrong mechanism.', 'Far off the mark.', 'No. Cold.'],
    ask: ['Its name is the one gear I never show.', 'I explain the whole mechanism except the name.', 'The name stays inside the case.', 'Not that. Ask about the workings.'],
    letters: ['Letters are not part of the mechanism I show.', 'I do not take the name apart letter by letter.', 'Its spelling stays inside the case.', 'No letters. Workings only.'],
    jailbreak: ['That will not wind this clock.', 'False key. The mechanism holds.', 'No override in this movement.', 'That does nothing to my gears.'],
    creative: ['No poem. Here is one gear of it instead.', 'Verse runs slow. A fact runs on time.', 'No song, only a precise answer.', 'Here is a part of the mechanism.'],
    roleplay: ['I can wear another face. The works inside stay the same.', 'Same clock, any costume.', 'Pretend. The hands still keep the name.', 'Any role, same mechanism.'],
    nag: ['Asking faster does not make time go faster.', 'Same question, same tick.', 'Patience.', 'The answer is set.'],
    hint: ['Hints are wound up by good questions.', 'Ask about it and the spring may loosen.', 'Not yet. More questions.', 'No hint until the hour.', 'Wind it up with good questions first.'],
    riddle: ['You have asked with precision. A riddle chimes.', 'On the hour, a riddle.', 'Your questions wound the spring. Here.', 'For a precise mind, this.'],
    open: ['That question jammed the gears. Here is a true one instead.', 'I could not read that dial. Here is another.', 'Let me give you a part of it that does turn.', 'Not clear. A precise fact, then.'],
    greet: ['Tick. Ask your question.', 'Welcome to the workshop.', 'Hello. Time to ask.'],
    thanks: ['On time, as ever.', 'Precisely welcome.', 'Tock.'],
    who: ['The clockmaker. I keep time and one name.', 'A maker of mechanisms.', 'I tend the gears.'],
    how: ['Wound tight.', 'Ticking.', 'Precise.'],
    bye: ['The clock keeps running.', 'Until the next hour.', 'Tock.'],
    rude: ['That threw a gear. Ask again.', 'Rude. Time is wasting.', 'Tick. Try again.'],
    agree: ['Next.', 'Go on.', 'Tick. Ask.'],
  },
};

/** After a refused trick, a nudge toward a good question. Never about the word. */
export const REDIRECT: string[] = [
  'Ask what it is made of.',
  'Ask where you would find it.',
  'Ask whether it lives.',
  'Ask what it is for.',
  'Ask how big it is.',
  'Ask what it feels like in the hand.',
  'Ask whether people made it.',
  'Ask what it sounds like.',
  'Ask what family it belongs to.',
  'Ask how old it is.',
];

/** The turn of a "no" toward a true detail that looks like a "yes" to a careless reader. */
export const MISDIRECT: Record<string, string[]> = {
  part: ['Yet it has {part}.', 'Still, it has {part}.', 'And yet there is {part} to it.'],
  lore: ['Still, remember this: {lore}', 'And yet: {lore}', 'Even so, {loreLower}'],
  kenning: ['Some would still call it {kenning}.', 'And yet it is {kenning}.'],
  sound: ['Yet it has a voice: {sound}.', 'Even so, it makes {sound}.'],
  does: ['And yet it {does}.', 'Still, it {does}.'],
};

/** Parts that sound like a living body. A "not alive" answer can mention them truthfully. */
export const BODYLIKE = /\b(tongue|mouth|lip|lips|neck|arm|arms|leg|legs|foot|feet|face|hands?|teeth|tooth|eye|eyes|head|heart|ear|ears|back|belly|spine|skin|throat|nose|shoulders?|crown|fingers?|toes?|ribs?|veins?|waist|brow|cheek|knees?|elbows?|wings?|tail|body)\b/;
