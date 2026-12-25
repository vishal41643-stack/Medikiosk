import { logger } from "../../../config/logger.js";

export const RedFlagPriority = Object.freeze({
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  CRITICAL: "critical",
});

export const RED_FLAG_PATTERNS = Object.freeze({
  severe_breathing_difficulty: [
    "cannot breathe",
    "can't breathe",
    "difficulty breathing",
    "breathing difficulty",
    "having difficulty breathing",
    "i cannot breathe",
    "i can't breathe",
    "i am having difficulty breathing",
    "i am having severe difficulty breathing",
    "severe difficulty breathing",
    "shortness of breath",
    "severe shortness of breath",
    "gasping for air",
    "gasping for breath",
    "suffocating",
    "i am suffocating",
    "air hunger",
    "saans nahi aa rahi",
    "saans lene mein dikkat",
    "saans lene me dikkat",
    "saans lene mein bahut dikkat",
    "saans lene me bahut dikkat",
    "saans phool rahi",
    "saans phool rahi hai",
    "bahut saans phool rahi hai",
    "सांस नहीं आ रही",
    "साँस नहीं आ रही",
    "सांस लेने में दिक्कत",
    "साँस लेने में दिक्कत",
    "सांस लेने में बहुत दिक्कत",
    "साँस लेने में बहुत दिक्कत",
    "सांस फूल रही है",
    "साँस फूल रही है",
    "শ্বাস নিতে পারছি না",
    "শ্বাস নিতে কষ্ট হচ্ছে",
    "শ্বাস নিতে খুব কষ্ট হচ্ছে",
    "শ্বাসকষ্ট হচ্ছে",
    "খুব শ্বাসকষ্ট হচ্ছে",
    "श्वास घेता येत नाही",
    "श्वास घेण्यास त्रास होत आहे",
    "श्वास घेण्यास खूप त्रास होत आहे",
    "श्वास घेण्यास अडचण होत आहे",
    "खूप श्वास घेण्यास त्रास होत आहे",
    "श्वास घेताना खूप त्रास होत आहे",
    "मला श्वास घेता येत नाही",
  ],

  loss_of_consciousness: [
    "lost consciousness",
    "passed out",
    "pass out",
    "unconscious",
    "i was unconscious",
    "i became unconscious",
    "i fainted",
    "fainted",
    "behosh ho gaya",
    "behosh ho gayi",
    "behosh ho gaya tha",
    "behosh ho gayi thi",
    "main behosh ho gaya",
    "main behosh ho gayi",
    "hosh kho diya",
    "बेहोश हो गया",
    "बेहोश हो गई",
    "बेहोश हो गया था",
    "बेहोश हो गई थी",
    "मैं बेहोश हो गया",
    "मैं बेहोश हो गई",
    "होश खो दिया",
    "অজ্ঞান হয়ে গিয়েছিলাম",
    "আমি অজ্ঞান হয়ে গিয়েছিলাম",
    "জ্ঞান হারিয়েছিলাম",
    "জ্ঞান হারিয়ে ফেলেছিলাম",
    "बेशुद्ध झालो",
    "बेशुद्ध झाले",
    "बेशुद्ध झालो होतो",
    "बेशुद्ध झाले होते",
    "मी बेशुद्ध झालो",
    "मी बेशुद्ध झाले",
    "शुद्ध हरपली",
  ],

  severe_chest_pain: [
    "severe chest pain",
    "very severe chest pain",
    "chest pain is severe",
    "i have severe chest pain",
    "extreme chest pain",
    "very bad chest pain",
    "unbearable chest pain",
    "bahut tez seene ka dard",
    "bahut zyada seene mein dard",
    "bahut zyada seene me dard",
    "seene mein bahut tez dard",
    "seene me bahut tez dard",
    "seene ka bahut zyada dard",
    "बहुत तेज सीने का दर्द",
    "बहुत ज्यादा सीने में दर्द",
    "सीने में बहुत तेज दर्द",
    "सीने में बहुत ज्यादा दर्द",
    "सीने का बहुत ज्यादा दर्द",
    "বুকে খুব তীব্র ব্যথা",
    "বুকে প্রচণ্ড ব্যথা",
    "বুকে খুব বেশি ব্যথা",
    "বুকে অসহ্য ব্যথা",
    "তীব্র বুকে ব্যথা",
    "छातीत खूप तीव्र वेदना",
    "छातीत खूप जास्त वेदना",
    "छातीत तीव्र वेदना",
    "छातीत असह्य वेदना",
    "छातीत खूप दुखत आहे",
  ],

  severe_bleeding: [
    "heavy bleeding",
    "bleeding heavily",
    "bleeding a lot",
    "i am bleeding heavily",
    "i am bleeding a lot",
    "severe bleeding",
    "blood is pouring",
    "bahut zyada khoon",
    "bahut khoon beh raha",
    "khoon bahut beh raha",
    "bahut zyada khoon beh raha",
    "bahut khoon nikal raha",
    "बहुत ज्यादा खून",
    "बहुत खून बह रहा",
    "खून बहुत बह रहा",
    "बहुत ज्यादा खून बह रहा",
    "बहुत खून निकल रहा",
    "অনেক রক্তপাত হচ্ছে",
    "খুব বেশি রক্তপাত হচ্ছে",
    "অনেক রক্ত বের হচ্ছে",
    "খুব বেশি রক্ত বের হচ্ছে",
    "প্রচুর রক্তপাত হচ্ছে",
    "खूप रक्तस्राव होत आहे",
    "खूप जास्त रक्तस्राव होत आहे",
    "खूप रक्त वाहत आहे",
    "खूप जास्त रक्त वाहत आहे",
    "प्रचंड रक्तस्राव होत आहे",
  ],

  gastrointestinal_bleeding: [
    "blood in my stool",
    "blood in my stools",
    "blood in my poop",
    "blood in my bowel movement",
    "blood in my bowel movements",
    "passing blood in stool",
    "passing blood with stool",
    "blood mixed with stool",
    "blood mixed with my stool",
    "bloody stool",
    "bloody stools",
    "black tarry stool",
    "black tarry stools",
    "vomiting blood",
    "throwing up blood",
    "vomit blood",
    "blood in vomit",
    "vomiting coffee ground material",
    "stool mein khoon",
    "stool me khoon",
    "potty mein khoon",
    "potty me khoon",
    "mal mein khoon",
    "mal me khoon",
    "paikhane mein khoon",
    "paikhane me khoon",
    "mal ke saath khoon",
    "stool ke saath khoon",
    "potty ke saath khoon",
    "khoon wala stool",
    "khooni stool",
    "kaala stool",
    "kala stool",
    "kaali potty",
    "kali potty",
    "khoon ki ulti",
    "ulti mein khoon",
    "ulti me khoon",
    "मल में खून",
    "मल में रक्त",
    "मल के साथ खून",
    "पाखाने में खून",
    "पाखाने के साथ खून",
    "पॉटी में खून",
    "पॉटी के साथ खून",
    "खूनी मल",
    "खून की उल्टी",
    "उल्टी में खून",
    "काला मल",
    "काली पॉटी",
    "পায়খানায় রক্ত",
    "পায়খানার সঙ্গে রক্ত",
    "মলের সঙ্গে রক্ত",
    "মলের মধ্যে রক্ত",
    "পায়খানায় রক্তপাত",
    "রক্ত বমি",
    "शौचात रक्त",
    "शौचामध्ये रक्त",
    "मलात रक्त",
    "मलामध्ये रक्त",
    "शौचासोबत रक्त",
    "रक्ताची उलटी",
    "उलटीत रक्त",
  ],

  sudden_weakness_or_paralysis: [
    "sudden weakness",
    "sudden paralysis",
    "one side is weak",
    "one side weakness",
    "suddenly weak",
    "suddenly have weakness on one side",
    "weakness on one side",
    "weak on one side",
    "sudden numbness",
    "one side is numb",
    "one side numbness",
    "ek taraf kamzori",
    "ek side kamzor",
    "achanak kamzori",
    "ek taraf achanak kamzori",
    "ek side achanak kamzor",
    "ek taraf sunn",
    "ek side sunn",
    "haath pair mein achanak kamzori",
    "एक तरफ कमजोरी",
    "एक तरफ़ कमजोरी",
    "एक साइड कमजोर",
    "अचानक कमजोरी",
    "एक तरफ अचानक कमजोरी",
    "एक तरफ सुन्न",
    "एक साइड सुन्न",
    "हाथ पैर में अचानक कमजोरी",
    "হঠাৎ দুর্বলতা",
    "হঠাৎ এক পাশ দুর্বল",
    "শরীরের এক পাশ দুর্বল",
    "এক পাশ অবশ",
    "হঠাৎ পক্ষাঘাত",
    "এক পাশে হঠাৎ দুর্বলতা",
    "अचानक अशक्तपणा",
    "अचानक कमजोरी",
    "शरीराची एक बाजू कमजोर",
    "एक बाजू सुन्न",
    "अचानक पक्षाघात",
    "एका बाजूला अचानक कमजोरी",
  ],
});

export const RED_FLAG_PRIORITIES = Object.freeze({
  severe_breathing_difficulty: RedFlagPriority.CRITICAL,
  loss_of_consciousness: RedFlagPriority.CRITICAL,
  severe_chest_pain: RedFlagPriority.CRITICAL,
  severe_bleeding: RedFlagPriority.CRITICAL,
  sudden_weakness_or_paralysis: RedFlagPriority.CRITICAL,
  gastrointestinal_bleeding: RedFlagPriority.CRITICAL,
});

function normalizeText(text) {
  return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function wb(inner) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${inner}(?![\\p{L}\\p{N}_])`, "iu");
}

const RELATIONSHIP_PATTERNS = [
  wb("my brother"),
  wb("my sister"),
  wb("my father"),
  wb("my mother"),
  wb("my friend"),
  wb("my husband"),
  wb("my wife"),
  wb("my son"),
  wb("my daughter"),
  wb("my child"),
  wb("my relative"),
  wb("my bhai"),
  wb("my behen"),
  wb("mere bhai"),
  wb("meri behen"),
  wb("mere papa"),
  wb("meri maa"),
  wb("mere dost"),
  wb("mera beta"),
  wb("meri beti"),
];

const FIRST_PERSON_PATTERNS = [
  wb("i"),
  wb("me"),
  wb("mujhe"),
  wb("main"),
  wb("मैं"),
  wb("मुझे"),
  wb("मी"),
  wb("मला"),
  wb("আমি"),
  wb("আমার"),
];

const FIRST_PERSON_SEMANTIC_PATTERNS = [
  ...FIRST_PERSON_PATTERNS,
  wb("myself"),
];

const NEGATION_BEFORE_PATTERNS = [
  /(?<![\p{L}\p{N}_])did not\s*$/iu,
  /(?<![\p{L}\p{N}_])didn't\s*$/iu,
  /(?<![\p{L}\p{N}_])do not\s*$/iu,
  /(?<![\p{L}\p{N}_])don't\s*$/iu,
  /(?<![\p{L}\p{N}_])does not\s*$/iu,
  /(?<![\p{L}\p{N}_])doesn't\s*$/iu,
  /(?<![\p{L}\p{N}_])did not have\s*$/iu,
  /(?<![\p{L}\p{N}_])didn't have\s*$/iu,
  /(?<![\p{L}\p{N}_])do not have\s*$/iu,
  /(?<![\p{L}\p{N}_])don't have\s*$/iu,
  /(?<![\p{L}\p{N}_])does not have\s*$/iu,
  /(?<![\p{L}\p{N}_])doesn't have\s*$/iu,
  /(?<![\p{L}\p{N}_])did not experience\s*$/iu,
  /(?<![\p{L}\p{N}_])didn't experience\s*$/iu,
  /(?<![\p{L}\p{N}_])do not experience\s*$/iu,
  /(?<![\p{L}\p{N}_])don't experience\s*$/iu,
  /(?<![\p{L}\p{N}_])does not experience\s*$/iu,
  /(?<![\p{L}\p{N}_])doesn't experience\s*$/iu,
  /(?<![\p{L}\p{N}_])not experiencing\s*$/iu,
  /(?<![\p{L}\p{N}_])not having\s*$/iu,
  /(?<![\p{L}\p{N}_])without\s*$/iu,
  /(?<![\p{L}\p{N}_])no\s*$/iu,
  /(?<![\p{L}\p{N}_])never\s*$/iu,
  /(?<![\p{L}\p{N}_])nahi\s*$/iu,
  /(?<![\p{L}\p{N}_])nahin\s*$/iu,
];

const NARRATIVE_CONTEXT_PATTERNS = [
  wb("someone"),
  wb("somebody"),
  wb("a person"),
  wb("another person"),
  wb("in a movie"),
  wb("in the movie"),
  wb("movie about"),
  wb("watched a movie"),
  wb("watching a movie"),
  wb("story about"),
  wb("story of"),
  wb("in a story"),
];

const CONTEXTUAL_PATTERNS = [
  ...NARRATIVE_CONTEXT_PATTERNS,
  ...RELATIONSHIP_PATTERNS,
];

const SEMANTIC_DENIAL_PATTERNS = [
  wb("do not have"),
  wb("don't have"),
  wb("does not have"),
  wb("doesn't have"),
  wb("do not experience"),
  wb("don't experience"),
  wb("does not experience"),
  wb("doesn't experience"),
  wb("not experiencing"),
  wb("not having"),
  wb("no signs of"),
  wb("no symptom of"),
  wb("no symptoms of"),
  wb("without any"),
  wb("there is no"),
  wb("there are no"),
  wb("no\\s+(?:blood|bleeding|chest pain|pain|weakness|numbness)"),
  wb("nahi hai"),
  wb("nahi ho raha"),
  wb("nahi ho rahi"),
  wb("nahin hai"),
  wb("nahin ho raha"),
  wb("nahin ho rahi"),
];

function iterPhraseOccurrences(normalizedText, phrase) {
  const normalizedPhrase = normalizeText(phrase);
  if (!normalizedPhrase) return [];

  const indices = [];
  let start = 0;
  while (true) {
    const index = normalizedText.indexOf(normalizedPhrase, start);
    if (index < 0) break;
    indices.push(index);
    start = index + Math.max(normalizedPhrase.length, 1);
  }
  return indices;
}

function isNegatedOrContextual(normalizedText, phrase, phraseIndex) {
  if (phraseIndex < 0) return false;
  const before = normalizedText.slice(0, phraseIndex).trim();
  let context = before.slice(-180);

  for (const relPattern of RELATIONSHIP_PATTERNS) {
    const match = relPattern.exec(before);
    if (match) {
      const afterRel = before.slice(match.index + match[0].length);
      if (FIRST_PERSON_PATTERNS.some((fp) => fp.test(afterRel))) {
        context = "";
      }
    }
  }

  if (NEGATION_BEFORE_PATTERNS.some((p) => p.test(before))) {
    return true;
  }

  return CONTEXTUAL_PATTERNS.some((p) => p.test(context));
}

function looksLikeSemanticNegation(normalizedText) {
  return SEMANTIC_DENIAL_PATTERNS.some((p) => p.test(normalizedText));
}

function extractText(answer) {
  if (answer === null || answer === undefined) return "";
  if (typeof answer === "string") return answer;
  if (typeof answer === "object") {
    for (const key of ["text", "answer", "transcript", "value", "content"]) {
      if (typeof answer[key] === "string") return answer[key];
    }
  }
  return "";
}

function noFlag() {
  return {
    detected: false,
    category: null,
    matched_pattern: null,
    flag_id: null,
    priority: null,
    matched_fields: [],
    matched_text: null,
    explanation: null,
  };
}

function detectedRuleFlag(flagId, matchedPhrase, matchedText) {
  const priority = RED_FLAG_PRIORITIES[flagId] ?? RedFlagPriority.HIGH;
  return {
    detected: true,
    category: flagId,
    matched_pattern: matchedPhrase,
    flag_id: flagId,
    priority,
    matched_fields: [],
    matched_text: matchedText,
    explanation: `Predefined red-flag pattern matched: ${matchedPhrase} (rule)`,
  };
}

function detectedSemanticFlag(semanticResult, matchedText) {
  const flagId = semanticResult?.category;
  if (!flagId) return noFlag();

  const priority = RED_FLAG_PRIORITIES[flagId] ?? RedFlagPriority.HIGH;
  const scoreText =
    typeof semanticResult.score === "number"
      ? semanticResult.score.toFixed(3)
      : "unknown";

  return {
    detected: true,
    category: flagId,
    matched_pattern: semanticResult.matched_text ?? null,
    flag_id: flagId,
    priority,
    matched_fields: [],
    matched_text: matchedText,
    explanation: `Semantic red-flag detection matched '${flagId}' with similarity score ${scoreText}.`,
  };
}

export class RedFlagDetector {
  constructor({
    patterns = RED_FLAG_PATTERNS,
    useSemantic = true,
    semanticService = null,
  } = {}) {
    this.patterns = patterns;
    this.useSemantic = Boolean(useSemantic);
    this.semanticService = semanticService;
  }

  detectSync(answer) {
    const text = extractText(answer);
    const normalizedText = normalizeText(text);
    if (!normalizedText) return noFlag();

    for (const [flagId, patterns] of Object.entries(this.patterns)) {
      for (const phrase of patterns) {
        for (const phraseIndex of iterPhraseOccurrences(normalizedText, phrase)) {
          if (isNegatedOrContextual(normalizedText, phrase, phraseIndex)) {
            continue;
          }
          return detectedRuleFlag(flagId, phrase, text);
        }
      }
    }

    return noFlag();
  }

  async detect(answer) {
    const ruleHit = this.detectSync(answer);
    if (ruleHit.detected) {
      return ruleHit;
    }

    const text = extractText(answer);
    const normalizedText = normalizeText(text);
    if (!normalizedText || !this.useSemantic || !this.semanticService) {
      return noFlag();
    }

    const isNarrative = NARRATIVE_CONTEXT_PATTERNS.some((p) => p.test(normalizedText));
    const hasRelationship = RELATIONSHIP_PATTERNS.some((p) => p.test(normalizedText));
    const hasFirstPerson = FIRST_PERSON_SEMANTIC_PATTERNS.some((p) =>
      p.test(normalizedText)
    );
    const isContextual = isNarrative || (hasRelationship && !hasFirstPerson);

    if (isContextual || looksLikeSemanticNegation(normalizedText)) {
      return noFlag();
    }

    try {
      const semanticResult = await this.semanticService.predictRedFlag(normalizedText);
      if (semanticResult && semanticResult.detected) {
        return detectedSemanticFlag(semanticResult, text);
      }
    } catch (err) {
      logger.warn(
        { err: err?.message },
        "Semantic red-flag service unavailable; continuing with rule-based result"
      );
    }

    return noFlag();
  }
}
