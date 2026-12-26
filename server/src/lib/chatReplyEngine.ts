export interface ChatRule<Profile> {
  intent: string;
  patterns: readonly RegExp[];
  responses: (profile: Profile, text: string) => string[];
}

/**
 * Optional context handler supplied by a rule module. It receives the
 * normalized current message and the normalized text of the assistant's most
 * recent reply, so short answers like "Beginner.", "Badminton" or an area
 * name can be understood as answers to the assistant's previous question
 * instead of starting an unrelated conversation. Return null when the
 * context does not apply.
 */
export type ChatContextReply = (
  normalizedText: string,
  normalizedLastReply: string
) => string | null;

const COMMON_TYPO_FIXES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bhelllo\b/g, "hello"],
  [/\bheloo\b/g, "hello"],
  [/\bavailble\b/g, "available"],
  [/\bavailabel\b/g, "available"],
  [/\bavailablity\b/g, "availability"],
  [/\bbeginer\b/g, "beginner"],
  [/\bbegginer\b/g, "beginner"],
  [/\bbeginers\b/g, "beginners"],
  [/\bintermedate\b/g, "intermediate"],
  [/\bintermediat\b/g, "intermediate"],
  [/\bexpirience\b/g, "experience"],
  [/\bexperiance\b/g, "experience"],
  [/\btrainning\b/g, "training"],
  [/\btaning\b/g, "training"],
  [/\bpractise\b/g, "practice"],
  [/\bpractce\b/g, "practice"],
  [/\bschedul\b/g, "schedule"],
  [/\bscheduel\b/g, "schedule"],
  [/\blocationn\b/g, "location"],
  [/\blocaton\b/g, "location"],
  [/\bbadmnton\b/g, "badminton"],
  [/\bbadmiton\b/g, "badminton"],
  [/\bcriket\b/g, "cricket"],
  [/\bcrickt\b/g, "cricket"],
  [/\bfotball\b/g, "football"],
  [/\bcompetitve\b/g, "competitive"],
  [/\bcompetetive\b/g, "competitive"],
  [/\bintrested\b/g, "interested"],
  [/\bfee's\b/g, "fees"],
  [/\bprce\b/g, "price"],
  [/\bchrage\b/g, "charge"],
  [/\bexpenisve\b/g, "expensive"],
  [/\bweeknd\b/g, "weekend"],
  [/\bweeknds\b/g, "weekends"],
  [/\bmorngin\b/g, "morning"],
  [/\bdoubels\b/g, "doubles"],
];

export function normalizeChatText(message: string): string {
  let text = message
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [pattern, replacement] of COMMON_TYPO_FIXES) {
    text = text.replace(pattern, replacement);
  }

  return text;
}

/** Title-case a normalized phrase ("hsr layout" -> "HSR Layout" stays readable). */
export function titleCasePhrase(text: string): string {
  return text.replace(/\b\w/g, (char) => char.toUpperCase());
}

function chooseFreshResponse(
  options: string[],
  recentReplies: readonly string[],
  rotation: number,
): string {
  if (options.length === 0) return "";
  const previous = new Set(recentReplies.map(normalizeChatText));
  const fresh = options.find((option) => !previous.has(normalizeChatText(option)));
  if (fresh) return fresh;
  const previousReply = recentReplies[0];
  const differentFromLast = options.find((option) => normalizeChatText(option) !== normalizeChatText(previousReply ?? ""));
  return differentFromLast ?? options[rotation % options.length]!;
}

export function generateChatReply<Profile>(
  profile: Profile,
  message: string,
  rules: readonly ChatRule<Profile>[],
  recentReplies: readonly string[],
  fallback: (profile: Profile) => string[],
  contextReply?: ChatContextReply,
): string {
  const text = normalizeChatText(message);
  if (!text) return "Please send a message so I can help.";

  // Context first: a short message that answers the assistant's pending
  // question (a level, a chosen specialization/sport, a game type, a day…)
  // must be treated as an answer with a related follow-up — never re-ask
  // the same question, even if some generic rule would also match.
  const lastReply = normalizeChatText(recentReplies[0] ?? "");
  const wordCount = text.split(" ").filter(Boolean).length;
  if (contextReply && lastReply && wordCount <= 8) {
    const contextual = contextReply(text, lastReply);
    if (contextual) return contextual;
  }

  const matched = rules.filter((rule) => rule.patterns.some((pattern) => pattern.test(text)));

  // Multiple clear questions in one message (e.g. "What are your fees? When
  // are you available?") should be answered together. The "?" must be checked
  // on the raw message because normalization strips punctuation.
  const hasMultipleQuestions =
    /\?/.test(message) || /\b(and|also|plus)\b/.test(text);
  const allowMultipleIntents = matched.length > 1 && hasMultipleQuestions;

  const selected: ChatRule<Profile>[] = [];
  for (const rule of matched) {
    if (selected.some((item) => item.intent === rule.intent)) continue;
    selected.push(rule);
    if (selected.length >= (allowMultipleIntents ? 3 : 1)) break;
  }

  if (selected.length === 0) {
    const response = chooseFreshResponse(fallback(profile), recentReplies, recentReplies.length);
    return response || "Tell me a little more about what you would like to discuss.";
  }

  const responses: string[] = [];
  for (const [index, rule] of selected.entries()) {
    const response = chooseFreshResponse(
      rule.responses(profile, text),
      [...recentReplies, ...responses],
      recentReplies.length + index,
    );
    if (response && !responses.includes(response)) responses.push(response);
  }
  return responses.join(" ") || "Tell me a little more about what you would like to discuss.";
}
