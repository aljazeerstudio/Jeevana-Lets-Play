import {
  generateChatReply,
  titleCasePhrase,
  type ChatRule,
} from "./chatReplyEngine.js";

interface TrainerChatProfile {
  name: string;
  specialization: string;
  trainingCategories?: string[];
  experienceYears?: number;
}

const knownSports = ["badminton", "baseball", "basketball", "boxing", "cricket", "cycling", "football", "futsal", "golf", "hockey", "martial arts", "padel", "rugby", "running", "squash", "swimming", "table tennis", "tennis", "volleyball", "yoga", "gym"];

/** Serving tips per sport, used only when that sport is the trainer's listed area. */
const SPORT_TIPS: Record<string, string> = {
  badminton: "footwork and court movement, smashes and drops, grip and racket control, and serve placement",
  cricket: "batting stance and shot selection, bowling or fielding technique, running between wickets, and match fitness",
  tennis: "your serve, forehand and backhand groundstrokes, court movement, and shot consistency",
  "table tennis": "grip and stance, stroke consistency, spin and returns, and footwork around the table",
  football: "passing, dribbling and ball control, first touch, positioning, and stamina",
  basketball: "dribbling, shooting form, footwork, and court awareness",
  volleyball: "serving, passing, setting and spiking technique, and court positioning",
  padel: "grip and racket control, wall play, positioning, and shot selection",
  futsal: "ball control in tight spaces, quick passing, and movement off the ball",
  squash: "rally length, movement to the T, shot selection, and court fitness",
  yoga: "flexibility, breathing, balance, and safe alignment in each pose",
  gym: "progressive strength exercises, lifting technique, conditioning, and recovery",
  swimming: "stroke technique, breathing rhythm, turns, and endurance pacing",
  boxing: "stance and footwork, punching technique, defence, and conditioning",
  "martial arts": "stance and footwork, striking or grappling fundamentals, discipline, and conditioning",
  hockey: "stick and ball control, passing, positioning, and match fitness",
  rugby: "passing and catching, evasion and tackling basics, positioning, and fitness",
  baseball: "batting stance and swing, throwing and fielding technique, and base running",
  golf: "grip and stance, swing mechanics, short game, and course management",
  cycling: "riding form, cadence, pacing, and endurance lower-body conditioning",
  running: "running form, cadence, pacing, breathing, and gradual endurance building",
};

function trainingAreas(trainer: TrainerChatProfile): string[] {
  return [...new Set([trainer.specialization, ...(trainer.trainingCategories ?? [])].filter(Boolean))];
}

function matchingListedSport(trainer: TrainerChatProfile, message: string): string | undefined {
  const listed = trainingAreas(trainer).join(" ").toLowerCase();
  return knownSports.find((sport) => message.includes(sport) && listed.includes(sport));
}

function mentionedSport(text: string): string | undefined {
  return knownSports.find((sport) => text.includes(sport));
}

function notListedResponse(trainer: TrainerChatProfile, sport: string): string {
  return `This trainer profile doesn't list ${sport} as a specialization. It lists ${trainingAreas(trainer).join(", ")}.`;
}

const techniquePattern = new RegExp(
  `\\b(footwork|technique|serve|forehand|backhand|smash|batting|bowling|fielding|dribbling|passing|shooting|stroke|strokes)\\b|\\b(improve|work on|get better|better at|learn|tips)\\b[^.]*\\b(${knownSports.join("|")})\\b|\\b(${knownSports.join("|")})\\b[^.]*\\b(technique|footwork|tips|improve)\\b`
);

const trainerRules: readonly ChatRule<TrainerChatProfile>[] = [
  {
    intent: "morning_greeting",
    patterns: [/\bgood morning\b/],
    responses: () => ["Good morning! What are your fitness or training goals?", "Good morning! What would you like to work on today?"],
  },
  {
    intent: "greeting",
    patterns: [/\b(hi|hello|hey)\b/],
    responses: (trainer) => [
      `Hello! What would you like to know? I coach ${trainer.specialization}. What are you hoping to work on?`,
      `Hi! I coach ${trainer.specialization}. What are you hoping to work on?`,
      `Hey! Tell me what you'd like to improve in your training.`,
    ],
  },
  {
    intent: "wellbeing",
    patterns: [/\bhow are you\b/],
    responses: () => ["I'm doing well! What would you like to know about training?", "Doing well, thanks. What are you hoping to work on?"],
  },
  {
    intent: "identity",
    patterns: [/\bwho are you\b/, /\bwhat are you\b/],
    responses: () => [
      "I'm the automated assistant for this trainer profile. How can I help?",
      "I'm an automated assistant for this trainer profile, not the trainer replying live. How can I help with training?",
    ],
  },
  {
    intent: "thanks",
    patterns: [/\b(thank you|thanks|thx)\b/],
    responses: () => ["You're welcome! Feel free to ask me more questions.", "You're welcome. What else would you like to know about training?"],
  },
  {
    intent: "goodbye",
    patterns: [/\b(bye|goodbye|see you|got to go)\b/],
    responses: () => ["Goodbye! Have a great day and keep moving!", "Take care, and all the best with your training!"],
  },
  {
    intent: "sport_tips",
    patterns: [techniquePattern],
    responses: (trainer, text) => {
      const mentioned = mentionedSport(text);
      const listed = matchingListedSport(trainer, text);

      if (mentioned && !listed) return [notListedResponse(trainer, mentioned)];

      const focusSport =
        listed ??
        knownSports.find((sport) =>
          trainingAreas(trainer).join(" ").toLowerCase().includes(sport)
        );
      const tips = focusSport ? SPORT_TIPS[focusSport] : undefined;

      if (focusSport && tips) {
        return [
          `For ${focusSport}, ${trainer.specialization} training can cover ${tips}. What is your current level, so we can discuss a suitable starting point?`,
          `We can work on ${tips}. Tell me your current level in ${focusSport} and what you'd like to improve first.`,
        ];
      }

      return [
        `We can discuss technique and practice suited to ${trainer.specialization}. What would you like to improve first?`,
      ];
    },
  },
  {
    intent: "specialization",
    patterns: [/\b(what do you teach|what do you coach|which sports|sports do you coach|speciali[sz]ation|training areas|what can you teach)\b/],
    responses: (trainer) => [`My specialization is ${trainer.specialization}${trainer.trainingCategories?.length ? `. My training areas include ${trainer.trainingCategories.join(", ")}` : ""}.`, `I specialize in ${trainer.specialization}.`],
  },
  {
    intent: "sport_check",
    patterns: [/\b(do you coach|do you teach|teach me|training for|help me with|coach me in|train me in)\b/],
    responses: (trainer, text) => {
      const mentioned = mentionedSport(text);
      if (mentioned && !matchingListedSport(trainer, text)) return [notListedResponse(trainer, mentioned)];
      if (mentioned) {
        return [
          `Yes — ${mentioned} is part of this trainer's specialization (${trainer.specialization}). What is your current level, and what would you like to improve?`,
          `My training focus is ${trainer.specialization}. Tell me your goal and experience so we can discuss a suitable approach.`,
        ];
      }
      return [`I focus on ${trainer.specialization}. Tell me what you'd like to improve and we can discuss a suitable approach.`, `My training focus is ${trainer.specialization}. What would you like help with?`];
    },
  },
  {
    intent: "beginner",
    patterns: [/\b(beginners?|newcomers?|first time|starting out|never trained|never gone to a gym|no experience|returning after|back after a break|brand new)\b/],
    responses: (trainer, text) => {
      if (/\b(teach beginners|train beginners|beginners welcome|accept beginners|work with beginners)\b/.test(text)) {
        return [
          `Yes — beginners are welcome. We can discuss a suitable starting approach based on your experience and ${trainer.specialization}. What have you tried so far?`,
          `Beginners are welcome here. We can start gradually around ${trainer.specialization}. What would you like to achieve first?`,
        ];
      }
      if (/\b(returning after|back after a break)\b/.test(text)) {
        return [`Welcome back. We can discuss rebuilding gradually around ${trainer.specialization} based on your previous experience. What did you train before the break?`];
      }
      return [
        `That's okay. We can discuss a beginner-friendly approach and gradually build your fitness around ${trainer.specialization}. What have you tried so far?`,
        `Yes, we can discuss a suitable starting approach based on your experience and ${trainer.specialization}. What have you tried so far?`,
        `We can work out a beginner-friendly starting point. What would you like to achieve first?`,
      ];
    },
  },
  {
    intent: "experience",
    patterns: [/\b(what is your experience|your experience|how many years|years of experience|qualification|qualifications|certificate|certification|background)\b/],
    responses: (trainer) => typeof trainer.experienceYears === "number"
      ? [`This trainer profile lists ${trainer.experienceYears} ${trainer.experienceYears === 1 ? "year" : "years"} of experience in ${trainer.specialization}.`, `The profile lists ${trainer.experienceYears} ${trainer.experienceYears === 1 ? "year" : "years"} of experience, with a focus on ${trainer.specialization}.`]
      : [`The trainer profile doesn't list years of experience. It does list ${trainer.specialization} as a specialization.`],
  },
  {
    intent: "fees",
    patterns: [/\b(fees?|price|pricing|costs?|charges?|rates?|payments?|monthly package|packages?|free sessions?|trial sessions?|pay weekly|how much|expensive|per session|per month)\b/],
    responses: (_trainer, text) => {
      if (/\b(free|trial)\b/.test(text)) {
        return [
          "Please confirm trial-session availability with the trainer before booking. Would you like to discuss what a first session could cover?",
          "Trial or free-session availability needs to be confirmed with the trainer before booking.",
        ];
      }
      if (/\b(monthly|package|per month)\b/.test(text)) {
        return [
          "Package availability needs to be confirmed with the trainer. Training charges depend on the training type and duration, so please discuss the package details before confirming.",
          "Monthly packages may be available depending on the training plan. Please confirm the charges and duration with the trainer.",
        ];
      }
      if (/\b(pay weekly|payments?|pay)\b/.test(text) && /\b(weekly|payment|pay)\b/.test(text)) {
        return [
          "Payment arrangements need to be discussed before booking. Training charges depend on the training type and duration.",
          "Please discuss payment options with the trainer before confirming your training.",
        ];
      }
      return [
        "Session fees depend on the training type and duration. Please discuss the charges before confirming your training.",
        "Training charges depend on the training type and duration. Please discuss the charges before confirming your training.",
        "The price depends on the session format and duration. Please confirm the details with the trainer before booking.",
      ];
    },
  },
  {
    intent: "availability",
    patterns: [/\b(when|what time|timings?|schedules?|available|availability|free|which day|weekends?|tomorrow|today|tonight|saturday|sunday|monday|tuesday|wednesday|thursday|friday|morning|evening|how many days per week|days per week|days a week)\b/],
    responses: (_trainer, text) => {
      if (/\bmorning\b/.test(text)) {
        return [
          "Please confirm morning-session availability before booking. Which days and mornings work for you?",
          "Morning sessions need to be confirmed with the trainer. What time in the morning were you hoping for?",
        ];
      }
      if (/\b(weekends?|saturday|sunday)\b/.test(text)) {
        return [
          "Weekend availability needs to be confirmed with the trainer. Which weekend days and times work for you?",
          "Please confirm weekend-session availability before booking. Are you thinking Saturday, Sunday, or both?",
        ];
      }
      if (/\b(how many days per week|days per week|days a week)\b/.test(text)) {
        return [
          "That depends on your goals and the training plan discussed. How many days per week were you hoping to train?",
          "The number of days depends on your goal, current level, and schedule. What frequency did you have in mind?",
        ];
      }
      if (/\b(tomorrow|today|tonight)\b/.test(text)) {
        return [
          "Please confirm availability for that day with the trainer before booking. What time were you hoping for?",
        ];
      }
      if (/\bevening\b/.test(text)) {
        return [
          "Please confirm evening-session availability before booking. Which evenings work for you?",
        ];
      }
      return [
        "Please share your preferred training days and timings so we can discuss a suitable schedule.",
        "Training schedules need to be confirmed with the trainer. Which days and times work for you?",
        "Please confirm the requested session time with the trainer before booking. What timing do you prefer?",
      ];
    },
  },
  {
    intent: "location",
    patterns: [/\b(where|locations?|address|venue|place|area|near me|nearby|my gym|online|in person)\b/],
    responses: (_trainer, text) => {
      if (/\bonline\b/.test(text)) {
        return [
          "Online training availability needs to be confirmed with the trainer. Are you looking for online or in-person training?",
          "Please confirm whether online training is available before booking. Which format do you prefer?",
        ];
      }
      if (/\bmy gym\b/.test(text)) {
        return [
          "Training at your gym needs to be confirmed with the trainer. Which area is your gym in?",
        ];
      }
      if (/\b(near me|nearby)\b/.test(text)) {
        return [
          "Please share your preferred area so we can discuss a suitable location. How far would you be willing to travel for training?",
        ];
      }
      return [
        "Which location would be convenient for you? We can discuss the training setup from there.",
        "Please share your preferred area so we can discuss a suitable location.",
      ];
    },
  },
  {
    intent: "fitness_goal",
    patterns: [/\b(lose weight|weight loss|reduce belly fat|belly fat|fat loss|build muscle|muscle gain|gain weight|gain muscle|improve stamina|stamina|become fit|get fit|get in shape|general fitness|fitness|endurance|flexibility|strength|cardio|toning)\b/],
    responses: (trainer, text) => {
      if (/\b(lose weight|weight loss|reduce belly fat|belly fat|fat loss)\b/.test(text)) return [`We can discuss a suitable fitness routine based on your current fitness level and ${trainer.specialization}. What does your current routine look like?`, "We can talk through sustainable exercise habits that fit your current fitness level. What activity are you doing now?"];
      if (/\b(gain weight|gain muscle)\b/.test(text)) return [`We can discuss strength training and healthy fitness goals around ${trainer.specialization}. What does your current routine look like?`];
      if (/\b(build muscle|muscle gain|strength|lifting|weights)\b/.test(text)) return [`Muscle-building training in ${trainer.specialization} generally involves progressive strength exercises and appropriate recovery. What experience do you have with strength training?`, `We can discuss a strength routine that fits your experience and ${trainer.specialization}. What equipment do you have access to?`];
      if (/\b(stamina|endurance|cardio)\b/.test(text)) return ["We can discuss endurance exercises suitable for your current fitness level. What activities do you enjoy?", "Let's talk about an endurance routine that fits your current level and schedule."];
      if (/\bflexibility\b/.test(text)) return [`Flexibility work can be built into ${trainer.specialization} training gradually and safely. Are you dealing with any stiffness or injuries I should know about?`, "We can discuss mobility and flexibility exercises suitable for your current level. Where do you feel tightest?"];
      return ["What is your main goal: strength, endurance, flexibility or general fitness?", `We can shape training around your goal and ${trainer.specialization}. What would you most like to improve?`];
    },
  },
  {
    intent: "personal_training",
    patterns: [/\b(personal training|one to one|one on one|train me|training plan|workout|routine|programme|program|session|lesson|suggest a plan|make a plan)\b/],
    responses: (trainer) => [
      `I can outline a plan based on your goal, current experience and schedule for ${trainer.specialization}. Tell me what you'd like to achieve first.`,
      `Let's discuss what type of training you're looking for. I focus on ${trainer.specialization}.`,
      `Tell me your goal, current experience, and how often you'd like to train so we can discuss a suitable plan for ${trainer.specialization}.`,
    ],
  },
];

export function buildTrainerReply(trainer: TrainerChatProfile, message: string, recentReplies: readonly string[] = []): string {
  return generateChatReply(
    trainer,
    message,
    trainerRules,
    recentReplies,
    (profile) => [
      `I focus on ${profile.specialization}. Tell me your goal and current experience, and we can discuss a good place to start.`,
      `What would you like to work on? My specialization is ${profile.specialization}.`,
      "I can help with questions about training, goals, scheduling, fees, or location. What would you like to know?",
    ],
    (text, lastReply) => {
      const wordCount = text.split(" ").filter(Boolean).length;
      if (!text || wordCount > 8) return null;

      // --- Answering a pending specialization/area choice -------------------
      // e.g. bot: "My specialization is Yoga and mobility..." / user: "I will
      // select yoga for now" → acknowledge the choice, ask the next question
      // (level) instead of repeating the specialization pitch.
      const areaCandidates = Array.from(
        new Set(
          trainingAreas(trainer).flatMap((area) =>
            area.split(/\s+and\s+/i).map((part) => part.trim()).filter(Boolean)
          )
        )
      );
      const chosenArea = areaCandidates
        .filter((area) => text.includes(area.toLowerCase()))
        .sort((a, b) => text.indexOf(a.toLowerCase()) - text.indexOf(b.toLowerCase()))[0];

      if (
        chosenArea &&
        /\b(speciali[sz]ation|training areas|focus on|work on|improve|goal and current experience|like to learn|like to train|interested in)\b/.test(lastReply)
      ) {
        return `Great choice — ${chosenArea} it is. What is your current level in ${chosenArea.toLowerCase()} — beginner, intermediate or advanced?`;
      }

      // --- Answering a pending level question -------------------------------
      const level =
        text.match(/\b(beginner|intermediate|advanced)\b/)?.[1] ??
        (/\b(no experience|never trained|never gone|first time|brand new)\b/.test(text) ? "beginner" : null);
      if (level && /\b(level|beginner|intermediate|advanced|experience|tried so far)\b/.test(lastReply)) {
        return level === "beginner"
          ? `Perfect — we'll take a beginner-friendly approach to ${trainer.specialization}. What is your main goal: strength, endurance, flexibility or general fitness?`
          : `Great — an ${level} base gives us plenty to build on in ${trainer.specialization}. What is your main goal: strength, endurance, flexibility or general fitness?`;
      }

      // --- Answering a pending goal question --------------------------------
      const goal = ["build muscle", "weight loss", "lose weight", "gain weight", "general fitness", "flexibility", "endurance", "strength", "cardio", "stamina"]
        .find((candidate) => text.includes(candidate));
      if (goal && /\b(main goal|your goal|goal:|what.*goal)\b/.test(lastReply)) {
        return `Great goal — ${goal} it is. How many days a week can you train, and is there anything I should work around, like an injury or stiffness?`;
      }

      // --- Answering a pending schedule question ----------------------------
      const timeWord = text.match(/\b(mornings?|evenings?|weekends?|tomorrow|today|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|daily)\b/)?.[1];
      if (timeWord && /\b(which days|days and times|how many days|days a week|preferred training days|preferred.*timings|schedule|what timing)\b/.test(lastReply)) {
        return `Thanks — ${timeWord} noted. That timing still needs to be confirmed with the trainer before booking. What would you like to achieve in those sessions?`;
      }

      // --- Answering a pending online/in-person question ---------------------
      if (/\bonline\b/.test(text) && /\b(online|in person|in-person|format)\b/.test(lastReply)) {
        return `Online training it is — availability needs to be confirmed with the trainer before booking. What is your main goal: strength, endurance, flexibility or general fitness?`;
      }
      if (/\bin person\b/.test(text) && /\b(online|in person|in-person|format)\b/.test(lastReply)) {
        return `In-person it is — the location still needs to be confirmed with the trainer before booking. What is your main goal: strength, endurance, flexibility or general fitness?`;
      }

      // --- Short answer to a pending "which sport?"-type question.
      const mentioned = mentionedSport(text);
      if (
        mentioned &&
        /\b(what sport|which sport|like to learn|like to train|interested in|what would you like to work on|what would you like to improve|what do you want to learn|goal and current experience|tell me your goal)\b/.test(lastReply)
      ) {
        return matchingListedSport(trainer, text)
          ? `Yes — ${mentioned} is listed in this trainer's profile (${trainer.specialization}). What is your current level in ${mentioned}?`
          : `${notListedResponse(trainer, mentioned)} Would one of those areas work for you?`;
      }

      // Short answer to a pending location/area question.
      if (/\b(which area|preferred area|preferred location|which location|convenient for you|share your preferred)\b/.test(lastReply)) {
        return `Thanks — ${titleCasePhrase(text)} noted as your preferred area. Whether training around there works needs to be confirmed with the trainer before booking. Would you prefer in-person or online training?`;
      }

      return null;
    },
  );
}
