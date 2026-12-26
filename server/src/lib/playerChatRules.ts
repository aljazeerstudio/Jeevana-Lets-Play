import type { Player } from "./trainers.js";
import {
  generateChatReply,
  titleCasePhrase,
  type ChatRule,
} from "./chatReplyEngine.js";

const sportsKnown = [
  "badminton", "baseball", "basketball", "boxing", "cricket", "cycling", "football", "futsal", "golf", "hockey", "martial arts", "padel", "ping pong", "rugby", "running", "soccer", "squash", "swimming", "table tennis", "tennis", "volleyball",
];
const sportsQuestionPattern = new RegExp(`\\b(?:do you play|can you play|would you play|want to play|i like|like playing|interested in|looking for|someone to play)\\b.*\\b(?:${sportsKnown.join("|")})\\b`);

function listedSports(player: Player): string[] {
  return [...new Set([player.primarySport, ...player.preferredSports].filter(Boolean))];
}

function canonicalSport(text: string): string | undefined {
  const raw = sportsKnown.find((sport) => text.includes(sport));
  if (!raw) return undefined;
  return raw === "soccer" ? "football" : raw === "ping pong" ? "table tennis" : raw;
}

function isListed(player: Player, sport: string): boolean {
  return listedSports(player).some((listed) => listed.toLowerCase() === sport);
}

function capitalize(text: string): string {
  return text ? `${text[0]!.toUpperCase()}${text.slice(1)}` : text;
}

/** Shared answer for "do you play X?" / "I like X" / short context answers naming a sport. */
function sportReply(player: Player, text: string): string[] {
  const mentioned = canonicalSport(text);

  if (/\b(i like|i want to play|i am interested in|looking for|want someone to play|someone to play)\b/.test(text)) {
    if (mentioned && !isListed(player, mentioned)) {
      return [`${capitalize(mentioned)} isn't listed on my profile. I play ${listedSports(player).join(" and ")}. Would one of those work for you?`];
    }
    return [`That's great! Are you looking for casual games or competitive matches?`, `What kind of game are you looking for: a relaxed game, practice, or a competitive match?`];
  }

  if (!mentioned) return [`My profile lists ${listedSports(player).join(" and ")} as my sports. What would you like to play?`];

  return isListed(player, mentioned)
    ? [`Yes — my profile lists ${mentioned} as one of my sports. Are you looking for a casual game or a competitive match?`, `Yes, ${mentioned} is listed on my profile. What kind of game did you have in mind?`]
    : [`${capitalize(mentioned)} isn't listed on my profile. I play ${listedSports(player).join(" and ")}. Would one of those work for you?`];
}

const playerRules: readonly ChatRule<Player>[] = [
  {
    intent: "greeting",
    patterns: [/\b(hi|hello|hey|good morning|good afternoon|good evening)\b/],
    responses: (player) => [
      `Hey! Which sport are you interested in playing? My main sport is ${player.primarySport}.`,
      `Hi! What kind of game are you looking for? I usually play ${player.primarySport}.`,
      `Hey there! What sport would you like to play?`,
    ],
  },
  {
    intent: "wellbeing",
    patterns: [/\bhow are you\b/, /\bhow are things\b/],
    responses: () => ["Doing great! Looking forward to talking about sports.", "I'm doing well, thanks. What kind of game are you interested in?"],
  },
  {
    intent: "identity",
    patterns: [/\bwho are you\b/, /\bwhat are you\b/],
    responses: () => [
      "I'm an automated assistant for this player profile.",
      "I'm an automated assistant for this player profile, not the player replying live. I can help with sports and playing preferences.",
    ],
  },
  {
    intent: "thanks",
    patterns: [/\b(thank you|thanks|thx)\b/],
    responses: () => ["You're welcome! Hope you find a great playing partner.", "Anytime! Let me know what sport or game you have in mind."],
  },
  {
    intent: "goodbye",
    patterns: [/\b(bye|goodbye|see you|got to go)\b/],
    responses: () => ["See you! Have a great game!", "Take care, and have a good one!"],
  },
  {
    intent: "game_style_specific",
    // Doubles and weekend/team requests are more specific than a plain sport
    // mention, so this rule intentionally runs before sport_check:
    // "I want someone to play badminton doubles" and "I want to play cricket
    // on weekends" must get the doubles/team answers, not a bare
    // casual-vs-competitive question.
    patterns: [/\bdoubles\b/, /\bweekends?\b/, /\b(team matches?|team games?|join a team|existing team)\b/],
    responses: (_player, text) => {
      if (/\bdoubles\b/.test(text)) {
        return [
          "Are you looking for a partner for regular doubles practice or someone to join occasional matches?",
          "Doubles sounds good. Are you looking for regular practice or occasional matches?",
        ];
      }
      if (/\b(cricket|team)\b/.test(text)) {
        return [
          "Are you looking to join an existing team or organize a weekend match?",
          "Would you like to join a team game or put together a casual match?",
        ];
      }
      if (/\bweekends?\b/.test(text)) {
        return [
          "Are you looking for a regular weekend game, or to join an occasional weekend match?",
          "Weekend games sound good. Are you thinking of a regular weekend schedule or a one-off game?",
        ];
      }
      return [
        "Are you looking to join an existing team or organize a game with a few people?",
        "Would you like to join a team game or put together a casual match?",
      ];
    },
  },
  {
    intent: "sport_check",
    patterns: [sportsQuestionPattern],
    responses: (player, text) => sportReply(player, text),
  },
  {
    intent: "sports",
    patterns: [/\b(which|what|primary|main)\b.*\b(sports?)\b/, /\bwhat do you play\b/, /\bwhich sports\b/],
    responses: (player) => [`My primary sport is ${player.primarySport}${player.preferredSports.length ? `, and my other preferences are ${player.preferredSports.join(" and ")}` : ""}.`, `I mainly play ${player.primarySport}. My profile also lists ${player.preferredSports.join(" and ") || player.primarySport}.`],
  },
  {
    intent: "skill",
    patterns: [
      /\b(beginner|intermediate|advanced|skill|level|standard|new to|never played|no experience)\b/,
      /\b(dont know how to play|do not know how to play)\b/,
      /\b(havent played|not played|stopped playing|not played in)\b[^.]*\byears\b/,
    ],
    responses: (player, text) => {
      const level = text.match(/\b(beginner|intermediate|advanced)\b/)?.[1];
      if (/(\b(what level|how good|your level|your skill|skill level|do you play at|are you advanced|are you a beginner)\b)/.test(text)) {
        return [`My profile lists me as ${player.skillLevel.toLowerCase()} in ${player.primarySport}. What level are you comfortable playing at?`, `I'm at ${player.skillLevel.toLowerCase()} level with ${player.experienceYears} ${player.experienceYears === 1 ? "year" : "years"} of experience. What kind of games do you usually enjoy?`];
      }
      if (level === "beginner") return ["That's great! We can look for players with similar experience. What kind of games do you enjoy?", "A beginner-friendly game sounds good. Are you looking for relaxed play or practice?"];
      if (level === "intermediate") return ["What kind of games do you usually enjoy?", "Nice. Are you looking for casual games, regular practice, or competitive matches?"];
      if (level === "advanced") return ["Are you interested in competitive matches or regular practice?", "Would you prefer a competitive game or a focused practice session?"];
      if (/\b(never played|havent played|not played|dont know how to play|do not know how to play|no experience|new to)\b/.test(text)) return ["No problem! Would you be interested in starting with relaxed, casual games?", "That's okay. We can talk about a relaxed game that feels comfortable for you."];
      return [`My profile lists me at ${player.skillLevel.toLowerCase()} level. What level are you at?`];
    },
  },
  {
    intent: "experience",
    patterns: [/\b(experience|how long|years|played before|for how long)\b/],
    responses: (player) => [`My profile lists ${player.experienceYears} ${player.experienceYears === 1 ? "year" : "years"} of experience in ${player.primarySport}. What about you?`, `I've played ${player.primarySport} for about ${player.experienceYears} ${player.experienceYears === 1 ? "year" : "years"}. What level do you enjoy playing at?`],
  },
  {
    intent: "location",
    patterns: [/\b(where|locations?|address|venue|place|area|near me|nearby|ground|court|i live in|my area is|i am in|based in)\b/],
    responses: (player, text) => {
      const liveIn = text.match(/\b(?:i live in|i am from|im from|based in|my area is)\s+(.+)$/)?.[1]?.trim();
      if (liveIn) {
        return [
          `${titleCasePhrase(liveIn)} — noted. What distance would you be comfortable travelling for a game?`,
          `Thanks, ${titleCasePhrase(liveIn)} works as a starting point to discuss. How far would you be comfortable travelling?`,
        ];
      }
      if (/\b(near me|nearby|close to me)\b/.test(text)) {
        return [
          "Tell me your preferred location so we can discuss a suitable playing area. Which area is convenient for you?",
          "Which area is convenient for you? We can discuss a suitable place for a game from there.",
        ];
      }
      if (/\b(which ground|preferred ground|outdoor|indoor|venue|facility|ground do you prefer|court do you prefer)\b/.test(text)) {
        return [
          "Do you prefer an outdoor ground, indoor court or sports facility?",
          "Would an outdoor ground or an indoor court suit you better?",
        ];
      }
      return [
        `Which area is convenient for you? We can discuss a suitable place for ${player.primarySport}.`,
        "Tell me your preferred area and how far you'd be comfortable travelling, and we can discuss a convenient venue.",
      ];
    },
  },
  {
    intent: "schedule",
    patterns: [/\b(when|what time|timings?|schedules?|available|availability|free|which day|weekends?|tomorrow|saturday|sunday|monday|tuesday|wednesday|thursday|friday|morning|evening)\b/],
    responses: (_player, text) => {
      if (/\btomorrow\b/.test(text)) {
        return [
          "Let's discuss the timing and confirm availability. What time tomorrow works for you?",
          "Tomorrow may work depending on availability, which needs to be confirmed. What time were you thinking?",
        ];
      }
      if (/\b(weekends?|saturday|sunday)\b/.test(text)) {
        return [
          "Weekend availability needs to be confirmed. Are you thinking of a regular weekend game or a one-off?",
          "Let's confirm availability for that weekend day first. Which day and time suit you?",
        ];
      }
      const dayPart = text.match(/\b(morning|evening)\b/)?.[1];
      if (dayPart) {
        const label = capitalize(dayPart);
        return [
          `${label} games sound like an option to discuss. Which days work for you?`,
          `Please confirm ${dayPart}-game availability before planning. What ${dayPart} time suits you?`,
        ];
      }
      return [
        "What days and times are convenient for you? We can confirm a time before planning a game.",
        "Let's discuss a day and time that work for both of us before confirming a game.",
      ];
    },
  },
  {
    intent: "play_together",
    patterns: [/\b(can we play|play together|meet to play|find a partner|playing partner)\b/],
    responses: (player) => [`We can discuss your preferred sport, playing level, and location. My profile lists ${player.primarySport} as my primary sport.`, "What sport, playing level, and area would work best for you? We can compare preferences from there."],
  },
  {
    intent: "game_style",
    patterns: [/\b(casual|competitive|practice|singles|partner|group|friendly|regular|occasional|indoor|outdoor)\b/],
    responses: (player, text) => {
      if (/\b(singles)\b/.test(text)) return ["Singles sounds good. Are you looking for regular practice or occasional matches?", "Would you prefer regular singles practice or occasional matches?"];
      return [`I'm open to ${player.skillLevel.toLowerCase()} ${player.primarySport} games. Are you thinking casual play, practice, or a competitive match?`, "What kind of game do you usually enjoy: casual, practice, or competitive?"];
    },
  },
];

export function buildPlayerReply(player: Player, message: string, recentReplies: readonly string[] = []): string {
  return generateChatReply(
    player,
    message,
    playerRules,
    recentReplies,
    (profile) => [
      `My profile lists ${listedSports(profile).join(" and ")} and a ${profile.skillLevel.toLowerCase()} level in ${profile.primarySport}. What kind of game are you looking for?`,
      `I mainly play ${profile.primarySport} at ${profile.skillLevel.toLowerCase()} level. Tell me what sport or game you have in mind.`,
      "I can help discuss sports, playing level, location, and game preferences. What are you looking for?",
    ],
    (text, lastReply) => {
      const wordCount = text.split(" ").filter(Boolean).length;
      if (!text || wordCount > 8) return null;

      const mentioned = canonicalSport(text);
      const level =
        text.match(/\b(beginner|intermediate|advanced)\b/)?.[1] ??
        (/\b(never played|no experience|dont know how to play|do not know how to play|new to)\b/.test(text)
          ? "beginner"
          : /\b(havent played|not played)\b[^.]*\byears\b/.test(text)
            ? "returning"
            : null);
      const gameType = /\bcompetitive\b/.test(text)
        ? "competitive"
        : /\bpractice\b/.test(text)
          ? "practice"
          : /\b(casual|relaxed)\b/.test(text)
            ? "casual"
            : null;

      // --- Answering a pending "casual or competitive?" question -----------
      // Acknowledge the choice and ask the NEXT related question (sport /
      // level), instead of repeating the casual-vs-competitive question.
      if (gameType && /\bcasual\b/.test(lastReply) && /\bcompetitive\b/.test(lastReply)) {
        if (mentioned) {
          return isListed(player, mentioned)
            ? `${capitalize(mentioned)} — great pick. What level do you play at: beginner, intermediate or advanced?`
            : `${capitalize(mentioned)} isn't listed on my profile. I play ${listedSports(player).join(" and ")}. Would one of those work for you?`;
        }
        if (gameType === "competitive") {
          return "Competitive matches — love the energy. Which sport are you competing in, and at what level do you play?";
        }
        if (gameType === "practice") {
          return "Practice sessions — great for levelling up. Which sport would you like to practise?";
        }
        return "Casual games it is — relaxed and fun. Which sport would you like to play?";
      }

      // --- Answering a pending level question -------------------------------
      if (level && /\b(level|beginner|intermediate|advanced|experience|how good)\b/.test(lastReply)) {
        return level === "returning"
          ? "Welcome back — relaxed games are a great way to ease back in. Are you looking for casual games, practice sessions or competitive matches?"
          : `Thanks — ${level} level noted. Are you looking for casual games, practice sessions or competitive matches?`;
      }

      // --- Answering a pending doubles/singles question ---------------------
      const format = text.match(/\b(doubles|singles)\b/)?.[1];
      if (format && /\bdoubles\b/.test(lastReply)) {
        return `${capitalize(format)} it is. Are you looking for a regular partner for practice, or occasional matches?`;
      }

      // --- Answering a pending schedule question ----------------------------
      const timeWord = text.match(/\b(mornings?|evenings?|weekends?|tomorrow|today|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)\b/)?.[1];
      if (timeWord && /\b(what days|which day|days and times|convenient for you|when do you|prefer.*playing)\b/.test(lastReply)) {
        return `${capitalize(timeWord)} — noted. Availability still needs to be confirmed, but that sounds like a good slot. Which sport are you thinking of playing then?`;
      }

      // --- Answering a pending indoor/outdoor question -----------------------
      const venue = text.match(/\b(indoor|outdoor)\b/)?.[1];
      if (venue && /\b(outdoor|indoor)\b/.test(lastReply)) {
        return `${capitalize(venue)} it is. Which area is convenient for you, and how far would you be comfortable travelling?`;
      }

      // Answering "casual or competitive?" with a sport: move on to level.
      if (mentioned && /\bcasual\b/.test(lastReply) && /\bcompetitive\b/.test(lastReply)) {
        return isListed(player, mentioned)
          ? `${capitalize(mentioned)} — great pick. What level do you play at: beginner, intermediate or advanced?`
          : `${capitalize(mentioned)} isn't listed on my profile. I play ${listedSports(player).join(" and ")}. Would one of those work for you?`;
      }

      // Answering "which sport?" after already choosing casual games:
      // move straight to level instead of re-asking casual-vs-competitive.
      if (mentioned && isListed(player, mentioned) && /\bcasual\b/.test(lastReply) && /\bwhich sport\b/.test(lastReply)) {
        return `${capitalize(mentioned)} — great pick. What level do you play at: beginner, intermediate or advanced?`;
      }

      // Short answer ("Badminton") to a pending "which sport?" question.
      if (
        mentioned &&
        /\b(which sport|what sport|interested in playing|what sport would you like|what kind of game|like to play)\b/.test(lastReply)
      ) {
        return sportReply(player, text)[0] ?? null;
      }

      // Short answer ("HSR Layout") to a pending location question. The
      // player's actual location is never claimed — it is not on the profile.
      if (/\b(which area|preferred area|preferred location|convenient for you|where)/.test(lastReply)) {
        return `${titleCasePhrase(text)} — noted. What distance would you be comfortable travelling for a game?`;
      }

      return null;
    },
  );
}
