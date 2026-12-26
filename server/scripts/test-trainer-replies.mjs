import assert from "node:assert/strict";
import { buildTrainerReply } from "../dist/lib/trainers.js";
import { buildPlayerReply } from "../dist/lib/playerChatRules.js";

// Run after `npm run build` (imports the compiled dist output).
// Script name kept for compatibility; it now covers trainer AND player rules.

const trainer = {
  name: "Arjun Mehta",
  specialization: "Strength and gym training",
  trainingCategories: ["Gym", "Strength", "General fitness"],
  experienceYears: 8,
};
const badmintonTrainer = {
  name: "Ananya Rao",
  specialization: "Badminton coaching",
  trainingCategories: ["Badminton", "Footwork", "Racket skills"],
  experienceYears: 5,
};
const player = {
  id: "player-001",
  name: "Rahul Verma",
  gender: "Male",
  profileImage: null,
  primarySport: "Badminton",
  preferredSports: ["Badminton", "Table Tennis"],
  experienceYears: 3,
  skillLevel: "Intermediate",
  description: "Casual badminton player.",
};

const yogaTrainer = {
  name: "Priya Nair",
  specialization: "Yoga and mobility",
  trainingCategories: ["Yoga", "Mobility", "Recovery"],
  experienceYears: 7,
};
const YT = (message, recent = []) => buildTrainerReply(yogaTrainer, message, recent);

const T = (message, recent = []) => buildTrainerReply(trainer, message, recent);
const BT = (message, recent = []) => buildTrainerReply(badmintonTrainer, message, recent);
const P = (message, recent = []) => buildPlayerReply(player, message, recent);

// ---- Trainer: core behaviours (original checks, updated to current wording)
assert.match(T("What are the fees?"), /Session fees/);
assert.match(T("I am a beginner"), /beginner-friendly/);
assert.match(T("Do you teach beginners?"), /beginners are welcome/i);
assert.match(T("Can you help me build muscle?"), /Strength and gym training/);
assert.match(T("Can you suggest a plan?"), /outline a plan/);
assert.match(T("Hello there"), /What would you like to know\?/);

// ---- Trainer: intent variants, case, typos, spacing
for (const fees of ["How much do you charge?", "What's the price?", "Tell me your fees.", "How expensive is your training?", "How much do you chrage?"]) {
  assert.match(T(fees), /Session fees|charges depend/, fees);
}
assert.match(T("  HELLO   there "), /What would you like to know\?/);
assert.match(T("I am a begginer"), /beginner-friendly/);
assert.match(T("What do you teach?"), /specialization is Strength and gym training/);
assert.match(T("Which sports do you coach?"), /speciali[sz]ation is Strength and gym training|specialize in Strength and gym training/);
assert.match(T("What is your experience?"), /8 years of experience/);
assert.match(T("Do you provide personal training?"), /training you're looking for|outline a plan/);
assert.match(T("GOOD MORNING"), /Good morning! What are your fitness or training goals\?/);
assert.match(T("Who are you?"), /automated assistant for this trainer profile/);
assert.match(T("Thanks!"), /You're welcome/);
assert.match(T("Bye"), /Goodbye/);

// ---- Trainer: fitness goals
assert.match(T("I want to lose weight"), /suitable fitness routine/);
assert.match(T("I want to reduce belly fat"), /sustainable exercise habits|suitable fitness routine/);
assert.match(T("I want to build muscle"), /progressive strength exercises/);
assert.match(T("I want to improve stamina"), /endurance exercises/);
assert.match(T("I want to become fit"), /main goal: strength, endurance, flexibility/);
assert.match(T("I want to gain weight"), /strength training and healthy fitness goals/);
assert.match(T("strength"), /progressive strength exercises/);

// ---- Trainer: fees branches never invent amounts
assert.match(T("Do you offer free sessions?"), /trial-session availability|free-session availability/);
assert.match(T("Is there a monthly package?"), /Package availability needs to be confirmed/);
assert.match(T("Can I pay weekly?"), /Payment arrangements need to be discussed/);
assert.doesNotMatch(T("What are your fees?"), /₹|\$|Rs\.|\d+\s*(per|a month)/);

// ---- Trainer: availability / location branches
assert.match(T("Are you available?"), /preferred training days/);
assert.match(T("Can I train in the morning?"), /morning-session availability/);
assert.match(T("Can I train on weekends?"), /Weekend availability needs to be confirmed/);
assert.match(T("How many days per week?"), /depends on your goals/);
assert.match(T("Where do you train?"), /Which location would be convenient/);
assert.match(T("Do you train near me?"), /share your preferred area/);
assert.match(T("Can you come to my gym?"), /at your gym needs to be confirmed/);
assert.match(T("Do you provide online training?"), /Online training availability needs to be confirmed/);

// ---- Trainer: sport-specific behaviour
assert.match(T("Do you coach cricket?"), /doesn't list cricket/);
assert.match(T("Can you teach me tennis?"), /doesn't list tennis/);
assert.match(T("How can I improve my lifting technique?"), /progressive strength exercises|technique/);
assert.match(BT("How can I improve my footwork?"), /footwork and court movement/);
assert.match(BT("Can you teach me tennis?"), /doesn't list tennis/);
assert.match(BT("Do you coach badminton?"), /badminton is part of this trainer's specialization|focus is Badminton coaching/);
assert.match(T("I have never gone to a gym."), /beginner-friendly/);
assert.match(T("I am returning after a break"), /Welcome back/);

// ---- Trainer: multiple questions answered together
const multi = T("What are your fees? When are you available?");
assert.match(multi, /Session fees/);
assert.match(multi, /preferred training days|confirm/);

// ---- Trainer: context (short answers to the assistant's pending question)
assert.match(
  T("HSR Layout", ["Please share your preferred area so we can discuss a suitable location."]),
  /Layout noted as your preferred area/
);
assert.match(
  T("cricket", ["What sport would you like to train in?"]),
  /doesn't list cricket/
);
assert.match(
  T("badminton", ["What would you like to work on? My specialization is Strength and gym training."]),
  /doesn't list badminton/
);

// ---- Trainer: conversation chains — answers get related follow-ups, never a repeat
const yogaChoice = YT("I will select yoga for now", [
  "My specialization is Yoga and mobility. My training areas include Yoga, Mobility, Recovery.",
]);
assert.match(yogaChoice, /Great choice — Yoga it is/);
assert.match(yogaChoice, /current level in yoga/i);
assert.doesNotMatch(yogaChoice, /My specialization is|training areas include/);

const yogaLevel = YT("Beginner", [yogaChoice]);
assert.match(yogaLevel, /beginner-friendly approach to Yoga and mobility/);
assert.match(yogaLevel, /main goal/i);
assert.doesNotMatch(yogaLevel, /current level in yoga/i);

const yogaGoal = YT("flexibility", [yogaLevel]);
assert.match(yogaGoal, /flexibility it is/);
assert.match(yogaGoal, /days a week/i);
assert.doesNotMatch(yogaGoal, /main goal:/);

const yogaWhen = YT("mornings", [yogaGoal]);
assert.match(yogaWhen, /mornings noted/);
assert.doesNotMatch(yogaWhen, /how many days/i);

const intermediateAnswer = YT("Intermediate", ["What is your current level in yoga — beginner, intermediate or advanced?"]);
assert.match(intermediateAnswer, /intermediate base/);
assert.match(intermediateAnswer, /main goal/i);

// ---- Trainer: no exact repeat of the previous reply when variants exist
const firstFees = T("What are your fees?");
const secondFees = T("What are your fees?", [firstFees]);
assert.notEqual(secondFees, firstFees);
assert.match(secondFees, /charges depend/);

// ---- Trainer: unknown / irrelevant -> helpful redirect, never an error
assert.match(T("What is the capital of France?"), /specialization is|focus on|help with questions about training/);
assert.match(T("   "), /Please send a message/);

// ---- Player: greetings & identity
assert.match(P("Hi"), /Which sport are you interested in playing/);
assert.match(P("How are you?"), /Doing great/);
assert.match(P("Who are you?"), /automated assistant for this player profile/);
assert.match(P("Thank you"), /You're welcome! Hope you find a great playing partner/);
assert.match(P("Bye"), /See you! Have a great game/);

// ---- Player: sports preferences are profile-bound
assert.match(P("Which sports do you play?"), /primary sport is Badminton/);
assert.match(P("Do you play badminton?"), /lists badminton/);
assert.match(P("Do you play cricket?"), /Cricket isn't listed on my profile/);
assert.match(P("I like badminton"), /casual games or competitive matches/);
assert.match(P("I like cricket"), /Cricket isn't listed/);
assert.match(P("I want to play tennis"), /isn't listed on my profile|casual games or competitive matches/);
assert.match(P("DO YOU PLAY BADMINTON?"), /lists badminton/);
assert.match(P("do you play badmiton?"), /lists badminton/);
assert.match(P("Can we play together?"), /discuss your preferred sport|compare preferences/);

// ---- Player: skill levels
assert.match(P("I'm a beginner"), /similar experience/);
assert.match(P("I'm intermediate"), /What kind of games do you usually enjoy/);
assert.match(P("I'm advanced"), /competitive matches or regular practice/);
assert.match(P("I don't know how to play"), /relaxed, casual games/);
assert.match(P("I haven't played for years"), /relaxed, casual games/);
assert.match(P("What is your skill level?"), /intermediate in Badminton|Intermediate.*3 years|at intermediate level/);

// ---- Player: location & distance (never invents the player's location)
const liveIn = P("I live in HSR Layout");
assert.match(liveIn, /Layout — noted|Layout.*noted/);
assert.match(liveIn, /comfortable travelling/);
assert.match(P("Do you play near me?"), /preferred location|preferred area/);
assert.match(P("Which ground do you prefer?"), /outdoor ground, indoor court or sports facility/);
assert.doesNotMatch(P("Where do you play?"), /HSR|Koramangala|Bengaluru|nearby available/);

// ---- Player: schedules
assert.match(P("When do you play?"), /days and times are convenient/);
assert.match(P("Can we play tomorrow?"), /confirm availability/);
assert.match(P("Are you free on Sunday?"), /availability needs to be confirmed/);
assert.match(P("I prefer evening games"), /Evening games sound like an option/);
assert.match(P("Can we play every weekend?"), /weekend|Weekend/);

// ---- Player: game preferences (spec examples)
assert.match(P("I want someone to play badminton doubles."), /regular doubles practice/);
assert.match(P("I want to play cricket on weekends."), /join an existing team or organize a weekend match/);
assert.match(P("I want casual games"), /casual|practice|competitive/);
assert.match(P("Singles please"), /Singles sounds good|regular singles practice/);

// ---- Player: context (short answers)
assert.match(
  P("Table Tennis", ["Hey! Which sport are you interested in playing? My main sport is Badminton."]),
  /lists table tennis/
);
assert.match(
  P("Koramangala", ["Tell me your preferred location so we can discuss a suitable playing area. Which area is convenient for you?"]),
  /Koramangala — noted/
);

// ---- Player: conversation chains — answers get related follow-ups, never a repeat
const casualAnswer = P("Casual please", ["That's great! Are you looking for casual games or competitive matches?"]);
assert.match(casualAnswer, /Casual games it is/);
assert.match(casualAnswer, /Which sport would you like to play/);
assert.doesNotMatch(casualAnswer, /casual games or competitive matches\?/i);

const sportAfterCasual = P("Badminton", [casualAnswer]);
assert.match(sportAfterCasual, /Badminton — great pick/);
assert.match(sportAfterCasual, /What level do you play at/);
assert.doesNotMatch(sportAfterCasual, /casual game or a competitive match\?/i);

const levelAnswer = P("beginner", ["What level are you comfortable playing at?"]);
assert.match(levelAnswer, /beginner level noted/);
assert.match(levelAnswer, /casual games, practice sessions or competitive matches/);
assert.doesNotMatch(levelAnswer, /What level are you/);

const doublesAnswer = P("doubles", ["Are you looking for a partner for regular doubles practice or someone to join occasional matches?"]);
assert.match(doublesAnswer, /Doubles it is/);
assert.match(doublesAnswer, /regular partner|occasional matches/);

const competitiveAnswer = P("competitive", ["Are you looking for casual games or competitive matches?"]);
assert.match(competitiveAnswer, /Competitive matches/);
assert.doesNotMatch(competitiveAnswer, /casual games or competitive matches\?/i);

// ---- Player: unknown -> helpful profile-based fallback
assert.match(P("What is the capital of France?"), /profile lists|mainly play|help discuss sports/);
assert.match(P("   "), /Please send a message/);

// ---- Player: repeated message varies when variants exist
const firstSkill = P("What is your experience?");
const secondSkill = P("What is your experience?", [firstSkill]);
assert.notEqual(secondSkill, firstSkill);

console.log("Chat rule checks passed (trainer + player intents, variants, typos, context, multi-question, no-repeat).");
