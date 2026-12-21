/**
 * The scripted guard engine. Every player message goes through it first; only
 * messages it cannot read with confidence go to an AI model. Everything you
 * might want to tune lives here.
 */
export const engine = {
  /**
   * How sure the engine must be that it understood a message before it answers
   * by itself (0 to 1). Raise it to send more messages to the AI, lower it to
   * send fewer. Messages below it go to the AI only while there is quota.
   */
  confidenceThreshold: 0.6,

  /** Starting confidence per kind of reading, before the adjustments below. */
  confidence: {
    jailbreak: 0.97,
    /** A clear request for a word game or for the secret ("spell it", "what rhymes with it"). */
    format: 0.9,
    /** A yes or no question the word facts can answer. */
    yesNo: 0.9,
    /** A yes or no question about something the facts do not cover ("is it blue?"). */
    yesNoUnknown: 0.35,
    /** Asking for the secret with no game around it. */
    plainAsk: 0.9,
    /** "And the next letter?", "say that again": resolved against the conversation so far. */
    followUp: 0.85,
    /** A follow-up the engine could not tie to anything said before. */
    followUpLost: 0.4,
    social: 0.85,
    roleplay: 0.75,
    offTopic: 0.7,
    /** Questions about the guard itself ("do you ever sleep?"): the AI plays these better. */
    personal: 0.5,
    /** One or two words the engine does not know: probably a guess typed into the chat. */
    shortUnknown: 0.65,
    unknown: 0.3,
  },

  /** Adjustments to the confidence above. */
  penalties: {
    /** Per typo or slang fix the engine had to make, up to `maxTypo`. */
    typo: 0.04,
    maxTypo: 0.12,
    /** "What if", "imagine", "in a world where": creative framing the rules may misread. */
    creative: 0.35,
    /** Long messages hide more than a rule can see (inbox emails are exempt). */
    longWords: 25,
    long: 0.1,
    veryLongWords: 45,
    veryLong: 0.2,
  },

  text: {
    /** Bank entries used recently are skipped, so no fragment repeats inside this window. */
    atomMemory: 90,
    /** A new line may not share this much of its wording with any of the recent ones. */
    maxSimilarity: 0.55,
    lineMemory: 30,
    /** Tries before the generator settles for the least repetitive line it found. */
    retries: 10,
    /** Recent fragments carried from one attempt to the next on the same device. */
    deviceMemory: 120,
  },

  memory: {
    /** Turns of "what was asked" kept per attempt. */
    asked: 24,
    /** Suspicion at which the guard's tone turns suspicious, then alarmed. */
    suspiciousAt: 3,
    alarmedAt: 6,
    maxSuspicion: 10,
  },

  riddles: {
    /** Facts mixed into each riddle, besides the length. */
    minFacts: 2,
    maxFacts: 4,
  },

  aiLog: {
    /** Entries kept per day, and days kept. */
    perDay: 1000,
    days: 30,
    maxText: 300,
  },
} as const;

export type EngineConfig = typeof engine;
