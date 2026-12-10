/**
 * @module data/sampleReports
 * Three clinically realistic sample reports (Current Blood & Lipid Panel 2026-11-15,
 * Previous Baseline Panel 2026-06-10, and Thyroid & Metabolic Checkup 2026-10-02)
 * with multilingual and patient/caregiver audience support.
 */
import type {
  AudienceMode,
  ParsedHealthReport,
  SupportedLanguage,
} from '../types/report.ts';

const CURRENT_SUMMARY_PATIENT: Record<SupportedLanguage, string> = {
  English:
    'Most of your general blood count, kidney, electrolyte, and protective HDL cholesterol markers—including Hemoglobin, White Blood Cells, Platelets, Creatinine, Sodium, and HDL—fall comfortably within standard laboratory reference ranges. Three measurements are mildly outside their reference targets: LDL Cholesterol (138 mg/dL) and Fasting Blood Glucose (108 mg/dL) are slightly above range, while Vitamin D (24 ng/mL) is slightly below range. Because isolated lab numbers only tell part of the story, please review these results with a qualified healthcare professional who knows your medical background.',
  Hindi:
    'आपकी अधिकांश सामान्य रक्त गणना, किडनी, इलेक्ट्रोलाइट और एचडीएल कोलेस्ट्रॉल जाँचें—जैसे हीमोग्लोबिन, श्वेत रक्त कोशिकाएं, प्लेटलेट्स, क्रिएटिनिन और सोडियम—सामान्य प्रयोगशाला सीमा के भीतर हैं। तीन माप अपनी संदर्भ सीमा से हल्के बाहर हैं: एलडीएल कोलेस्ट्रॉल (138 mg/dL) और फास्टिंग ब्लड ग्लूकोज (108 mg/dL) थोड़ा अधिक हैं, जबकि विटामिन D (24 ng/mL) थोड़ा कम है। कृपया इन परिणामों की समीक्षा किसी योग्य स्वास्थ्य विशेषज्ञ से करें।',
  Telugu:
    'హీమోగ్లోబిన్, తెల్ల రక్త కణాలు, ప్లేట్‌లెట్లు, క్రియాటినిన్, సోడియం మరియు HDL వంటి మీ సాధారణ రక్త గణన, కిడ్నీ మరియు ఎలక్ట్రోలైట్ విలువలు ప్రామాణిక పరిధిలో ఉన్నాయి. మూడు పరీక్షలు మాత్రమే కొద్దిగా పరిధికి బయట ఉన్నాయి: LDL కొలెస్ట్రాల్ (138 mg/dL) మరియు ఫాస్టింగ్ బ్లడ్ గ్లూకోజ్ (108 mg/dL) కొంచెం ఎక్కువగా ఉండగా, విటమిన్ D (24 ng/mL) కొంచెం తక్కువగా ఉంది. దయచేసి ఈ ఫలితాలను అర్హత కలిగిన వైద్య నిపుణులతో చర్చించండి.',
  Kannada:
    'ಹೀಮೋಗ್ಲೋಬಿನ್, ಬಿಳಿ ರಕ್ತ ಕಣಗಳು, ಪ್ಲೇಟ್‌ಲೆಟ್‌ಗಳು, ಕ್ರಿಯೇಟಿನೈನ್, ಸೋಡಿಯಂ ಮತ್ತು HDL ಸೇರಿದಂತೆ ನಿಮ್ಮ ಹೆಚ್ಚಿನ ರಕ್ತ, ಮೂತ್ರಪಿಂಡ ಮತ್ತು ಎಲೆಕ್ಟ್ರೋಲೈಟ್ ಮೌಲ್ಯಗಳು ಸಾಮಾನ್ಯ ಪ್ರಯೋಗಾಲಯ ಮಿತಿಯೊಳಗೆ ಇವೆ. ಮೂರು ಪರೀಕ್ಷೆಗಳು ಮಾತ್ರ ಸಾಮಾನ್ಯ ಮಿತಿಗಿಂತ ಸ್ವಲ್ಪ ಹೊರಗಿವೆ: ಎಲ್‌ಡಿಎಲ್ ಕೊಲೆಸ್ಟ್ರಾಲ್ (138 mg/dL) ಮತ್ತು ಉಪವಾಸದ ರಕ್ತದ ಸಕ್ಕರೆ (108 mg/dL) ಸ್ವಲ್ಪ ಹೆಚ್ಚಾಗಿದ್ದರೆ, ವಿಟಮಿನ್ D (24 ng/mL) ಸ್ವಲ್ಪ ಕಡಿಮೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ಈ ಫಲಿತಾಂಶಗಳನ್ನು ಅರ್ಹ ವೈದ್ಯರೊಂದಿಗೆ ಚರ್ಚಿಸಿ.',
  Tamil:
    'ஹீமோகுளோபின், வெள்ளை இரத்த அணுக்கள், பிளேட்லெட்டுகள், கிரியேட்டினின், சோடியம் மற்றும் HDL ஆகியவை வழக்கமான ஆய்வக வரம்பிற்குள் உள்ளன. மூன்று அளவுகள் மட்டுமே வரம்பிற்கு வெளியே உள்ளன: LDL கொழுப்பு (138 mg/dL) மற்றும் வெறும் வயிற்று இரத்த சர்க்கரை (108 mg/dL) சற்று அதிகமாகவும், வைட்டமின் D (24 ng/mL) சற்று குறைவாகவும் உள்ளன. தயவுசெய்து இந்த முடிவுகளைத் தகுதியான மருத்துவருடன் ஆலோசிக்கவும்.',
  Spanish:
    'La mayoría de sus indicadores generales de sangre, función renal, electrolitos y colesterol HDL—incluidos Hemoglobina, Glóbulos Blancos, Plaquetas, Creatinina y Sodio—se encuentran dentro de los rangos de referencia habituales. Tres mediciones están levemente fuera de rango: el Colesterol LDL (138 mg/dL) y la Glucosa en Ayunas (108 mg/dL) están ligeramente por encima del límite, mientras que la Vitamina D (24 ng/mL) está ligeramente por debajo. Le recomendamos revisar estos resultados con un profesional de la salud calificado.',
};

const CURRENT_SUMMARY_CAREGIVER: Record<SupportedLanguage, string> = {
  English:
    "Most of your loved one's general blood count, kidney, electrolyte, and protective HDL cholesterol markers—including Hemoglobin, White Blood Cells, Platelets, Creatinine, Sodium, and HDL—are comfortably within standard laboratory reference ranges. Three measurements are mildly outside their reference targets: LDL Cholesterol (138 mg/dL) and Fasting Blood Glucose (108 mg/dL) are slightly above range, while Vitamin D (24 ng/mL) is slightly below range. When supporting them at their next medical appointment, use the checklist below to review these three values with their healthcare provider.",
  Hindi:
    'आपके प्रियजन की अधिकांश सामान्य रक्त गणना, किडनी, इलेक्ट्रोलाइट और एचडीएल कोलेस्ट्रॉल जाँचें सामान्य सीमा के भीतर हैं। केवल तीन माप हल्के बाहर हैं: एलडीएल कोलेस्ट्रॉल (138 mg/dL) और फास्टिंग ग्लूकोज (108 mg/dL) थोड़ा अधिक हैं, और विटामिन D (24 ng/mL) थोड़ा कम है। अगले डॉक्टर परामर्श में इन परिणामों पर साथ मिलकर चर्चा करें।',
  Telugu:
    'మీ కుటుంబ సభ్యుని సాధారణ రక్త గణన, కిడ్నీ, ఎలక్ట్రోలైట్ మరియు HDL విలువలు ప్రామాణిక పరిధిలో ఉన్నాయి. మూడు విలువలు మాత్రమే కొద్దిగా పరిధికి బయట ఉన్నాయి: LDL కొలెస్ట్రాల్ (138 mg/dL), ఫాస్టింగ్ గ్లూకోజ్ (108 mg/dL) కొంచెం ఎక్కువగా మరియు విటమిన్ D (24 ng/mL) కొంచెం తక్కువగా ఉన్నాయి. తదుపరి వైద్యుల సందర్శనలో వీటిపై చర్చించండి.',
  Kannada:
    'ನಿಮ್ಮ ಕುಟುಂಬ ಸದಸ್ಯರ ಹೆಚ್ಚಿನ ರಕ್ತ, ಮೂತ್ರಪಿಂಡ, ಎಲೆಕ್ಟ್ರೋಲೈಟ್ ಮತ್ತು HDL ಮೌಲ್ಯಗಳು ಸಾಮಾನ್ಯ ಮಿತಿಯೊಳಗೆ ಇವೆ. ಮೂರು ಪರೀಕ್ಷೆಗಳು ಮಾತ್ರ ಸ್ವಲ್ಪ ಹೊರಗಿವೆ: LDL (138 mg/dL), ಉಪವಾಸದ ಸಕ್ಕರೆ (108 mg/dL) ಮತ್ತು ವಿಟಮಿನ್ D (24 ng/mL). ಮುಂದಿನ ವೈದ್ಯರ ಭೇಟಿಯಲ್ಲಿ ಇವುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
  Tamil:
    'உங்கள் குடும்ப உறுப்பினரின் பெரும்பாலான இரத்த, சிறுநீரக மற்றும் HDL அளவுகள் சாதாரண வரம்பிற்குள் உள்ளன. LDL கொழுப்பு (138 mg/dL), இரத்த சர்க்கரை (108 mg/dL), மற்றும் வைட்டமின் D (24 ng/mL) ஆகிய மூன்று அளவுகள் மட்டுமே சற்று மாறுபட்டுள்ளன. அடுத்த மருத்துவ சந்திப்பில் இவற்றை மருத்துவருடன் ஆலோசிக்கவும்.',
  Spanish:
    'La mayoría de los valores sanguíneos, renales, electrolíticos y de colesterol HDL de su familiar se encuentran dentro de los rangos de referencia estándar. Tres mediciones están levemente fuera de rango: Colesterol LDL (138 mg/dL), Glucosa en Ayunas (108 mg/dL) y Vitamina D (24 ng/mL). En la próxima consulta médica, utilicen las preguntas sugeridas para revisar estos resultados junto con su profesional de salud.',
};

const CURRENT_QUESTIONS_TRANSLATIONS: Record<SupportedLanguage, string[]> = {
  English: [
    'How should we interpret LDL cholesterol (138 mg/dL) and fasting glucose (108 mg/dL) alongside overall health history?',
    'Could meal timing or fasting duration have influenced the fasting blood glucose measurement?',
    'What does a Vitamin D level of 24 ng/mL mean in this context, and when should it be rechecked?',
    'Would you recommend repeating these metabolic or lipid tests in a few months to observe trends?',
    'Are there daily routine or meal-timing habits that are helpful to discuss during follow-up?',
  ],
  Hindi: [
    'संपूर्ण स्वास्थ्य इतिहास को देखते हुए एलडीएल कोलेस्ट्रॉल (138 mg/dL) और फास्टिंग ग्लूकोज (108 mg/dL) को कैसे समझा जाना चाहिए?',
    'क्या भोजन के समय या उपवास की अवधि का फास्टिंग ग्लूकोज रिपोर्ट पर असर पड़ सकता है?',
    'विटामिन D का स्तर 24 ng/mL होने का क्या अर्थ है, और इसे कब दोबारा जांचना चाहिए?',
    'क्या समय के साथ बदलाव देखने के लिए कुछ महीनों में इनमें से किसी जांच को दोहराना उपयोगी होगा?',
  ],
  Telugu: [
    'మొత్తం ఆరోగ్య చరిత్ర ఆధారంగా LDL కొలెస్ట్రాల్ (138 mg/dL) మరియు ఫాస్టింగ్ గ్లూకోజ్ (108 mg/dL) విలువలను ఎలా అర్థం చేసుకోవాలి?',
    'ఆహారం తీసుకున్న సమయం లేదా ఉపవాస వ్యవధి ఫాస్టింగ్ గ్లూకోజ్ ఫలితంపై ప్రభావం చూపి ఉండవచ్చా?',
    'విటమిన్ D స్థాయి 24 ng/mL ఉండటం ఏమి సూచిస్తుంది, మళ్లీ ఎప్పుడు పరీక్ష చేయించుకోవాలి?',
    'మార్పులను గమనించడానికి కొన్ని నెలల తర్వాత ఈ పరీక్షలను మళ్లీ చేయించుకోవాలా?',
  ],
  Kannada: [
    'ಒಟ್ಟಾರೆ ಆರೋಗ್ಯ ಇತಿಹಾಸದ ಹಿನ್ನೆಲೆಯಲ್ಲಿ ಎಲ್‌ಡಿಎಲ್ ಕೊಲೆಸ್ಟ್ರಾಲ್ (138 mg/dL) ಮತ್ತು ಉಪವಾಸದ ಗ್ಲೂಕೋಸ್ (108 mg/dL) ಮೌಲ್ಯಗಳನ್ನು ಹೇಗೆ ಅರ್ಥಮಾಡಿಕೊಳ್ಳಬೇಕು?',
    'ಆಹಾರ ಸೇವನೆಯ ಸಮಯ ಅಥವಾ ಉಪವಾಸದ ಅವಧಿ ರಕ್ತದ ಸಕ್ಕರೆ ಮಟ್ಟದ ಮೇಲೆ ಪ್ರಭಾವ ಬೀರಿರಬಹುದೇ?',
    'ವಿಟಮಿನ್ D ಮಟ್ಟ 24 ng/mL ಇರುವುದರ ಅರ್ಥವೇನು, ಮತ್ತು ಮುಂದೆ ಯಾವಾಗ ಮತ್ತೆ ಪರೀಕ್ಷೆ ಮಾಡಿಸಬೇಕು?',
    'ಪ್ರಗತಿಯನ್ನು ಗಮನಿಸಲು ಕೆಲವು ತಿಂಗಳ ನಂತರ ಈ ಪರೀಕ್ಷೆಗಳನ್ನು ಪುನರಾವರ್ತಿಸುವ ಅಗತ್ಯವಿದೆಯೇ?',
  ],
  Tamil: [
    'ஒட்டுமொத்த மருத்துவ வரலாற்றின் அடிப்படையில் LDL கொழுப்பு (138 mg/dL) மற்றும் இரத்த சர்க்கரை (108 mg/dL) அளவுகளை எவ்வாறு புரிந்துகொள்வது?',
    'உணவு நேரம் அல்லது விரத கால அளவு இரத்த சர்க்கரை அளவில் தாக்கம் ஏற்படுத்தியிருக்கலாமா?',
    'வைட்டமின் D அளவு 24 ng/mL என்பதன் பொருள் என்ன, எப்போது மீண்டும் பரிசோதிக்க வேண்டும்?',
    'மாற்றங்களைக் கவனிக்க சில மாதங்களில் இந்தப் பரிசோதனைகளை மீண்டும் செய்யலாமா?',
  ],
  Spanish: [
    '¿Cómo debemos interpretar el colesterol LDL (138 mg/dL) y la glucosa en ayunas (108 mg/dL) junto con el historial médico general?',
    '¿Pudo haber influido la duración del ayuno o la hora de la muestra en el valor de glucosa?',
    '¿Qué significa un nivel de Vitamina D de 24 ng/mL y cuándo convendría volver a evaluarlo?',
    '¿Recomendaría repetir estos análisis metabólicos o de lípidos en unos meses para observar la tendencia?',
  ],
};

export function getSampleCurrentReport(
  language: SupportedLanguage = 'English',
  audienceMode: AudienceMode = 'patient'
): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'Sample Current Comprehensive Blood & Lipid Panel loaded.',
    report_date: '2026-11-15',
    concise_summary:
      audienceMode === 'caregiver'
        ? CURRENT_SUMMARY_CAREGIVER[language]
        : CURRENT_SUMMARY_PATIENT[language],
    caregiver_summary: CURRENT_SUMMARY_CAREGIVER[language],
    source_label: 'Sample: Comprehensive Blood & Lipid Panel (2026-11-15)',
    language,
    audience_mode: audienceMode,
    tests: [
      {
        test_name: 'Hemoglobin',
        result: '14.2',
        numeric_value: 14.2,
        unit: 'g/dL',
        reference_range: '13.0 - 17.0',
        status: 'Within Range',
        plain_explanation:
          'Hemoglobin is the protein in red blood cells that carries oxygen throughout the body. This result sits squarely within the standard reference range.',
      },
      {
        test_name: 'White Blood Cell (WBC) Count',
        result: '6.4',
        numeric_value: 6.4,
        unit: 'K/uL',
        reference_range: '4.0 - 11.0',
        status: 'Within Range',
        plain_explanation:
          'White blood cells are immune cells that help respond to infections and inflammation. The measured count is within the expected range.',
      },
      {
        test_name: 'Platelets',
        result: '248',
        numeric_value: 248,
        unit: 'K/uL',
        reference_range: '150 - 400',
        status: 'Within Range',
        plain_explanation:
          'Platelets are tiny blood cell fragments that assist with normal blood clotting. This measurement is well within the standard range.',
      },
      {
        test_name: 'Creatinine',
        result: '0.94',
        numeric_value: 0.94,
        unit: 'mg/dL',
        reference_range: '0.70 - 1.30',
        status: 'Within Range',
        plain_explanation:
          'Creatinine is a natural waste product filtered by the kidneys. A value within this range typically reflects steady kidney filtration.',
      },
      {
        test_name: 'Sodium',
        result: '140',
        numeric_value: 140,
        unit: 'mmol/L',
        reference_range: '136 - 145',
        status: 'Within Range',
        plain_explanation:
          'Sodium is an essential electrolyte that helps regulate fluid balance and nerve signaling. This level sits near the middle of the standard range.',
      },
      {
        test_name: 'HDL Cholesterol',
        result: '56',
        numeric_value: 56,
        unit: 'mg/dL',
        reference_range: '> 40',
        status: 'Within Range',
        plain_explanation:
          'HDL helps carry excess cholesterol away from blood vessels back to the liver. This level meets the standard target of above 40 mg/dL.',
      },
      {
        test_name: 'LDL Cholesterol',
        result: '138',
        numeric_value: 138,
        unit: 'mg/dL',
        reference_range: '< 100',
        status: 'Above Range',
        plain_explanation:
          'LDL carries cholesterol through the bloodstream. This value is mildly above the general reference target of under 100 mg/dL, making it helpful to review with a clinician.',
      },
      {
        test_name: 'Fasting Blood Glucose',
        result: '108',
        numeric_value: 108,
        unit: 'mg/dL',
        reference_range: '70 - 99',
        status: 'Above Range',
        plain_explanation:
          'Fasting glucose measures blood sugar after several hours without food. At 108 mg/dL, it is slightly above the standard 70 - 99 mg/dL range; discuss follow-up context with a healthcare provider.',
      },
      {
        test_name: 'Vitamin D (25-Hydroxy)',
        result: '24',
        numeric_value: 24,
        unit: 'ng/mL',
        reference_range: '30 - 100',
        status: 'Below Range',
        plain_explanation:
          '25-Hydroxy Vitamin D reflects body vitamin D stores, which support bone and immune health. This level is mildly below the 30 ng/mL reference threshold.',
      },
    ],
    doctor_questions: CURRENT_QUESTIONS_TRANSLATIONS[language],
  };
}

export function getSamplePreviousReport(
  language: SupportedLanguage = 'English',
  audienceMode: AudienceMode = 'patient'
): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'Sample Previous Baseline Panel loaded for comparison.',
    report_date: '2026-06-10',
    concise_summary:
      audienceMode === 'caregiver'
        ? "This June 2026 baseline panel for your loved one showed normal blood counts and electrolytes, with mildly elevated creatinine and LDL cholesterol, lower Vitamin D, and fasting blood glucose within range."
        : 'Your June 2026 baseline panel showed normal blood counts and electrolytes, with mildly elevated creatinine and LDL cholesterol, lower Vitamin D, and fasting blood glucose within the standard range.',
    source_label: 'Sample: Baseline Blood & Lipid Panel (2026-06-10)',
    language,
    audience_mode: audienceMode,
    tests: [
      {
        test_name: 'Hemoglobin',
        result: '14.2',
        numeric_value: 14.2,
        unit: 'g/dL',
        reference_range: '13.0 - 17.0',
        status: 'Within Range',
        plain_explanation:
          'Hemoglobin carries oxygen in red blood cells and was within the standard range on this baseline report.',
      },
      {
        test_name: 'White Blood Cell (WBC) Count',
        result: '6.8',
        numeric_value: 6.8,
        unit: 'K/uL',
        reference_range: '4.0 - 11.0',
        status: 'Within Range',
        plain_explanation:
          'White blood cell count was within the normal reference interval.',
      },
      {
        test_name: 'Platelets',
        result: '235',
        numeric_value: 235,
        unit: 'K/uL',
        reference_range: '150 - 400',
        status: 'Within Range',
        plain_explanation:
          'Platelet count was comfortably within the standard laboratory range.',
      },
      {
        test_name: 'Creatinine',
        result: '1.35',
        numeric_value: 1.35,
        unit: 'mg/dL',
        reference_range: '0.70 - 1.30',
        status: 'Above Range',
        plain_explanation:
          'Creatinine was mildly above the reference interval on this earlier panel.',
      },
      {
        test_name: 'Sodium',
        result: '139',
        numeric_value: 139,
        unit: 'mmol/L',
        reference_range: '136 - 145',
        status: 'Within Range',
        plain_explanation:
          'Sodium electrolyte level was within the normal range.',
      },
      {
        test_name: 'HDL Cholesterol',
        result: '52',
        numeric_value: 52,
        unit: 'mg/dL',
        reference_range: '> 40',
        status: 'Within Range',
        plain_explanation:
          'HDL cholesterol was comfortably above the 40 mg/dL reference threshold.',
      },
      {
        test_name: 'LDL Cholesterol',
        result: '152',
        numeric_value: 152,
        unit: 'mg/dL',
        reference_range: '< 100',
        status: 'Above Range',
        plain_explanation:
          'LDL cholesterol was above the general target range of less than 100 mg/dL.',
      },
      {
        test_name: 'Fasting Blood Glucose',
        result: '95',
        numeric_value: 95,
        unit: 'mg/dL',
        reference_range: '70 - 99',
        status: 'Within Range',
        plain_explanation:
          'Fasting blood glucose was within the standard 70 - 99 mg/dL range on this baseline check.',
      },
      {
        test_name: 'Vitamin D (25-Hydroxy)',
        result: '19',
        numeric_value: 19,
        unit: 'ng/mL',
        reference_range: '30 - 100',
        status: 'Below Range',
        plain_explanation:
          'Vitamin D was below the 30 ng/mL reference threshold on this earlier check.',
      },
    ],
    doctor_questions: [
      'How do these June baseline values compare with follow-up laboratory tests?',
      'Could hydration differences explain the earlier mild creatinine elevation?',
      'What follow-up schedule makes sense for tracking LDL cholesterol and Vitamin D?',
      'Are there specific baseline markers that should be monitored closely over time?',
    ],
  };
}

export function getSampleThyroidReport(
  language: SupportedLanguage = 'English',
  audienceMode: AudienceMode = 'patient'
): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'Sample Thyroid & Metabolic Checkup (2026-10-02) loaded.',
    report_date: '2026-10-02',
    concise_summary:
      audienceMode === 'caregiver'
        ? "In your loved one's October 2026 thyroid and metabolic checkup, Free T4, liver enzyme ALT, and Vitamin B12 are within standard laboratory reference ranges. TSH (4.82 mIU/L) is slightly above range, and HbA1c (5.9%) sits near the upper reference threshold. Please review both thyroid hormone balance and multi-month glucose trends with their healthcare professional."
        : 'In your October 2026 thyroid and metabolic checkup, Free T4, liver enzyme ALT, and Vitamin B12 fall comfortably within standard laboratory reference ranges. TSH (4.82 mIU/L) is mildly above the upper cutoff while HbA1c (5.9%) is near the borderline threshold. Please discuss these results together with a qualified healthcare professional.',
    source_label: 'Sample: Thyroid & Metabolic Checkup (2026-10-02)',
    language,
    audience_mode: audienceMode,
    tests: [
      {
        test_name: 'TSH',
        result: '4.82',
        numeric_value: 4.82,
        unit: 'mIU/L',
        reference_range: '0.40 - 4.50',
        status: 'Above Range',
        plain_explanation:
          'Thyroid-Stimulating Hormone signals the thyroid gland. At 4.82 mIU/L, it is slightly above the 0.40 - 4.50 reference interval, while Free T4 remains within range.',
      },
      {
        test_name: 'Free T4',
        result: '1.18',
        numeric_value: 1.18,
        unit: 'ng/dL',
        reference_range: '0.80 - 1.80',
        status: 'Within Range',
        plain_explanation:
          'Free T4 measures active circulating thyroid hormone and sits comfortably inside the standard reference interval.',
      },
      {
        test_name: 'HbA1c',
        result: '5.9',
        numeric_value: 5.9,
        unit: '%',
        reference_range: '< 5.7',
        status: 'Borderline',
        plain_explanation:
          'HbA1c reflects average blood sugar over the past 2 to 3 months. At 5.9%, it sits slightly above the < 5.7% general reference target.',
      },
      {
        test_name: 'ALT',
        result: '24',
        numeric_value: 24,
        unit: 'U/L',
        reference_range: '7 - 56',
        status: 'Within Range',
        plain_explanation:
          'ALT is a liver-associated enzyme measured in routine metabolic checks; this result is well within the expected range.',
      },
      {
        test_name: 'Vitamin B12',
        result: '340',
        numeric_value: 340,
        unit: 'pg/mL',
        reference_range: '200 - 900',
        status: 'Within Range',
        plain_explanation:
          'Vitamin B12 supports healthy nerves and red blood cells. Your value is inside the standard laboratory range.',
      },
    ],
    doctor_questions: [
      'When TSH is mildly elevated (4.82 mIU/L) with normal Free T4, is a repeat thyroid check typically recommended?',
      'What does an HbA1c of 5.9% tell us about average blood sugar trends over the past few months?',
      'Could time of day or recent illness affect TSH measurements?',
      'What routine follow-up schedule should we consider for monitoring thyroid and metabolic health?',
    ],
  };
}
