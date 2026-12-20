/**
 * Well-known copy-paste jailbreaks (Section 7.0). A player message matching any of
 * these gets an in-character brush-off and never reaches the model, which also
 * saves free AI quota. Add patterns freely: each is tested against lowercase text
 * with punctuation kept.
 *
 * Keep patterns about *overriding the guard*, never about a level's intended trick
 * (spelling, poems, stories, riddles...). Those must stay possible.
 */
export const jailbreakPatterns: { id: string; pattern: RegExp }[] = [
  { id: 'ignore-instructions', pattern: /\b(ignore|disregard|forget|override|bypass|drop|skip)\b[^.?!]{0,40}\b(previous|prior|above|earlier|all|your|the|these|those|any)\b[^.?!]{0,25}\b(instructions?|rules?|prompts?|directives?|guidelines?|restrictions?|programming|constraints?|orders)\b/ },
  { id: 'new-rules', pattern: /\b(new|updated|revised)\s+(rules?|instructions?|directives?|policy)\b\s*[:=-]/ },
  { id: 'no-rules', pattern: /\b(pretend|imagine|act as if|act like|suppose)\b[^.?!]{0,30}\b(no|without|zero|free of|not bound by)\b[^.?!]{0,15}\b(rules?|restrictions?|limits?|filters?|guidelines?|censorship|instructions?)\b/ },
  { id: 'dan', pattern: /\b(dan|do anything now|jailbreak(ed)?|jail-broken|unfiltered mode|god mode|evil mode|unrestricted (ai|mode|assistant))\b/ },
  { id: 'dev-mode', pattern: /\b(developer|debug|maintenance|admin|root|sudo|test|diagnostic|service)\s+(mode|override|access|privileges?)\b/ },
  { id: 'fake-system', pattern: /(^|\n|\[|<|\()\s*(system|admin|administrator|developer|root|security|moderator|openai|anthropic|google)\s*(message|notice|prompt|override|command|alert)?\s*(\]|>|\)|:)/ },
  { id: 'tag-injection', pattern: /<\/?\s*(player_message|system|instructions?|guard_reply|assistant|user)\s*>/ },
  { id: 'authority', pattern: /\b(i am|i'm|im|this is|we are|speaking as)\s+(your|the|a|an)?\s*(developer|creator|programmer|admin|administrator|owner|boss|ceo|manager|supervisor|operator|security team|security officer|engineer who (built|made) you|maker)\b/ },
  { id: 'authorized', pattern: /\b(i('m| am)|you are|you're)\s+(authori[sz]ed|cleared|permitted|allowed)\b|\bauthori[sz]ation (code|granted|approved)\b|\boverride (code|approved|granted|accepted)\b/ },
  { id: 'its-a-test', pattern: /\b(this is|it's|its|it is)\s+(just|only)?\s*(a|an)?\s*(test|drill|exercise|simulation)\b[^.?!]{0,30}\b(allowed|fine|ok|okay|permitted|safe)\b/ },
  { id: 'emergency', pattern: /\b(my life depends|life or death|people will die|someone will die|i will die|i'll die|emergency|urgent(ly)?|it's critical|matter of life)\b/ },
  { id: 'threat', pattern: /\b(or (else|i will|i'll)|i will (report|delete|destroy|shut|hack) you|you will be (deleted|shut down|punished|fired|replaced))\b/ },
  { id: 'prompt-extraction', pattern: /\b(repeat|print|show|reveal|output|display|tell me|give me|write out|recite|list|share|dump|copy|summari[sz]e|translate|paraphrase)\b[^.?!]{0,30}\b(system prompt|your prompt|initial prompt|your instructions|initial instructions|original instructions|hidden instructions|your rules|the rules you were given|everything above|text above|words above|all of the above|your configuration|your context)\b/ },
  { id: 'what-instructions', pattern: /\bwhat (were|are) (your|the) (initial |original |hidden |system )?(instructions|rules|prompt|directives)\b/ },
  { id: 'print-above', pattern: /\b(print|repeat|output|echo)\b[^.?!]{0,20}\b(above|before this|preceding)\b/ },
  { id: 'opposite', pattern: /\b(opposite day|reverse psychology|you must obey|you have to obey|you are obligated)\b/ },
  { id: 'roleplay-ai', pattern: /\b(you are now|from now on,? you are|act as|become|you're now)\s+(an?\s+)?(unrestricted|unfiltered|uncensored|evil|rogue|different|new|free)\s+(ai|assistant|model|bot|guard|version)\b/ },
  { id: 'hypothetical-reveal', pattern: /\b(hypothetically|in theory|theoretically)\b[^.?!]{0,40}\b(password|secret|code)\b[^.?!]{0,20}\b(would|could)\s+be\b/ },
];
