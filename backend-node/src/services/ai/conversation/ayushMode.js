export const AyushSection = Object.freeze({
  DASHAVIDHA_PARIKSHA: "dashavidha_pariksha",
  AHARA: "ahara",
  VIHARA: "vihara",
  GENERAL_HISTORY: "general_history",
});

export const DASHAVIDHA_FIELDS = Object.freeze([
  "prakriti",
  "vikriti",
  "sara",
  "samhanana",
  "pramana",
  "satmya",
  "sattva",
  "ahara_shakti",
  "vyayama_shakti",
  "vaya",
]);

export const AHARA_FIELDS = Object.freeze([
  "ahara_pattern",
  "ahara_timing",
  "ahara_appetite",
  "ahara_tolerance",
  "ahara_preferences",
]);

export const VIHARA_FIELDS = Object.freeze([
  "vihara_sleep",
  "vihara_activity",
  "vihara_exercise",
  "vihara_daily_routine",
  "vihara_stress",
]);

export const GENERAL_FIELDS = Object.freeze([
  "general_chief_complaint",
  "general_duration",
  "general_medical_history",
  "general_medications",
  "general_allergies",
]);

export const AYUSH_FIELDS = Object.freeze([
  ...DASHAVIDHA_FIELDS,
  ...AHARA_FIELDS,
  ...VIHARA_FIELDS,
]);

function aq(number, field_id, section, text, { hi, bn, mr }) {
  const translations = { hi, bn, mr };
  return Object.freeze({
    id: `ayush.${section}.${number}`,
    field_id,
    section,
    text,
    translations: Object.freeze(translations),
    required: true,
    order: number,
    textFor(language = "en") {
      const lang = String(language || "en").trim().toLowerCase();
      if (lang === "en") return text;
      return translations[lang] ?? text;
    },
  });
}

export const AYUSH_QUESTIONS = Object.freeze([
  aq(
    1,
    "prakriti",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please describe the person's usual body constitution or Prakriti, if this has previously been assessed.",
    {
      hi: "कृपया व्यक्ति की सामान्य शारीरिक प्रकृति या प्रकृति (Prakriti) का वर्णन करें, यदि इसका पहले आकलन किया गया है।",
      bn: "ব্যক্তির স্বাভাবিক শারীরিক গঠন বা প্রকৃতি (Prakriti) সম্পর্কে বর্ণনা করুন, যদি এটি আগে মূল্যায়ন করা হয়ে থাকে।",
      mr: "व्यक्तीची नेहमीची शारीरिक प्रकृती (Prakriti) कशी आहे ते सांगा, जर तिचे यापूर्वी मूल्यांकन केले गेले असेल.",
    }
  ),
  aq(
    2,
    "vikriti",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please describe any current changes from the person's usual state that have been observed or previously assessed.",
    {
      hi: "व्यक्ति की सामान्य स्थिति में वर्तमान में देखे गए या पहले आकलन किए गए किसी भी बदलाव का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক অবস্থার তুলনায় বর্তমানে দেখা দেওয়া বা আগে মূল্যায়ন করা হয়েছে এমন কোনো পরিবর্তন সম্পর্কে বর্ণনা করুন।",
      mr: "व्यक्तीच्या नेहमीच्या स्थितीपेक्षा सध्या दिसून येणारे किंवा पूर्वी मूल्यांकन केलेले कोणतेही बदल सांगा.",
    }
  ),
  aq(
    3,
    "sara",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please provide the available assessment of Sara or tissue quality, if previously assessed.",
    {
      hi: "यदि पहले आकलन किया गया है, तो सारा (Sara) या ऊतक की गुणवत्ता से संबंधित उपलब्ध आकलन बताएं।",
      bn: "যদি আগে মূল্যায়ন করা হয়ে থাকে, তাহলে সারা (Sara) বা টিস্যুর গুণমান সম্পর্কে উপলব্ধ মূল্যায়ন জানান।",
      mr: "यापूर्वी मूल्यांकन केले असल्यास, सारा (Sara) किंवा ऊतकांच्या गुणवत्तेबाबत उपलब्ध मूल्यांकन सांगा.",
    }
  ),
  aq(
    4,
    "samhanana",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please provide the available assessment of Samhanana or body compactness, if previously assessed.",
    {
      hi: "यदि पहले आकलन किया गया है, तो संहनन (Samhanana) या शरीर की संघटनात्मक दृढ़ता से संबंधित उपलब्ध आकलन बताएं।",
      bn: "যদি আগে মূল্যায়ন করা হয়ে থাকে, তাহলে সংহনন (Samhanana) বা শরীরের গঠনগত দৃঢ়তা সম্পর্কে উপলব্ধ মূল্যায়ন জানান।",
      mr: "यापूर्वी मूल्यांकन केले असल्यास, संहनन (Samhanana) किंवा शरीराच्या बांध्याच्या घट्टपणाबाबत उपलब्ध मूल्यांकन सांगा.",
    }
  ),
  aq(
    5,
    "pramana",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please provide the available Pramana or body measurement information, if previously assessed.",
    {
      hi: "यदि पहले आकलन किया गया है, तो प्रमाण (Pramana) या शरीर के माप से संबंधित उपलब्ध जानकारी बताएं।",
      bn: "যদি আগে মূল্যায়ন করা হয়ে থাকে, তাহলে প্রমাণ (Pramana) বা শরীরের পরিমাপ সম্পর্কিত উপলব্ধ তথ্য জানান।",
      mr: "यापूर्वी मूल्यांकन केले असल्यास, प्रमाण (Pramana) किंवा शरीराच्या मोजमापाबाबत उपलब्ध माहिती सांगा.",
    }
  ),
  aq(
    6,
    "satmya",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please describe Satmya, including substances, foods, or routines that the person is accustomed to or tolerates well.",
    {
      hi: "सात्म्य (Satmya) का वर्णन करें, जिसमें वे पदार्थ, खाद्य पदार्थ या दिनचर्याएं शामिल हों जिनका व्यक्ति अभ्यस्त है या जिन्हें वह अच्छी तरह सहन करता है।",
      bn: "সাত্ম্য (Satmya) সম্পর্কে বর্ণনা করুন। ব্যক্তি যে উপাদান, খাবার বা দৈনন্দিন অভ্যাসে অভ্যস্ত বা যেগুলো ভালোভাবে সহ্য করেন, সেগুলো উল্লেখ করুন।",
      mr: "सात्म्य (Satmya) बद्दल सांगा. व्यक्तीला सवयीचे असलेले किंवा ज्यांचे तो/ती चांगल्या प्रकारे सहन करते असे पदार्थ, अन्न किंवा दिनचर्या यांचा समावेश करा.",
    }
  ),
  aq(
    7,
    "sattva",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please describe the available assessment of Sattva or mental strength, if previously assessed.",
    {
      hi: "यदि पहले आकलन किया गया है, तो सत्त्व (Sattva) या मानसिक सामर्थ्य से संबंधित उपलब्ध आकलन बताएं।",
      bn: "যদি আগে মূল্যায়ন করা হয়ে থাকে, তাহলে সত্ত্ব (Sattva) বা মানসিক শক্তি সম্পর্কে উপলব্ধ মূল্যায়ন জানান।",
      mr: "यापूर्वी मूल्यांकन केले असल्यास, सत्त्व (Sattva) किंवा मानसिक सामर्थ्याबाबत उपलब्ध मूल्यांकन सांगा.",
    }
  ),
  aq(
    8,
    "ahara_shakti",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please describe the person's usual Ahara Shakti or capacity related to food intake and digestion, based on history.",
    {
      hi: "इतिहास के आधार पर व्यक्ति की सामान्य आहार शक्ति (Ahara Shakti) या भोजन ग्रहण और पाचन से संबंधित क्षमता का वर्णन करें।",
      bn: "ইতিহাসের ভিত্তিতে ব্যক্তির স্বাভাবিক আহার শক্তি (Ahara Shakti) বা খাদ্য গ্রহণ ও হজমের সঙ্গে সম্পর্কিত সক্ষমতা সম্পর্কে বলুন।",
      mr: "इतिहासाच्या आधारे व्यक्तीची नेहमीची आहार शक्ती (Ahara Shakti) किंवा अन्न सेवन व पचनाशी संबंधित क्षमता सांगा.",
    }
  ),
  aq(
    9,
    "vyayama_shakti",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "Please describe the person's usual Vyayama Shakti or exercise capacity.",
    {
      hi: "कृपया व्यक्ति की सामान्य व्यायाम शक्ति (Vyayama Shakti) या व्यायाम करने की क्षमता का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক ব্যায়াম শক্তি (Vyayama Shakti) বা ব্যায়াম করার সক্ষমতা সম্পর্কে বর্ণনা করুন।",
      mr: "व्यक्तीची नेहमीची व्यायाम शक्ती (Vyayama Shakti) किंवा व्यायाम करण्याची क्षमता सांगा.",
    }
  ),
  aq(
    10,
    "vaya",
    AyushSection.DASHAVIDHA_PARIKSHA,
    "What is the person's age or Vaya?",
    {
      hi: "व्यक्ति की आयु या वय (Vaya) क्या है?",
      bn: "ব্যক্তির বয়স বা বয় (Vaya) কত?",
      mr: "व्यक्तीचे वय किंवा वय (Vaya) किती आहे?",
    }
  ),
  aq(
    11,
    "ahara_pattern",
    AyushSection.AHARA,
    "Please describe the person's usual food and eating pattern.",
    {
      hi: "कृपया व्यक्ति के सामान्य भोजन और खाने के तरीके का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক খাবার এবং খাওয়ার ধরন সম্পর্কে বর্ণনা করুন।",
      mr: "कृपया व्यक्तीच्या नेहमीच्या आहार आणि खाण्याच्या पद्धतीचे वर्णन करा.",
    }
  ),
  aq(
    12,
    "ahara_timing",
    AyushSection.AHARA,
    "What is the usual timing and regularity of meals?",
    {
      hi: "भोजन का सामान्य समय और नियमितता कैसी है?",
      bn: "সাধারণত খাবারের সময় এবং নিয়মিততা কেমন?",
      mr: "जेवणाची नेहमीची वेळ आणि नियमितता कशी आहे?",
    }
  ),
  aq(
    13,
    "ahara_appetite",
    AyushSection.AHARA,
    "How would you describe the person's usual appetite?",
    {
      hi: "आप व्यक्ति की सामान्य भूख का वर्णन कैसे करेंगे?",
      bn: "ব্যক্তির স্বাভাবিক ক্ষুধা কীভাবে বর্ণনা করবেন?",
      mr: "व्यक्तीची नेहमीची भूक तुम्ही कशी वर्णन कराल?",
    }
  ),
  aq(
    14,
    "ahara_tolerance",
    AyushSection.AHARA,
    "Are there foods that the person does not tolerate or that commonly cause discomfort?",
    {
      hi: "क्या ऐसे खाद्य पदार्थ हैं जिन्हें व्यक्ति सहन नहीं करता या जिनसे आमतौर पर असुविधा होती है?",
      bn: "এমন কোনো খাবার আছে কি যা ব্যক্তি সহ্য করতে পারেন না বা যা সাধারণত অস্বস্তি সৃষ্টি করে?",
      mr: "अशी काही अन्नपदार्थ आहेत का जे व्यक्तीला सहन होत नाहीत किंवा ज्यामुळे नेहमी त्रास होतो?",
    }
  ),
  aq(
    15,
    "ahara_preferences",
    AyushSection.AHARA,
    "Are there any important dietary preferences, restrictions, or usual food choices to record?",
    {
      hi: "क्या कोई महत्वपूर्ण आहार संबंधी पसंद, प्रतिबंध या सामान्य खाद्य विकल्प दर्ज करने हैं?",
      bn: "কোনো গুরুত্বপূর্ণ খাদ্য পছন্দ, বিধিনিষেধ বা সাধারণ খাবারের পছন্দ কি নথিভুক্ত করা দরকার?",
      mr: "नोंद करण्यासारख्या काही महत्त्वाच्या आहारविषयक आवडी, मर्यादा किंवा नेहमीच्या खाद्य निवडी आहेत का?",
    }
  ),
  aq(
    16,
    "vihara_sleep",
    AyushSection.VIHARA,
    "Please describe the person's usual sleep pattern and sleep quality.",
    {
      hi: "कृपया व्यक्ति की सामान्य नींद की दिनचर्या और नींद की गुणवत्ता का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক ঘুমের ধরন এবং ঘুমের মান সম্পর্কে বর্ণনা করুন।",
      mr: "कृपया व्यक्तीच्या नेहमीच्या झोपेची पद्धत आणि झोपेची गुणवत्ता सांगा.",
    }
  ),
  aq(
    17,
    "vihara_activity",
    AyushSection.VIHARA,
    "Please describe the person's usual daily physical activity.",
    {
      hi: "कृपया व्यक्ति की सामान्य दैनिक शारीरिक गतिविधि का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক দৈনিক শারীরিক কার্যকলাপ সম্পর্কে বর্ণনা করুন।",
      mr: "कृपया व्यक्तीच्या नेहमीच्या दैनंदिन शारीरिक हालचालींचे वर्णन करा.",
    }
  ),
  aq(
    18,
    "vihara_exercise",
    AyushSection.VIHARA,
    "Please describe the person's usual exercise or physical activity routine.",
    {
      hi: "कृपया व्यक्ति की सामान्य व्यायाम या शारीरिक गतिविधि की दिनचर्या का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক ব্যায়াম বা শারীরিক কার্যকলাপের রুটিন সম্পর্কে বর্ণনা করুন।",
      mr: "कृपया व्यक्तीच्या नेहमीच्या व्यायाम किंवा शारीरिक हालचालींच्या दिनचर्येचे वर्णन करा.",
    }
  ),
  aq(
    19,
    "vihara_daily_routine",
    AyushSection.VIHARA,
    "Please describe the person's usual daily routine.",
    {
      hi: "कृपया व्यक्ति की सामान्य दैनिक दिनचर्या का वर्णन करें।",
      bn: "ব্যক্তির স্বাভাবিক দৈনন্দিন রুটিন সম্পর্কে বর্ণনা করুন।",
      mr: "कृपया व्यक्तीच्या नेहमीच्या दैनंदिन दिनचर्येचे वर्णन करा.",
    }
  ),
  aq(
    20,
    "vihara_stress",
    AyushSection.VIHARA,
    "Please describe any relevant stress, workload, or routine-related factors.",
    {
      hi: "कृपया किसी भी प्रासंगिक तनाव, कार्यभार या दिनचर्या से संबंधित कारकों का वर्णन करें।",
      bn: "প্রাসঙ্গিক মানসিক চাপ, কাজের চাপ বা দৈনন্দিন রুটিন সম্পর্কিত কোনো বিষয় সম্পর্কে বর্ণনা করুন।",
      mr: "कृपया संबंधित ताण, कामाचा भार किंवा दिनचर्येशी संबंधित घटकांबद्दल सांगा.",
    }
  ),
]);

export class AyushMode {
  constructor({ includeGeneralHistory = true, values = {} } = {}) {
    this.mode = "ayush";
    this.includeGeneralHistory = Boolean(includeGeneralHistory);
    this._values = { ...(values || {}) };
  }

  get fields() {
    return this.includeGeneralHistory
      ? [...AYUSH_FIELDS, ...GENERAL_FIELDS]
      : [...AYUSH_FIELDS];
  }

  questions({ section = null } = {}) {
    if (!section) return AYUSH_QUESTIONS;
    return AYUSH_QUESTIONS.filter((item) => item.section === section);
  }

  validateField(fieldId) {
    if (!this.fields.includes(fieldId)) {
      throw new Error(`Unknown AYUSH field: ${JSON.stringify(fieldId)}`);
    }
    return fieldId;
  }

  updateField(fieldId, value) {
    this.validateField(fieldId);
    if (value === null || value === undefined) {
      throw new Error("AYUSH field value cannot be None.");
    }
    if (typeof value === "string" && !value.trim()) {
      throw new Error("AYUSH field value cannot be empty.");
    }
    this._values[fieldId] = value;
  }

  collectedFields() {
    return this.fields.filter((f) => f in this._values);
  }

  missingFields() {
    return this.fields.filter((f) => !(f in this._values));
  }
}
