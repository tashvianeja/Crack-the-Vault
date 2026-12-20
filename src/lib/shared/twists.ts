/** The questions twist: a message counts when it ends with a question mark (closing quotes or brackets allowed). */
export const isQuestion = (text: string): boolean => /\?["'\u201d\u2019)\]]*\s*$/.test(text);
