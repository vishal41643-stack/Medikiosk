export const QuestionLanguage = Object.freeze({
  ENGLISH: "en",
  HINDI: "hi",
  BENGALI: "bn",
  MARATHI: "mr",
});

export const GENERAL_HISTORY_FIELDS = Object.freeze([
  "past_medical_history",
  "past_surgical_history",
  "current_medications",
  "allergies",
  "family_history",
  "personal_history",
  "review_of_systems",
]);

function q(
  question_id,
  field_id,
  text,
  language,
  { answer_type = "text", options = [], priority = 0, enabled = true } = {}
) {
  return Object.freeze({
    question_id,
    field_id,
    text,
    language,
    answer_type,
    options: Object.freeze([...options]),
    priority,
    enabled,
  });
}

function quad(prefix, field_id, texts, opts = {}) {
  return [
    q(`${prefix}_en`, field_id, texts.en, QuestionLanguage.ENGLISH, {
      ...opts,
      options: opts.options?.en ?? [],
    }),
    q(`${prefix}_hi`, field_id, texts.hi, QuestionLanguage.HINDI, {
      ...opts,
      options: opts.options?.hi ?? [],
    }),
    q(`${prefix}_bn`, field_id, texts.bn, QuestionLanguage.BENGALI, {
      ...opts,
      options: opts.options?.bn ?? [],
    }),
    q(`${prefix}_mr`, field_id, texts.mr, QuestionLanguage.MARATHI, {
      ...opts,
      options: opts.options?.mr ?? [],
    }),
  ];
}

const QUESTION_BANK = Object.freeze({
  fever: Object.freeze([
    ...quad("fever_onset", "onset", {
      en: "When did the fever start, and about how long have you had it?",
      hi: "बुखार कब शुरू हुआ और आपको यह लगभग कितने समय से है?",
      bn: "জ্বর কখন শুরু হয়েছে এবং প্রায় কতদিন ধরে এটি আছে?",
      mr: "ताप कधी सुरू झाला आणि तुम्हाला हा त्रास साधारण किती दिवसांपासून आहे?",
    }, { answer_type: "text", priority: 10 }),

    ...quad("fever_duration", "duration", {
      en: "How long have you had the fever?",
      hi: "आपको बुखार कब से है?",
      bn: "আপনার কতদিন ধরে জ্বর আছে?",
      mr: "तुम्हाला किती दिवसांपासून ताप आहे?",
    }, { answer_type: "duration", priority: 20 }),

    ...quad("fever_severity", "severity", {
      en: "How severe is the fever?",
      hi: "बुखार कितना तेज़ है?",
      bn: "জ্বর কতটা বেশি?",
      mr: "ताप किती जास्त आहे?",
    }, { answer_type: "scale", priority: 30 }),

    ...quad("fever_temperature", "temperature", {
      en: "What is your highest recorded temperature?",
      hi: "आपका सबसे ज़्यादा तापमान कितना रहा है?",
      bn: "আপনার সর্বোচ্চ তাপমাত্রা কত ছিল?",
      mr: "तुमचे सर्वाधिक तापमान किती होते?",
    }, { answer_type: "number", priority: 40 }),

    ...quad("fever_chills", "chills", {
      en: "Do you have chills or feel unusually cold?",
      hi: "क्या आपको ठंड या कंपकंपी लगती है?",
      bn: "আপনার কি ঠান্ডা লাগা বা কাঁপুনি হয়?",
      mr: "तुम्हाला थंडी वाजते किंवा कापरे भरतात का?",
    }, { answer_type: "boolean", priority: 50 }),

    ...quad("fever_sweating", "sweating", {
      en: "Have you been having unusual sweating?",
      hi: "क्या आपको ज़्यादा या असामान्य पसीना आ रहा है?",
      bn: "আপনার কি অস্বাভাবিকভাবে বেশি ঘাম হচ্ছে?",
      mr: "तुम्हाला नेहमीपेक्षा जास्त घाम येत आहे का?",
    }, { answer_type: "boolean", priority: 60 }),

    ...quad("fever_headache", "headache", {
      en: "Do you also have a headache?",
      hi: "क्या आपको सिरदर्द भी है?",
      bn: "আপনার কি মাথাব্যথাও আছে?",
      mr: "तुम्हाला डोकेदुखीही आहे का?",
    }, { answer_type: "boolean", priority: 70 }),

    ...quad("fever_cough", "cough", {
      en: "Do you also have a cough?",
      hi: "क्या आपको खाँसी भी है?",
      bn: "আপনার কি কাশিও আছে?",
      mr: "तुम्हाला खोकलाही आहे का?",
    }, { answer_type: "boolean", priority: 80 }),

    ...quad("fever_associated_symptoms", "associated_symptoms", {
      en: "Do you have any other symptoms along with the fever?",
      hi: "बुखार के साथ और कोई लक्षण हैं?",
      bn: "জ্বরের সঙ্গে কি অন্য কোনো উপসর্গ আছে?",
      mr: "तापासोबत आणखी काही लक्षणे आहेत का?",
    }, { answer_type: "multiple_choice", priority: 90 }),
  ]),

  chest_pain: Object.freeze([
    ...quad("chest_pain_onset", "onset", {
      en: "When did the chest pain start?",
      hi: "सीने में दर्द कब शुरू हुआ?",
      bn: "বুকে ব্যথা কখন শুরু হয়েছে?",
      mr: "छातीत दुखणे कधी सुरू झाले?",
    }, { answer_type: "text", priority: 10 }),

    ...quad("chest_pain_location", "location", {
      en: "Where exactly is the chest pain?",
      hi: "सीने में दर्द ठीक कहाँ हो रहा है?",
      bn: "বুকের ঠিক কোথায় ব্যথা হচ্ছে?",
      mr: "छातीत नेमक्या कुठे दुखत आहे?",
    }, { answer_type: "text", priority: 20 }),

    ...quad("chest_pain_character", "character", {
      en: "What does the chest pain feel like?",
      hi: "सीने का दर्द कैसा महसूस होता है?",
      bn: "বুকের ব্যথা কেমন অনুভূত হয়?",
      mr: "छातीतले दुखणे कसे जाणवते?",
    }, {
      answer_type: "single_choice",
      priority: 30,
      options: {
        en: ["Pressure", "Tightness", "Burning", "Sharp", "Other"],
        hi: ["दबाव", "कसाव", "जलन", "तेज़ चुभने वाला", "कुछ और"],
        bn: ["চাপ", "টান বা আঁটসাঁট অনুভূতি", "জ্বালাপোড়া", "তীব্র ব্যথা", "অন্য কিছু"],
        mr: ["दाब", "आवळल्यासारखे", "जळजळ", "तीक्ष्ण वेदना", "इतर"],
      },
    }),

    ...quad("chest_pain_duration", "duration", {
      en: "How long does each episode of chest pain last?",
      hi: "सीने का दर्द एक बार में कितनी देर रहता है?",
      bn: "প্রতিবার বুকের ব্যথা কতক্ষণ থাকে?",
      mr: "छातीतले दुखणे प्रत्येक वेळी किती वेळ टिकते?",
    }, { answer_type: "duration", priority: 40 }),

    ...quad("chest_pain_radiation", "radiation", {
      en: "Does the pain spread to your arm, shoulder, back, neck, or jaw?",
      hi: "क्या दर्द हाथ, कंधे, पीठ, गर्दन या जबड़े तक जाता है?",
      bn: "ব্যথা কি হাত, কাঁধ, পিঠ, ঘাড় বা চোয়ালে ছড়িয়ে পড়ে?",
      mr: "दुखणे हात, खांदा, पाठ, मान किंवा जबड्यापर्यंत पसरते का?",
    }, { answer_type: "multiple_choice", priority: 50 }),

    ...quad("chest_pain_aggravating", "aggravating_factors", {
      en: "What makes the chest pain worse?",
      hi: "किस चीज़ से सीने का दर्द बढ़ता है?",
      bn: "কোন কোন কারণে বুকের ব্যথা বেড়ে যায়?",
      mr: "कशामुळे छातीतले दुखणे वाढते?",
    }, { answer_type: "text", priority: 60 }),

    ...quad("chest_pain_relieving", "relieving_factors", {
      en: "What makes the chest pain better?",
      hi: "किस चीज़ से सीने का दर्द कम होता है?",
      bn: "কী করলে বুকের ব্যথা কমে যায়?",
      mr: "कशामुळे छातीतले दुखणे कमी होते?",
    }, { answer_type: "text", priority: 70 }),

    ...quad("chest_pain_severity", "severity", {
      en: "On a scale from 0 to 10, how severe is the chest pain?",
      hi: "0 से 10 के स्केल पर सीने का दर्द कितना है?",
      bn: "০ থেকে ১০-এর স্কেলে বুকের ব্যথা কতটা তীব্র?",
      mr: "० ते १० या मोजपट्टीवर छातीतले दुखणे किती तीव्र आहे?",
    }, { answer_type: "scale", priority: 80 }),

    ...quad("chest_pain_associated", "associated_symptoms", {
      en: "Do you have any other symptoms along with the chest pain?",
      hi: "सीने के दर्द के साथ और कोई लक्षण हैं?",
      bn: "বুকের ব্যথার সঙ্গে কি অন্য কোনো উপসর্গ আছে?",
      mr: "छातीतल्या दुखण्यासोबत आणखी काही लक्षणे आहेत का?",
    }, { answer_type: "multiple_choice", priority: 90 }),
  ]),

  cough: Object.freeze([
    ...quad("cough_onset", "onset", {
      en: "When did the cough start, and about how long have you had it?",
      hi: "खाँसी कब शुरू हुई और आपको यह लगभग कितने समय से है?",
      bn: "কাশি কখন শুরু হয়েছে এবং প্রায় কতদিন ধরে আপনার কাশি আছে?",
      mr: "खोकला कधी सुरू झाला आणि तुम्हाला तो साधारण किती दिवसांपासून आहे?",
    }, { answer_type: "text", priority: 10 }),

    ...quad("cough_duration", "duration", {
      en: "How long have you had the cough?",
      hi: "आपको खाँसी कब से है?",
      bn: "আপনার কতদিন ধরে কাশি আছে?",
      mr: "तुम्हाला किती दिवसांपासून खोकला आहे?",
    }, { answer_type: "duration", priority: 20 }),

    ...quad("cough_severity", "severity", {
      en: "How severe is the cough?",
      hi: "खाँसी कितनी ज़्यादा है?",
      bn: "কাশি কতটা বেশি?",
      mr: "खोकला किती जास्त आहे?",
    }, { answer_type: "scale", priority: 30 }),

    ...quad("cough_type", "nature", {
      en: "Is your cough dry or does it produce mucus?",
      hi: "आपकी खाँसी सूखी है या बलगम के साथ है?",
      bn: "আপনার কাশি কি শুকনো, নাকি কফ বের হয়?",
      mr: "तुमचा खोकला कोरडा आहे की कफासह आहे?",
    }, {
      answer_type: "single_choice",
      priority: 40,
      options: {
        en: ["Dry", "With mucus"],
        hi: ["सूखी", "बलगम के साथ"],
        bn: ["শুকনো", "কফসহ"],
        mr: ["कोरडा", "कफासह"],
      },
    }),

    ...quad("cough_sputum", "sputum", {
      en: "Are you coughing up sputum or mucus?",
      hi: "क्या खाँसी के साथ बलगम निकलता है?",
      bn: "কাশির সঙ্গে কি কফ বের হয়?",
      mr: "खोकल्यासोबत कफ निघतो का?",
    }, { answer_type: "boolean", priority: 50 }),

    ...quad("cough_sputum_characteristics", "sputum_characteristics", {
      en: "What does the sputum look like?",
      hi: "बलगम का रंग या रूप कैसा है?",
      bn: "কফের রং বা দেখতে কেমন?",
      mr: "कफाचा रंग किंवा स्वरूप कसे आहे?",
    }, { answer_type: "text", priority: 60 }),

    ...quad("cough_blood", "blood_presence", {
      en: "Have you noticed blood when coughing?",
      hi: "क्या खाँसी के साथ खून आया है?",
      bn: "কাশির সঙ্গে কি রক্ত এসেছে?",
      mr: "खोकताना रक्त आले आहे का?",
    }, { answer_type: "boolean", priority: 70 }),

    ...quad("cough_fever", "fever", {
      en: "Do you have a fever along with the cough?",
      hi: "क्या खाँसी के साथ आपको बुखार भी है?",
      bn: "কাশির সঙ্গে কি আপনার জ্বরও আছে?",
      mr: "खोकल्यासोबत तुम्हाला तापही आहे का?",
    }, { answer_type: "boolean", priority: 80 }),

    ...quad("cough_nocturnal_sweating", "nocturnal_sweating", {
      en: "Do you have unusual sweating at night?",
      hi: "क्या आपको रात में असामान्य रूप से पसीना आता है?",
      bn: "রাতে কি আপনার অস্বাভাবিকভাবে ঘাম হয়?",
      mr: "तुम्हाला रात्री असामान्यपणे घाम येतो का?",
    }, { answer_type: "boolean", priority: 90 }),

    ...quad("cough_dyspnea_grade", "dyspnea_grade", {
      en: "How would you describe your breathing difficulty?",
      hi: "सांस लेने में आपकी परेशानी कितनी है?",
      bn: "আপনার শ্বাসকষ্ট কতটা?",
      mr: "तुमची श्वास घेण्याची अडचण किती आहे?",
    }, {
      answer_type: "single_choice",
      priority: 100,
      options: {
        en: ["No breathing difficulty", "Mild", "Moderate", "Severe"],
        hi: ["सांस लेने में परेशानी नहीं", "हल्की", "मध्यम", "गंभीर"],
        bn: ["শ্বাসকষ্ট নেই", "হালকা", "মাঝারি", "তীব্র"],
        mr: ["श्वास घेण्यास त्रास नाही", "सौम्य", "मध्यम", "तीव्र"],
      },
    }),

    ...quad("cough_associated", "associated_symptoms", {
      en: "Do you have any other symptoms along with the cough?",
      hi: "खाँसी के साथ और कोई लक्षण हैं?",
      bn: "কাশির সঙ্গে কি অন্য কোনো উপসর্গ আছে?",
      mr: "खोकल्यासोबत आणखी काही लक्षणे आहेत का?",
    }, { answer_type: "multiple_choice", priority: 80 }),

    ...quad("cough_aggravating", "aggravating_factors", {
      en: "What makes your cough worse?",
      hi: "किस चीज़ से आपकी खाँसी बढ़ जाती है?",
      bn: "কী কারণে আপনার কাশি বেড়ে যায়?",
      mr: "कशामुळे तुमचा खोकला वाढतो?",
    }, { answer_type: "text", priority: 90 }),
  ]),

  headache: Object.freeze([
    ...quad("headache_onset", "onset", {
      en: "When did the headache start?",
      hi: "सिरदर्द कब शुरू हुआ?",
      bn: "মাথাব্যথা কখন শুরু হয়েছে?",
      mr: "डोकेदुखी कधी सुरू झाली?",
    }, { answer_type: "text", priority: 10 }),

    ...quad("headache_duration", "duration", {
      en: "How long does the headache usually last?",
      hi: "सिरदर्द आम तौर पर कितनी देर रहता है?",
      bn: "মাথাব্যথা সাধারণত কতক্ষণ থাকে?",
      mr: "डोकेदुखी साधारणपणे किती वेळ टिकते?",
    }, { answer_type: "duration", priority: 20 }),

    ...quad("headache_location", "location", {
      en: "Where exactly do you feel the headache?",
      hi: "सिर में दर्द ठीक कहाँ होता है?",
      bn: "মাথার ঠিক কোথায় ব্যথা হয়?",
      mr: "डोक्यात नेमक्या कुठे दुखते?",
    }, { answer_type: "text", priority: 30 }),

    ...quad("headache_character", "character", {
      en: "What does the headache feel like?",
      hi: "सिर का दर्द कैसा महसूस होता है?",
      bn: "মাথাব্যথা কেমন অনুভূত হয়?",
      mr: "डोकेदुखी कशी जाणवते?",
    }, {
      answer_type: "single_choice",
      priority: 40,
      options: {
        en: ["Throbbing", "Pressure", "Sharp", "Dull", "Other"],
        hi: ["धड़कने वाला", "दबाव जैसा", "तेज़", "हल्का लगातार दर्द", "कुछ और"],
        bn: ["ধকধকে", "চাপের মতো", "তীব্র", "মৃদু একটানা ব্যথা", "অন্য কিছু"],
        mr: ["ठणकणारी", "दाबल्यासारखी", "तीक्ष्ण", "मंद सतत वेदना", "इतर"],
      },
    }),

    ...quad("headache_severity", "severity", {
      en: "On a scale from 0 to 10, how severe is the headache?",
      hi: "0 से 10 के स्केल पर सिरदर्द कितना है?",
      bn: "০ থেকে ১০-এর স্কেলে মাথাব্যথা কতটা তীব্র?",
      mr: "० ते १० या मोजपट्टीवर डोकेदुखी किती तीव्र आहे?",
    }, { answer_type: "scale", priority: 50 }),

    ...quad("headache_frequency", "frequency_pattern", {
      en: "How often do you get these headaches?",
      hi: "आपको ये सिरदर्द कितनी बार होता है?",
      bn: "আপনার এই মাথাব্যথা কত ঘন ঘন হয়?",
      mr: "तुम्हाला ही डोकेदुखी किती वेळा होते?",
    }, { answer_type: "text", priority: 60 }),

    ...quad("headache_aggravating", "aggravating_factors", {
      en: "What makes the headache worse?",
      hi: "किस चीज़ से सिरदर्द बढ़ता है?",
      bn: "কী কারণে মাথাব্যথা বেড়ে যায়?",
      mr: "कशामुळे डोकेदुखी वाढते?",
    }, { answer_type: "text", priority: 70 }),

    ...quad("headache_relieving", "relieving_factors", {
      en: "What makes the headache better?",
      hi: "किस चीज़ से सिरदर्द कम होता है?",
      bn: "কী করলে মাথাব্যথা কমে যায়?",
      mr: "कशामुळे डोकेदुखी कमी होते?",
    }, { answer_type: "text", priority: 80 }),

    ...quad("headache_associated", "associated_symptoms", {
      en: "Do you have any other symptoms with the headache?",
      hi: "सिरदर्द के साथ और कोई लक्षण हैं?",
      bn: "মাথাব্যথার সঙ্গে কি অন্য কোনো উপসর্গ আছে?",
      mr: "डोकेदुखीसोबत आणखी काही लक्षणे आहेत का?",
    }, { answer_type: "multiple_choice", priority: 90 }),
  ]),

  abdominal_pain: Object.freeze([
    ...quad("abdominal_pain_onset", "onset", {
      en: "When did the abdominal pain start, and about how long have you had it?",
      hi: "पेट में दर्द कब शुरू हुआ और आपको यह लगभग कितने समय से है?",
      bn: "পেটে ব্যথা কখন শুরু হয়েছে এবং প্রায় কতদিন ধরে আপনার পেটে ব্যথা আছে?",
      mr: "पोटदुखी कधी सुरू झाली आणि तुम्हाला हे साधारण किती दिवसांपासून आहे?",
    }, { answer_type: "text", priority: 10 }),

    ...quad("abdominal_pain_location", "location", {
      en: "Where exactly is the abdominal pain?",
      hi: "पेट में दर्द ठीक कहाँ हो रहा है?",
      bn: "পেটের ঠিক কোথায় ব্যথা হচ্ছে?",
      mr: "पोटात नेमक्या कुठे दुखत आहे?",
    }, { answer_type: "text", priority: 20 }),

    ...quad("abdominal_pain_character", "character", {
      en: "What does the abdominal pain feel like?",
      hi: "पेट का दर्द कैसा महसूस होता है?",
      bn: "পেটের ব্যথা কেমন অনুভূত হয়?",
      mr: "पोटातील दुखणे कसे जाणवते?",
    }, {
      answer_type: "single_choice",
      priority: 30,
      options: {
        en: ["Cramping", "Burning", "Sharp", "Dull", "Other"],
        hi: ["ऐंठन", "जलन", "तेज़", "हल्का लगातार दर्द", "कुछ और"],
        bn: ["মোচড় বা খিঁচুনি", "জ্বালাপোড়া", "তীব্র ব্যথা", "মৃদু একটানা ব্যথা", "অন্য কিছু"],
        mr: ["कळ येणे", "जळजळ", "तीक्ष्ण वेदना", "मंद सतत वेदना", "इतर"],
      },
    }),

    ...quad("abdominal_pain_duration", "duration", {
      en: "How long have you had the abdominal pain?",
      hi: "पेट में दर्द कब से है?",
      bn: "কতদিন ধরে পেটে ব্যথা হচ্ছে?",
      mr: "पोटात किती दिवसांपासून दुखत आहे?",
    }, { answer_type: "duration", priority: 40 }),

    ...quad("abdominal_pain_severity", "severity", {
      en: "On a scale from 0 to 10, how severe is the abdominal pain?",
      hi: "0 से 10 के स्केल पर पेट का दर्द कितना है?",
      bn: "০ থেকে ১০-এর স্কেলে পেটের ব্যথা কতটা তীব্র?",
      mr: "० ते १० या मोजपट्टीवर पोटातील दुखणे किती तीव्र आहे?",
    }, { answer_type: "scale", priority: 50 }),

    ...quad("abdominal_pain_radiation", "radiation", {
      en: "Does the abdominal pain spread to another part of your body?",
      hi: "क्या पेट का दर्द शरीर के किसी और हिस्से तक जाता है?",
      bn: "পেটের ব্যথা কি শরীরের অন্য কোনো অংশে ছড়িয়ে পড়ে?",
      mr: "पोटातील दुखणे शरीराच्या इतर कोणत्याही भागात पसरते का?",
    }, { answer_type: "text", priority: 60 }),

    ...quad("abdominal_pain_aggravating", "aggravating_factors", {
      en: "What makes the abdominal pain worse?",
      hi: "किस चीज़ से पेट का दर्द बढ़ता है?",
      bn: "কী কারণে পেটের ব্যথা বেড়ে যায়?",
      mr: "कशामुळे पोटातील दुखणे वाढते?",
    }, { answer_type: "text", priority: 70 }),

    ...quad("abdominal_pain_relieving", "relieving_factors", {
      en: "What makes the abdominal pain better?",
      hi: "किस चीज़ से पेट का दर्द कम होता है?",
      bn: "কী করলে পেটের ব্যথা কমে যায়?",
      mr: "कशामुळे पोटातील दुखणे कमी होते?",
    }, { answer_type: "text", priority: 80 }),

    ...quad("abdominal_pain_associated", "associated_symptoms", {
      en: "Do you have any other symptoms along with the abdominal pain?",
      hi: "पेट के दर्द के साथ और कोई लक्षण हैं?",
      bn: "পেটের ব্যথার সঙ্গে কি অন্য কোনো উপসর্গ আছে?",
      mr: "पोटदुखीसोबत आणखी काही लक्षणे आहेत का?",
    }, { answer_type: "multiple_choice", priority: 90 }),

    ...quad("abdominal_bowel", "bowel_related_symptoms", {
      en: "Have you noticed any changes in your bowel movements?",
      hi: "क्या आपके मल त्याग में कोई बदलाव हुआ है?",
      bn: "আপনার মলত্যাগে কি কোনো পরিবর্তন হয়েছে?",
      mr: "तुमच्या मलविसर्जनात काही बदल झाला आहे का?",
    }, { answer_type: "text", priority: 100 }),

    ...quad("abdominal_nausea", "vomiting_nausea", {
      en: "Have you had nausea or vomiting?",
      hi: "क्या आपको जी मिचलाने या उल्टी की शिकायत है?",
      bn: "আপনার কি বমি বমি ভাব বা বমি হয়েছে?",
      mr: "तुम्हाला मळमळ किंवा उलटी झाली आहे का?",
    }, { answer_type: "boolean", priority: 110 }),
  ]),
});

const GENERAL_HISTORY_CONTENT = {
  past_medical_history: {
    en: "Have you ever been diagnosed with any important medical conditions or illnesses?",
    hi: "क्या आपको कभी कोई महत्वपूर्ण बीमारी या स्वास्थ्य समस्या बताई गई है?",
    bn: "আপনার কি কখনও কোনো গুরুত্বপূর্ণ রোগ বা স্বাস্থ্যসমস্যা ধরা পড়েছে?",
    mr: "तुम्हाला कधी कोणता महत्त्वाचा आजार किंवा आरोग्याची समस्या असल्याचे निदान झाले आहे का?",
    priority: 10,
  },
  past_surgical_history: {
    en: "Have you ever had any surgery, major procedure, or significant hospitalisation?",
    hi: "क्या आपकी कभी कोई सर्जरी, बड़ी प्रक्रिया या महत्वपूर्ण अस्पताल में भर्ती हुई है?",
    bn: "আপনার কি কখনও কোনো অস্ত্রোপচার, বড় চিকিৎসা-প্রক্রিয়া বা গুরুত্বপূর্ণ কারণে হাসপাতালে ভর্তি হতে হয়েছে?",
    mr: "तुमच्यावर कधी शस्त्रक्रिया, मोठी प्रक्रिया झाली आहे किंवा महत्त्वासाठी रुग्णालयात दाखल व्हावे लागले आहे का?",
    priority: 20,
  },
  current_medications: {
    en: "Are you currently taking any medicines, regular treatments, or supplements?",
    hi: "क्या आप अभी कोई दवा, नियमित उपचार या सप्लीमेंट ले रहे हैं?",
    bn: "আপনি কি বর্তমানে কোনো ওষুধ, নিয়মিত চিকিৎসা বা সাপ্লিমেন্ট নিচ্ছেন?",
    mr: "तुम्ही सध्या कोणतीही औषधे, नियमित उपचार किंवा सप्लिमेंट घेत आहात का?",
    priority: 30,
  },
  allergies: {
    en: "Do you have any known medicine, food, or other allergies or hypersensitivities?",
    hi: "क्या आपको किसी दवा, भोजन या किसी अन्य चीज़ से एलर्जी या अतिसंवेदनशीलता है?",
    bn: "কোনো ওষুধ, খাবার বা অন্য কোনো কিছুর প্রতি আপনার কি অ্যালার্জি বা অতিসংবেদনশীলতা আছে?",
    mr: "तुम्हाला कोणत्या औषध, अन्नपदार्थ किंवा इतर कोणत्याही गोष्टीची ऍलर्जी किंवा अतिसंवेदनशीलता आहे का?",
    priority: 40,
  },
  family_history: {
    en: "Does anyone in your close family have any important health conditions that doctors should know about?",
    hi: "आपके करीबी परिवार में किसी को ऐसी महत्वपूर्ण बीमारी है जिसके बारे में डॉक्टर को जानना चाहिए?",
    bn: "আপনার নিকট পরিবারের কারও কি এমন গুরুত্বপূর্ণ স্বাস্থ্যসমস্যা আছে যা ডাক্তারের জানা উচিত?",
    mr: "तुमच्या जवळच्या कुटुंबातील कोणाला डॉक्टरांनी जाणून घ्यावे अशी महत्त्वाची आरोग्य समस्या आहे का?",
    priority: 50,
  },
  personal_history: {
    en: "Is there anything important about your daily lifestyle, work, tobacco or alcohol use, diet, or sleep that we should know?",
    hi: "आपकी रोज़मर्रा की जीवनशैली, काम, तंबाकू या शराब का सेवन, खान-पान या नींद के बारे में कोई महत्वपूर्ण बात है जो हमें जाननी चाहिए?",
    bn: "আপনার দৈনন্দিন জীবনযাপন, কাজ, তামাক বা অ্যালকোহল ব্যবহার, খাদ্যাভ্যাস বা ঘুম সম্পর্কে এমন কিছু গুরুত্বপূর্ণ আছে কি যা আমাদের জানা উচিত?",
    mr: "तुमची दैनंदिन जीवनशैली, काम, तंबाखू किंवा मद्यपान, आहार किंवा झोपेबद्दल आम्हाला माहिती असावी अशी काही महत्त्वाची गोष्ट आहे का?",
    priority: 60,
  },
  review_of_systems: {
    en: "Apart from what we have discussed, are you experiencing any other symptoms or changes in your body?",
    hi: "अब तक बताई गई बातों के अलावा, क्या आपको शरीर में कोई और लक्षण या बदलाव महसूस हो रहा है?",
    bn: "এতক্ষণ যে বিষয়গুলি নিয়ে কথা হয়েছে তার বাইরে, আপনার শরীরে কি অন্য কোনো উপসর্গ বা পরিবর্তন হচ্ছে?",
    mr: "आतापर्यंत चर्चा केलेल्या गोष्टींव्यतिरिक्त, तुम्हाला शरीरात इतर कोणती लक्षणे किंवा बदल जाणवत आहेत का?",
    priority: 70,
  },
};

const GENERAL_HISTORY_QUESTIONS = Object.freeze(
  GENERAL_HISTORY_FIELDS.flatMap((fieldId) => {
    const entry = GENERAL_HISTORY_CONTENT[fieldId];
    return Object.values(QuestionLanguage).map((lang) =>
      q(`general_history_${fieldId}_${lang}`, fieldId, entry[lang], lang, {
        answer_type: "text",
        priority: entry.priority,
      })
    );
  })
);

const LANGUAGE_ALIASES = {
  english: QuestionLanguage.ENGLISH,
  en: QuestionLanguage.ENGLISH,
  hindi: QuestionLanguage.HINDI,
  hi: QuestionLanguage.HINDI,
  bengali: QuestionLanguage.BENGALI,
  bangla: QuestionLanguage.BENGALI,
  bn: QuestionLanguage.BENGALI,
  marathi: QuestionLanguage.MARATHI,
  mr: QuestionLanguage.MARATHI,
};

export function normaliseLanguage(language) {
  if (typeof language !== "string") {
    throw new Error("Language must be a string.");
  }
  const key = language.trim().toLowerCase();
  const resolved = LANGUAGE_ALIASES[key];
  if (!resolved) {
    throw new Error(`Unsupported language: ${JSON.stringify(language)}`);
  }
  return resolved;
}

export function getQuestionsForComplaint(complaint, { language = null } = {}) {
  const key = String(complaint || "").trim().toLowerCase().replace(/ /g, "_");
  const questions = QUESTION_BANK[key];
  if (!questions) {
    throw new Error(`Unknown complaint: ${JSON.stringify(complaint)}`);
  }
  if (language === null || language === undefined) {
    return questions;
  }
  const selected = normaliseLanguage(language);
  return questions.filter((item) => item.language === selected);
}

export function getQuestionsForField(complaint, field, { language = null } = {}) {
  const key = String(complaint || "").trim().toLowerCase().replace(/ /g, "_");
  if (!QUESTION_BANK[key]) {
    throw new Error(`Unknown complaint: ${JSON.stringify(complaint)}`);
  }
  const fieldKey = String(field || "").trim().toLowerCase();
  let matches = QUESTION_BANK[key].filter((item) => item.field_id === fieldKey);

  if (matches.length === 0 && GENERAL_HISTORY_FIELDS.includes(fieldKey)) {
    matches = GENERAL_HISTORY_QUESTIONS.filter((item) => item.field_id === fieldKey);
  }

  if (matches.length === 0) {
    throw new Error(`Unknown field ${JSON.stringify(field)} for complaint ${JSON.stringify(complaint)}`);
  }

  if (language !== null && language !== undefined) {
    const selected = normaliseLanguage(language);
    matches = matches.filter((item) => item.language === selected);
  }
  return matches;
}

export function getQuestion(questionId) {
  for (const list of Object.values(QUESTION_BANK)) {
    const hit = list.find((item) => item.question_id === questionId);
    if (hit) return hit;
  }
  const genHit = GENERAL_HISTORY_QUESTIONS.find((item) => item.question_id === questionId);
  if (genHit) return genHit;
  throw new Error(`Unknown question ID: ${JSON.stringify(questionId)}`);
}

const COMPLAINT_KEYWORDS = {
  fever: [
    "fever", "feverish", "temperature", "high temperature", "pyrexia",
    "bukhar", "bukhaar", "बुखार", "ज्वर", "জ্বর", "বুকার", "ताप", "अंगात ताप", "body heat",
  ],
  chest_pain: [
    "chest pain", "pain in chest", "chest discomfort", "chest pressure", "chest tight",
    "seene mein dard", "seene me dard", "seene ka dard", "seena dard", "seena me dard",
    "chhati mein dard", "chhati me dard", "heart pain", "heart ache",
    "dil me dard", "dil mein dard", "angina",
    "सीने में दर्द", "सीने का दर्द", "छाती में दर्द",
    "বুকে ব্যথা", "বুকে ব্যাথা", "বুকের ব্যথা",
    "छातीत दुखणे", "छातीत दुखत", "छाती दुखणे",
  ],
  cough: [
    "cough", "coughing", "dry cough", "wet cough", "phlegm", "balgam", "kaph",
    "khansi", "khaansi", "khasi", "खांसी", "खाँसी", "काশি", "খোকলা",
  ],
  headache: [
    "headache", "head ache", "head pain", "migraine",
    "sir dard", "sar dard", "sir me dard", "sir mein dard",
    "sar me dard", "sar mein dard", "sir ka dard", "matha dard",
    "सिर दर्द", "सर दर्द", "सिर में दर्द", "सर में दर्द",
    "মাথাব্যথা", "মাথা ব্যথা", "डोकेदुखी", "डोके दुखणे",
  ],
  abdominal_pain: [
    "abdominal pain", "abdomen pain", "abdominal", "stomach pain", "stomach ache",
    "stomach", "belly pain", "belly ache", "tummy ache", "tummy pain",
    "pet pain", "pet dard", "pet me dard", "pet mein dard", "pet ka dard",
    "gastric pain", "gas pain", "cramps",
    "पेट दर्द", "पेट में दर्द", "পেট ব্যথা", "পেটে ব্যথা", "পেটের ব্যথা",
    "पोटदुखी", "पोटात दुखणे", "पोटात दुखत",
  ],
};

const OTHER_COMPLAINT_ALIASES = new Set([
  "other", "others", "general",
  "अन्य", "इतर", "অন্যান্য",
  "अन्य (others)", "इतर (others)", "অন্যান্য (others)",
]);

export function resolveComplaint(text) {
  const normalized = String(text || "").trim().toLowerCase();
  if (!normalized) return null;

  const supported = new Set([
    "fever",
    "chest_pain",
    "cough",
    "headache",
    "abdominal_pain",
  ]);
  if (supported.has(normalized)) return normalized;
  if (OTHER_COMPLAINT_ALIASES.has(normalized)) return "fever";

  for (const [complaint, keywords] of Object.entries(COMPLAINT_KEYWORDS)) {
    if (keywords.some((kw) => normalized.includes(kw))) {
      return complaint;
    }
  }
  return null;
}

export function getSupportedComplaints() {
  return Object.keys(QUESTION_BANK);
}
