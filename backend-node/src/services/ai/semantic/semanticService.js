import { config } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import { checkServiceHealth, requestJson } from "../httpClient.js";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

const CATEGORY_RELEVANCE_ANCHORS = Object.freeze({
  severe_breathing_difficulty: [
    "breathe", "breathing", "breath", "shortness of breath", "air",
    "saans", "sans", "dam ghut", "dam", "hawa", "gasping", "gasp", "suffocating", "air hunger",
    "सांस", "साँस", "श्वास", "दम", "हवा", "हांफ", "घुटन",
    "শ্বাস", "দম", "হাঁপ", "দমবন্ধ",
    "श्वास घे",
  ],
  loss_of_consciousness: [
    "conscious", "unconscious", "faint", "fainted", "fainting",
    "passed out", "pass out", "blackout",
    "behosh", "hosh", "behoshi",
    "बेहोश", "होश", "बेहोशी",
    "অজ্ঞান", "জ্ঞান হার",
    "बेशुद्ध", "शुद्ध हर",
  ],
  severe_chest_pain: [
    "chest", "chest pain",
    "seena", "seene", "seenay",
    "सीना", "सीने", "छाती",
    "বুক",
    "छातीत",
  ],
  severe_bleeding: [
    "blood", "bleed", "bleeding", "bleed out",
    "khoon", "khun",
    "खून", "रक्त", "ब्लीडिंग", "रक्तस्राव",
    "রক্ত", "রক্তপাত",
  ],
  sudden_weakness_or_paralysis: [
    "weak", "weakness", "numb", "numbness",
    "paralysis", "paralyzed", "strength", "move",
    "kamzori", "kamzor", "sunn", "lakwa", "taqat",
    "कमजोरी", "कमजोर", "सुन्न", "लकवा", "पक्षाघात", "ताकत",
    "দুর্বল", "দুর্বলতা", "অবশ", "পক্ষাঘাত", "শক্তি",
    "अशक्त", "ताकद",
  ],
  gastrointestinal_bleeding: [
    "stool", "stools", "feces", "faeces", "bowel movement",
    "bowel movements", "poop", "poo", "black stool", "tarry stool",
    "vomit", "vomiting", "vomited", "throwing up",
    "potty", "stool mein", "stool me", "mal", "paikhana",
    "मल", "पाखाना", "पॉटी", "शौच",
    "মল", "পায়খানা", "পায়খানা",
  ],
});

const BLOOD_ANCHORS = [
  "blood", "bleed", "bleeding", "khoon", "khun",
  "खून", "रक्त", "ब्लीडिंग", "रक्तस्राव",
  "রক্ত", "রক্তপাত",
];

const GI_CONTEXT_ANCHORS = CATEGORY_RELEVANCE_ANCHORS.gastrointestinal_bleeding;

function wb(inner) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${inner}(?![\\p{L}\\p{N}_])`, "iu");
}

function wbGlobal(inner) {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${inner}(?![\\p{L}\\p{N}_])`, "giu");
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(text) {
  return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function containsAnchor(text, anchor) {
  const norm = normalizeText(text);
  const normAnchor = normalizeText(anchor);
  if (!norm || !normAnchor) return false;
  return wb(escapeRegExp(normAnchor)).test(norm);
}

const CATEGORY_NEGATION_PATTERNS = Object.freeze({
  severe_breathing_difficulty: [
    wb("no breathing difficulty"),
    wb("no difficulty breathing"),
    wb("no trouble breathing"),
    wb("no problem breathing"),
    wb("no breathing problems?"),
    wb("no shortness of breath"),
    wb("without breathing difficulty"),
    wb("without difficulty breathing"),
    wb("without trouble breathing"),
    wb("without any breathing problems?"),
    wb("i do not have (?:any )?(?:breathing difficulty|difficulty breathing|trouble breathing|breathing problems?)"),
    wb("i don't have (?:any )?(?:breathing difficulty|difficulty breathing|trouble breathing|breathing problems?)"),
    wb("i do not experience (?:any )?(?:breathing difficulty|difficulty breathing|trouble breathing)"),
    wb("i don't experience (?:any )?(?:breathing difficulty|difficulty breathing|trouble breathing)"),
    wb("i am not having (?:any )?(?:breathing difficulty|difficulty breathing|trouble breathing)"),
    wb("i'm not having (?:any )?(?:breathing difficulty|difficulty breathing|trouble breathing)"),
    wb("breathing is normal"),
    wb("breathing is fine"),
    wb("i can breathe normally"),
    wb("saans lene mein (?:koi )?(?:dikkat|mushkil|pareshani) nahi"),
    wb("saans lene me (?:koi )?(?:dikkat|mushkil|pareshani) nahi"),
    wb("saans ki (?:koi )?(?:dikkat|problem|pareshani) nahi"),
    wb("सांस लेने में (?:कोई )?(?:दिक्कत|मुश्किल|परेशानी) नहीं"),
    wb("साँस लेने में (?:कोई )?(?:दिक्कत|मुश्किल|परेशानी) नहीं"),
    wb("श्वास घेण्यास (?:काही )?(?:त्रास|अडचण) नाही"),
    wb("শ্বাস নিতে (?:কোনও |কোনো )?(?:কষ্ট|অসুবিধা) নেই"),
  ],
  loss_of_consciousness: [
    wb("no loss of consciousness"),
    wb("did not lose consciousness"),
    wb("didn't lose consciousness"),
    wb("do not lose consciousness"),
    wb("don't lose consciousness"),
    wb("never lost consciousness"),
    wb("did not faint"),
    wb("didn't faint"),
    wb("never fainted"),
    wb("did not pass out"),
    wb("didn't pass out"),
    wb("never passed out"),
    wb("no fainting"),
    wb("behosh nahi hua"),
    wb("बेहोश नहीं हुआ"),
    wb("बेहोश नहीं हुई"),
  ],
  severe_chest_pain: [
    wb("no chest pain"),
    wb("no pain in (?:my )?chest"),
    wb("i do not have (?:any )?chest pain"),
    wb("i don't have (?:any )?chest pain"),
    wb("my chest does not hurt"),
    wb("my chest doesn't hurt"),
    wb("seene mein (?:koi )?dard nahi"),
    wb("seene me (?:koi )?dard nahi"),
    wb("सीने में (?:कोई )?दर्द नहीं"),
    wb("छाती में (?:कोई )?दर्द नहीं"),
  ],
  severe_bleeding: [
    wb("no bleeding"),
    wb("not bleeding"),
    wb("there is no bleeding"),
    wb("i am not bleeding"),
    wb("i'm not bleeding"),
    wb("no blood is coming out"),
    wb("no blood"),
    wb("khoon nahi beh raha"),
    wb("खून नहीं बह रहा"),
    wb("कोई रक्तस्राव नहीं"),
    wb("কোনও রক্তপাত হচ্ছে না"),
    wb("कोणताही रक्तस्राव नाही"),
  ],
  sudden_weakness_or_paralysis: [
    wb("no weakness"),
    wb("not weak"),
    wb("no numbness"),
    wb("not numb"),
    wb("no paralysis"),
    wb("not paralyzed"),
    wb("i do not have (?:any )?(?:weakness|numbness|paralysis)"),
    wb("i don't have (?:any )?(?:weakness|numbness|paralysis)"),
    wb("kamzori nahi hai"),
    wb("sunn nahi hai"),
    wb("कमजोरी नहीं है"),
    wb("सुन्न नहीं है"),
  ],
  gastrointestinal_bleeding: [
    wb("no blood in (?:my )?stool"),
    wb("no blood in (?:my )?stools"),
    wb("no blood in (?:my )?vomit"),
    wb("no blood in (?:my )?bowel movements?"),
    wb("no bloody stool"),
    wb("my stool is not bloody"),
    wb("my stools are not bloody"),
    wb("my stool is not black"),
    wb("stool mein khoon nahi"),
    wb("stool me khoon nahi"),
    wb("mal mein khoon nahi"),
    wb("मल में खून नहीं"),
    wb("मल में रक्त नहीं"),
    wb("পায়খানায় রক্ত নেই"),
    wb("मलामध्ये रक्त नाही"),
  ],
});

const POSITIVE_CATEGORY_PATTERNS = Object.freeze({
  severe_breathing_difficulty: [
    wbGlobal("cannot breathe"),
    wbGlobal("can't breathe"),
    wbGlobal("unable to breathe"),
    wbGlobal("struggling to breathe"),
    wbGlobal("gasping"),
    wbGlobal("gasping for (?:air|breath)"),
    wbGlobal("suffocating"),
    wbGlobal("air hunger"),
    wbGlobal("saans nahi aa rahi"),
    wbGlobal("दम घुट रहा"),
    wbGlobal("सांस नहीं आ रही"),
    wbGlobal("श्वास घेता येत नाही"),
  ],
  loss_of_consciousness: [
    wbGlobal("passed out"),
    wbGlobal("fainted"),
    wbGlobal("lost consciousness"),
    wbGlobal("black(?:ed)? out"),
    wbGlobal("बेहोश हो गया"),
    wbGlobal("बेहोश हो गई"),
  ],
  severe_chest_pain: [
    wbGlobal("severe chest pain"),
    wbGlobal("crushing chest pain"),
    wbGlobal("extreme chest pain"),
    wbGlobal("unbearable chest pain"),
    wbGlobal("bahut (?:tez|zyada) seene (?:mein|me) dard"),
    wbGlobal("बहुत तेज सीने में दर्द"),
  ],
  severe_bleeding: [
    wbGlobal("bleeding heavily"),
    wbGlobal("bleeding a lot"),
    wbGlobal("severe bleeding"),
    wbGlobal("bleeding will not stop"),
    wbGlobal("bahut zyada khoon beh raha"),
    wbGlobal("बहुत ज्यादा खून बह रहा"),
  ],
  sudden_weakness_or_paralysis: [
    wbGlobal("suddenly cannot move"),
    wbGlobal("sudden paralysis"),
    wbGlobal("sudden weakness"),
    wbGlobal("one side .*weak"),
    wbGlobal("achanak kamzori"),
    wbGlobal("अचानक कमजोरी"),
  ],
  gastrointestinal_bleeding: [
    wbGlobal("blood in my stool"),
    wbGlobal("vomiting blood"),
    wbGlobal("black tarry stool"),
    wbGlobal("स्टूल में खून"),
    wbGlobal("मल में खून"),
  ],
});

const DENIAL_BEFORE_POSITIVE =
  /(?:(?<![\p{L}\p{N}_])(?:no|without|did not|didn't|do not|don't|does not|doesn't|never|nahi|nahin)\s*)$/iu;

function hasCategoryRelevance(text, category) {
  if (!category) return false;
  if (category === "gastrointestinal_bleeding") {
    const hasBlood = BLOOD_ANCHORS.some((a) => containsAnchor(text, a));
    const hasGi = GI_CONTEXT_ANCHORS.some((a) => containsAnchor(text, a));
    return hasBlood && hasGi;
  }
  return (CATEGORY_RELEVANCE_ANCHORS[category] || []).some((a) =>
    containsAnchor(text, a)
  );
}

function isExplicitCategoryNegation(text, category) {
  const norm = normalizeText(text);
  return (CATEGORY_NEGATION_PATTERNS[category] || []).some((p) => p.test(norm));
}

function hasPositiveCategoryLanguage(text, category) {
  const norm = normalizeText(text);
  for (const pattern of POSITIVE_CATEGORY_PATTERNS[category] || []) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(norm)) !== null) {
      const before = norm.slice(0, match.index).trimEnd();
      if (DENIAL_BEFORE_POSITIVE.test(before)) {
        continue;
      }
      return true;
    }
  }
  return false;
}

export const SEMANTIC_RED_FLAG_CONCEPTS = Object.freeze({
  severe_breathing_difficulty: [
    "I cannot breathe properly.",
    "I am unable to breathe.",
    "I am struggling to breathe.",
    "I am having severe difficulty breathing.",
    "I cannot get enough air.",
    "I am struggling to get enough air.",
    "I am having severe shortness of breath.",
    "Mujhe saans lene mein bahut dikkat ho rahi hai.",
    "Mujhe saans lene mein bahut zyada dikkat hai.",
    "Meri saans nahi aa rahi hai.",
    "Mujhe saans lene mein problem ho rahi hai.",
    "Saans lene mein bahut mushkil ho rahi hai.",
    "Mujhe theek se saans nahi aa rahi.",
    "मुझे सांस लेने में बहुत दिक्कत हो रही है।",
    "मुझे सांस लेने में बहुत ज्यादा दिक्कत है।",
    "मेरी सांस नहीं आ रही है।",
    "मुझे सांस लेने में परेशानी हो रही है।",
    "सांस लेने में बहुत मुश्किल हो रही है।",
    "আমার শ্বাস নিতে খুব কষ্ট হচ্ছে।",
    "श्वास घेण्यास खूप त्रास होत आहे.",
  ],
  loss_of_consciousness: [
    "I lost consciousness.",
    "I became unconscious.",
    "I fainted and lost consciousness.",
    "I passed out.",
    "I was unconscious.",
    "I suddenly became unconscious.",
    "I blacked out.",
    "Main behosh ho gaya tha.",
    "Mujhe behoshi ho gayi thi.",
    "Main behosh ho gaya.",
    "Main behosh ho gayi thi.",
    "Main achanak behosh ho gaya tha.",
    "मैं बेहोश हो गया था।",
    "मुझे बेहोशी हो गई थी।",
    "मैं बेहोश हो गया।",
    "मैं अचानक बेहोश हो गया था।",
    "আমি জ্ঞান হারিয়েছিলাম।",
    "मी बेशुद्ध झालो.",
  ],
  severe_chest_pain: [
    "I have severe chest pain.",
    "I have very strong pain in my chest.",
    "I have intense chest pain.",
    "My chest hurts severely.",
    "I am having crushing chest pain.",
    "I have severe pressure or pain in my chest.",
    "Mere seene mein bahut tez dard hai.",
    "Mere chest mein bahut zyada pain hai.",
    "Seene mein bahut tez dard ho raha hai.",
    "Mere seene mein bahut zyada dard ho raha hai.",
    "Chest mein severe pain ho raha hai.",
    "मेरे सीने में बहुत तेज दर्द है।",
    "मेरे सीने में बहुत ज्यादा दर्द है।",
    "सीने में बहुत तेज दर्द हो रहा है।",
    "मेरे सीने में बहुत ज्यादा दर्द हो रहा है।",
    "বুকে খুব তীব্র ব্যথা হচ্ছে।",
    "छातीत खूप तीव्र वेदना होत आहेत.",
  ],
  severe_bleeding: [
    "I am bleeding heavily.",
    "I am losing a lot of blood.",
    "The bleeding is severe.",
    "The bleeding will not stop.",
    "I have severe uncontrolled bleeding.",
    "A large amount of blood is coming out.",
    "Bahut zyada khoon beh raha hai.",
    "Mera bahut khoon nikal raha hai.",
    "Khoon bahut zyada aa raha hai.",
    "Khoon behna band nahi ho raha.",
    "Bahut tez bleeding ho rahi hai.",
    "बहुत ज्यादा खून बह रहा है।",
    "मेरा बहुत खून निकल रहा है।",
    "खून बहुत ज्यादा आ रहा है।",
    "खून बहना बंद नहीं हो रहा है।",
    "बहुत तेज ब्लीडिंग हो रही है।",
    "খুব বেশি রক্তপাত হচ্ছে।",
    "खूप जास्त रक्तस्राव होत आहे.",
  ],
  sudden_weakness_or_paralysis: [
    "I suddenly became very weak.",
    "I suddenly lost strength.",
    "I suddenly cannot move one side of my body.",
    "One side of my body suddenly became weak.",
    "I suddenly developed paralysis.",
    "I suddenly cannot move my arm or leg.",
    "Mere sharir ke ek taraf achanak kamzori ho gayi.",
    "Mera ek haath achanak kamzor ho gaya.",
    "Mera ek pair achanak kamzor ho gaya.",
    "Main achanak ek taraf se kamzor ho gaya.",
    "Mere haath pair mein achanak taqat nahi hai.",
    "मेरे शरीर के एक तरफ अचानक कमजोरी हो गई।",
    "मेरा एक हाथ अचानक कमजोर हो गया।",
    "मेरा एक पैर अचानक कमजोर हो गया।",
    "मैं अचानक एक तरफ से कमजोर हो गया।",
    "मेरे हाथ पैर में अचानक ताकत नहीं है।",
    "হঠাৎ এক পাশ দুর্বল হয়ে গেছে।",
    "अचानक एका बाजूला कमजोरी आली.",
  ],
  gastrointestinal_bleeding: [
    "I have blood in my stool.",
    "There is blood in my stool.",
    "I am passing blood with my stool.",
    "I am passing blood in my bowel movements.",
    "My stool is bloody.",
    "My stools are bloody.",
    "My stool is black and tarry.",
    "I have black tarry stools.",
    "I am vomiting blood.",
    "I am throwing up blood.",
    "There is blood in my vomit.",
    "Mere stool mein khoon aa raha hai.",
    "Mere stool me khoon aa raha hai.",
    "Meri potty mein khoon aa raha hai.",
    "Meri potty me khoon aa raha hai.",
    "Mere mal mein khoon aa raha hai.",
    "Mal ke saath khoon aa raha hai.",
    "Stool ke saath khoon aa raha hai.",
    "Potty ke saath khoon aa raha hai.",
    "Khoon wali potty ho rahi hai.",
    "Meri ulti mein khoon aa raha hai.",
    "Khoon ki ulti ho rahi hai.",
    "Mera stool kala aur chipchipa hai.",
    "मेरे मल में खून आ रहा है।",
    "मल के साथ खून आ रहा है।",
    "पाखाने में खून आ रहा है।",
    "पॉटी में खून आ रहा है।",
    "खूनी मल हो रहा है।",
    "मेरा मल काला है।",
    "खून की उल्टी हो रही है।",
    "उल्टी में खून आ रहा है।",
    "আমার পায়খানায় রক্ত আসছে।",
    "মলের সঙ্গে রক্ত আসছে।",
    "পায়খানার সঙ্গে রক্ত আসছে।",
    "আমার পায়খানা রক্তাক্ত।",
    "রক্ত বমি হচ্ছে।",
    "माझ्या शौचात रक्त येत आहे.",
    "शौचासोबत रक्त येत आहे.",
    "मलामध्ये रक्त येत आहे.",
    "माझ्या उलटीत रक्त येत आहे.",
    "रक्ताची उलटी होत आहे.",
  ],
});

const ANCHOR_LIST = [];
const ANCHORS_BY_CATEGORY = new Map();
for (const [category, examples] of Object.entries(SEMANTIC_RED_FLAG_CONCEPTS)) {
  const indices = [];
  for (const example of examples) {
    indices.push(ANCHOR_LIST.length);
    ANCHOR_LIST.push({ category, text: example });
  }
  ANCHORS_BY_CATEGORY.set(category, indices);
}

function normalizeVector(values) {
  let sumSq = 0;
  for (let i = 0; i < values.length; i += 1) {
    sumSq += values[i] * values[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return values;
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    out[i] = values[i] / norm;
  }
  return out;
}

export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
  }
  return dot;
}

export function createSemanticService({
  geminiApiKey = config.GEMINI_API_KEY,
  geminiEmbeddingModel = config.GEMINI_EMBEDDING_MODEL,
  threshold = config.SEMANTIC_RED_FLAG_THRESHOLD,
  semanticServiceUrl = config.SEMANTIC_SERVICE_URL,
  timeoutMs = config.SEMANTIC_TIMEOUT_MS,
  fetchImpl = fetch,
} = {}) {
  const apiKey = String(geminiApiKey || "").trim();
  const model = String(geminiEmbeddingModel || "text-embedding-004").trim();
  const baseUrl = String(semanticServiceUrl || "").replace(/\/+$/, "");
  const effectiveThreshold = Number.isFinite(Number(threshold))
    ? Number(threshold)
    : 0.72;

  const hasGemini = Boolean(apiKey && !apiKey.toLowerCase().startsWith("mock"));

  let cachedAnchorEmbeddings = null;
  let anchorInitPromise = null;

  async function callGeminiJson(endpoint, body, customTimeoutMs = timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), customTimeoutMs);
    try {
      const response = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Gemini embedding HTTP ${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function ensureAnchorEmbeddings() {
    if (cachedAnchorEmbeddings) return cachedAnchorEmbeddings;
    if (anchorInitPromise) return anchorInitPromise;

    anchorInitPromise = (async () => {
      const modelResource = `models/${model}`;
      const batchUrl = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:batchEmbedContents`;
      const requests = ANCHOR_LIST.map((item) => ({
        model: modelResource,
        taskType: "SEMANTIC_SIMILARITY",
        content: {
          parts: [{ text: item.text }],
        },
      }));

      // Batch in chunks of 100 to respect API batch limits cleanly.
      const vectors = [];
      for (let i = 0; i < requests.length; i += 100) {
        const slice = requests.slice(i, i + 100);
        const data = await callGeminiJson(
          batchUrl,
          { requests: slice },
          Math.max(timeoutMs, 15000)
        );
        const embeddings = data?.embeddings;
        if (!Array.isArray(embeddings) || embeddings.length !== slice.length) {
          throw new Error("Gemini batchEmbedContents returned unexpected shape");
        }
        for (const emb of embeddings) {
          if (!Array.isArray(emb?.values)) {
            throw new Error("Missing embedding vector values");
          }
          vectors.push(normalizeVector(emb.values));
        }
      }

      cachedAnchorEmbeddings = vectors;
      logger.info(
        { service: "gemini-semantic", model, anchors: vectors.length },
        "Cached Gemini semantic red-flag anchor embeddings"
      );
      return vectors;
    })().finally(() => {
      anchorInitPromise = null;
    });

    return anchorInitPromise;
  }

  async function predictWithGemini(text) {
    const cleanText = String(text || "").trim().replace(/\s+/g, " ");
    if (!cleanText) {
      return {
        detected: false,
        category: null,
        score: 0,
        matched_text: null,
        explanation: "Empty text provided.",
        available: true,
      };
    }

    // 1. Relevance & category-aware negation checks run BEFORE any network call.
    const relevantCategories = [];
    for (const category of ANCHORS_BY_CATEGORY.keys()) {
      if (!hasCategoryRelevance(cleanText, category)) continue;
      if (
        isExplicitCategoryNegation(cleanText, category) &&
        !hasPositiveCategoryLanguage(cleanText, category)
      ) {
        continue;
      }
      relevantCategories.push(category);
    }

    if (relevantCategories.length === 0) {
      return {
        detected: false,
        category: null,
        score: null,
        matched_text: null,
        explanation: "No supported clinical category is relevant to the answer.",
        available: true,
      };
    }

    // 2. Embed anchors (cached once) and patient query.
    const anchorVectors = await ensureAnchorEmbeddings();
    const embedUrl = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:embedContent`;
    const queryData = await callGeminiJson(embedUrl, {
      model: `models/${model}`,
      taskType: "SEMANTIC_SIMILARITY",
      content: { parts: [{ text: cleanText }] },
    });

    const queryValues = queryData?.embedding?.values;
    if (!Array.isArray(queryValues)) {
      throw new Error("Gemini embedContent returned unexpected shape");
    }
    const queryVec = normalizeVector(queryValues);

    // 3. Pick highest similarity strictly among relevant non-negated categories.
    let bestScore = -1;
    let bestCategory = null;
    let bestAnchorText = null;

    for (const category of relevantCategories) {
      const indices = ANCHORS_BY_CATEGORY.get(category) || [];
      for (const idx of indices) {
        const sim = cosineSimilarity(queryVec, anchorVectors[idx]);
        if (sim > bestScore) {
          bestScore = sim;
          bestCategory = category;
          bestAnchorText = ANCHOR_LIST[idx].text;
        }
      }
    }

    const roundedScore = Number(bestScore.toFixed(4));
    if (bestScore < effectiveThreshold) {
      return {
        detected: false,
        category: null,
        score: roundedScore,
        matched_text: null,
        explanation: "No relevant red-flag concept reached the semantic threshold.",
        available: true,
      };
    }

    return {
      detected: true,
      category: bestCategory,
      score: roundedScore,
      matched_text: bestAnchorText,
      explanation:
        "The patient's answer is semantically similar to a supported red-flag concept.",
      available: true,
    };
  }

  async function predictWithHttpMicroservice(text) {
    const payload = await requestJson({
      service: "semantic-service",
      url: `${baseUrl}/predict`,
      method: "POST",
      timeoutMs,
      retries: 0,
      fetchImpl,
      body: { text },
    });

    return {
      detected: Boolean(payload?.detected),
      category: payload?.category ?? null,
      score: payload?.score ?? null,
      matched_text: payload?.matched_text ?? null,
      explanation: payload?.explanation ?? null,
      available: true,
    };
  }

  return {
    async predictRedFlag(text) {
      if (hasGemini) {
        return predictWithGemini(text);
      }
      if (baseUrl) {
        return predictWithHttpMicroservice(text);
      }
      return {
        detected: false,
        category: null,
        score: null,
        matched_text: null,
        explanation: "Semantic service not configured (set GEMINI_API_KEY or SEMANTIC_SERVICE_URL).",
        available: false,
      };
    },

    health() {
      if (hasGemini) {
        return Promise.resolve({
          status: "ok",
          provider: "gemini",
          model,
          anchors_cached: Boolean(cachedAnchorEmbeddings),
        });
      }
      if (baseUrl) {
        return checkServiceHealth({
          service: "semantic-service",
          url: `${baseUrl}/health`,
          fetchImpl,
        });
      }
      return Promise.resolve({ status: "unconfigured" });
    },
  };
}
