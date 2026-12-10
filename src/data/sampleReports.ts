import type { ParsedHealthReport, SupportedLanguage } from '../types/report.ts';

const CURRENT_SUMMARY_TRANSLATIONS: Record<SupportedLanguage, string> = {
  English:
    'Most of your general blood count, kidney, and electrolyte markers—including Hemoglobin, White Blood Cells, Platelets, Creatinine, and Sodium—fall comfortably within standard laboratory reference ranges. Three measurements are mildly outside their reference targets: LDL Cholesterol (138 mg/dL) and Fasting Blood Glucose (108 mg/dL) are slightly above range, while Vitamin D (24 ng/mL) is slightly below range. Because isolated lab numbers only tell part of the story, please review these results with a qualified healthcare professional who knows your medical background.',
  Hindi:
    'आपकी अधिकांश सामान्य रक्त गणना, किडनी और इलेक्ट्रोलाइट जाँचें—जैसे हीमोग्लोबिन, श्वेत रक्त कोशिकाएं, प्लेटलेट्स, क्रिएटिनिन और सोडियम—सामान्य प्रयोगशाला सीमा के भीतर हैं। तीन माप अपनी संदर्भ सीमा से हल्के बाहर हैं: एलडीएल कोलेस्ट्रॉल (138 mg/dL) और फास्टिंग ब्लड ग्लूकोज (108 mg/dL) थोड़ा अधिक हैं, जबकि विटामिन D (24 ng/mL) थोड़ा कम है। कृपया इन परिणामों की समीक्षा किसी योग्य स्वास्थ्य विशेषज्ञ से करें जो आपके स्वास्थ्य इतिहास के आधार पर मार्गदर्शन दे सकें।',
  Telugu:
    'హీమోగ్లోబిన్, తెల్ల రక్త కణాలు, ప్లేట్‌లెట్లు, క్రియాటినిన్ మరియు సోడియం వంటి మీ సాధారణ రక్త గణన, కిడ్నీ మరియు ఎలక్ట్రోలైట్ విలువలు ప్రామాణిక ప్రయోగశాల పరిధిలో ఉన్నాయి. మూడు పరీక్షల విలువలు మాత్రమే కొద్దిగా పరిధికి బయట ఉన్నాయి: LDL కొలెస్ట్రాల్ (138 mg/dL) మరియు ఫాస్టింగ్ బ్లడ్ గ్లూకోజ్ (108 mg/dL) కొంచెం ఎక్కువగా ఉండగా, విటమిన్ D (24 ng/mL) కొంచెం తక్కువగా ఉంది. దయచేసి ఈ ఫలితాలను అర్హత కలిగిన వైద్య నిపుణులతో చర్చించండి.',
  Kannada:
    'ಹೀಮೋಗ್ಲೋಬಿನ್, ಬಿಳಿ ರಕ್ತ ಕಣಗಳು, ಪ್ಲೇಟ್‌ಲೆಟ್‌ಗಳು, ಕ್ರಿಯೇಟಿನೈನ್ ಮತ್ತು ಸೋಡಿಯಂ ಸೇರಿದಂತೆ ನಿಮ್ಮ ಹೆಚ್ಚಿನ ರಕ್ತ, ಮೂತ್ರಪಿಂಡ ಮತ್ತು ಎಲೆಕ್ಟ್ರೋಲೈಟ್ ಮೌಲ್ಯಗಳು ಸಾಮಾನ್ಯ ಪ್ರಯೋಗಾಲಯ ಮಿತಿಯೊಳಗೆ ಇವೆ. ಮೂರು ಪರೀಕ್ಷೆಗಳು ಮಾತ್ರ ಸಾಮಾನ್ಯ ಮಿತಿಗಿಂತ ಸ್ವಲ್ಪ ಹೊರಗಿವೆ: ಎಲ್‌ಡಿಎಲ್ ಕೊಲೆಸ್ಟ್ರಾಲ್ (138 mg/dL) ಮತ್ತು ಉಪವಾಸದ ರಕ್ತದ ಸಕ್ಕರೆ (108 mg/dL) ಸ್ವಲ್ಪ ಹೆಚ್ಚಾಗಿದ್ದರೆ, ವಿಟಮಿನ್ D (24 ng/mL) ಸ್ವಲ್ಪ ಕಡಿಮೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ಈ ಫಲಿತಾಂಶಗಳನ್ನು ಅರ್ಹ ವೈದ್ಯರೊಂದಿಗೆ ಚರ್ಚಿಸಿ.',
  Spanish:
    'La mayoría de sus indicadores generales de sangre, función renal y electrolitos—incluidos Hemoglobina, Glóbulos Blancos, Plaquetas, Creatinina y Sodio—se encuentran dentro de los rangos de referencia habituales. Tres mediciones están levemente fuera de rango: el Colesterol LDL (138 mg/dL) y la Glucosa en Ayunas (108 mg/dL) están ligeramente por encima del límite, mientras que la Vitamina D (24 ng/mL) está ligeramente por debajo. Le recomendamos revisar estos resultados con un profesional de la salud calificado para interpretarlos según su historial clínico.',
};

const CURRENT_QUESTIONS_TRANSLATIONS: Record<SupportedLanguage, string[]> = {
  English: [
    'How should we interpret my LDL cholesterol (138 mg/dL) and fasting glucose (108 mg/dL) together with my overall health profile?',
    'Could meal timing or fasting duration have influenced my fasting blood glucose measurement?',
    'What does a Vitamin D level of 24 ng/mL mean for me, and should we check it again later?',
    'Would you recommend repeating any of these metabolic or lipid tests in a few months to observe trends?',
  ],
  Hindi: [
    'मेरे संपूर्ण स्वास्थ्य इतिहास को देखते हुए एलडीएल कोलेस्ट्रॉल (138 mg/dL) और फास्टिंग ग्लूकोज (108 mg/dL) को कैसे समझा जाना चाहिए?',
    'क्या भोजन के समय या उपवास की अवधि का मेरी फास्टिंग ग्लूकोज रिपोर्ट पर असर पड़ सकता है?',
    'मेरे लिए विटामिन D का स्तर 24 ng/mL होने का क्या अर्थ है, और क्या इसे बाद में दोबारा जांचना चाहिए?',
    'क्या आप समय के साथ बदलाव देखने के लिए कुछ महीनों में इनमें से किसी जांच को दोहराने की सलाह देंगे?',
  ],
  Telugu: [
    'నా మొత్తం ఆరోగ్య చరిత్ర ఆధారంగా LDL కొలెస్ట్రాల్ (138 mg/dL) మరియు ఫాస్టింగ్ గ్లూకోజ్ (108 mg/dL) విలువలను ఎలా అర్థం చేసుకోవాలి?',
    'ఆహారం తీసుకున్న సమయం లేదా ఉపవాస వ్యవధి ఫాస్టింగ్ గ్లూకోజ్ ఫలితంపై ప్రభావం చూపి ఉండవచ్చా?',
    'విటమిన్ D స్థాయి 24 ng/mL ఉండటం నా ఆరోగ్యానికి ఏమి సూచిస్తుంది, మళ్లీ పరీక్ష అవసరమా?',
    'మార్పులను గమనించడానికి కొన్ని నెలల తర్వాత ఈ పరీక్షలలో ఏవైనా మళ్లీ చేయించుకోవాలా?',
  ],
  Kannada: [
    'ನನ್ನ ಒಟ್ಟಾರೆ ಆರೋಗ್ಯ ಇತಿಹಾಸದ ಹಿನ್ನೆಲೆಯಲ್ಲಿ ಎಲ್‌ಡಿಎಲ್ ಕೊಲೆಸ್ಟ್ರಾಲ್ (138 mg/dL) ಮತ್ತು ಉಪವಾಸದ ಗ್ಲೂಕೋಸ್ (108 mg/dL) ಮೌಲ್ಯಗಳನ್ನು ಹೇಗೆ ಅರ್ಥಮಾಡಿಕೊಳ್ಳಬೇಕು?',
    'ಆಹಾರ ಸೇವನೆಯ ಸಮಯ ಅಥವಾ ಉಪವಾಸದ ಅವಧಿ ರಕ್ತದ ಸಕ್ಕರೆ ಮಟ್ಟದ ಮೇಲೆ ಪ್ರಭಾವ ಬೀರಿರಬಹುದೇ?',
    'ವಿಟಮಿನ್ D ಮಟ್ಟ 24 ng/mL ಇರುವುದರ ಅರ್ಥವೇನು, ಮತ್ತು ಮುಂದೆ ಮತ್ತೆ ಪರೀಕ್ಷೆ ಮಾಡಿಸಬೇಕೇ?',
    'ಪ್ರಗತಿಯನ್ನು ಗಮನಿಸಲು ಕೆಲವು ತಿಂಗಳ ನಂತರ ಈ ಪರೀಕ್ಷೆಗಳನ್ನು ಪುನರಾವರ್ತಿಸುವ ಅಗತ್ಯವಿದೆಯೇ?',
  ],
  Spanish: [
    '¿Cómo debemos interpretar mi colesterol LDL (138 mg/dL) y glucosa en ayunas (108 mg/dL) junto con mi historial médico general?',
    '¿Pudo haber influido la duración del ayuno o la hora de la toma de muestra en el valor de glucosa?',
    '¿Qué significa un nivel de Vitamina D de 24 ng/mL en mi caso y cuándo convendría volver a evaluarlo?',
    '¿Recomendaría repetir alguno de estos análisis metabólicos o de lípidos en unos meses para observar la tendencia?',
  ],
};

export function getSampleCurrentReport(
  language: SupportedLanguage = 'English'
): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'Sample Current Comprehensive Metabolic & Lipid Panel loaded.',
    report_date: '2026-11-15',
    concise_summary: CURRENT_SUMMARY_TRANSLATIONS[language],
    source_label: 'Sample: Comprehensive Metabolic & Lipid Panel (2026-11-15)',
    language,
    tests: [
      {
        test_name: 'Hemoglobin',
        result: '14.2',
        numeric_value: 14.2,
        unit: 'g/dL',
        reference_range: '13.0 - 17.0',
        status: 'Within Range',
        plain_explanation:
          'Hemoglobin is the protein in red blood cells that carries oxygen throughout your body. Your result sits squarely within the standard reference range.',
      },
      {
        test_name: 'White Blood Cell (WBC) Count',
        result: '6.4',
        numeric_value: 6.4,
        unit: 'K/uL',
        reference_range: '4.0 - 11.0',
        status: 'Within Range',
        plain_explanation:
          'White blood cells are part of your immune system that help respond to infections and inflammation. Your count is within the expected range.',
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
          'Sodium is an essential electrolyte that helps regulate fluid balance and nerve signaling. Your level is right in the middle of the standard range.',
      },
      {
        test_name: 'LDL Cholesterol',
        result: '138',
        numeric_value: 138,
        unit: 'mg/dL',
        reference_range: '< 100',
        status: 'Above Range',
        plain_explanation:
          'LDL carries cholesterol through the bloodstream. Your value is mildly above the general reference target of under 100 mg/dL, which is a helpful topic to review with your clinician.',
      },
      {
        test_name: 'Fasting Blood Glucose',
        result: '108',
        numeric_value: 108,
        unit: 'mg/dL',
        reference_range: '70 - 99',
        status: 'Above Range',
        plain_explanation:
          'Fasting glucose measures blood sugar after not eating for several hours. At 108 mg/dL, it is slightly above the standard 70 - 99 mg/dL range; discuss follow-up context with your healthcare provider.',
      },
      {
        test_name: 'Vitamin D (25-Hydroxy)',
        result: '24',
        numeric_value: 24,
        unit: 'ng/mL',
        reference_range: '30 - 100',
        status: 'Below Range',
        plain_explanation:
          '25-Hydroxy Vitamin D reflects your body’s vitamin D stores, which support bone and immune health. Your level is mildly below the 30 ng/mL reference threshold.',
      },
    ],
    doctor_questions: CURRENT_QUESTIONS_TRANSLATIONS[language],
  };
}

export function getSamplePreviousReport(
  language: SupportedLanguage = 'English'
): ParsedHealthReport {
  return {
    is_valid_medical_report: true,
    validation_message: 'Sample Previous Baseline Panel loaded for comparison.',
    report_date: '2026-06-10',
    concise_summary:
      'Your June 2026 baseline panel showed normal blood counts and electrolytes, with mildly elevated creatinine and LDL cholesterol, lower Vitamin D, and fasting blood glucose within the standard range.',
    source_label: 'Sample: Baseline Metabolic & Lipid Panel (2026-06-10)',
    language,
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
      'How do these June baseline values compare with my follow-up laboratory tests?',
      'Could hydration differences explain the earlier mild creatinine elevation?',
      'What follow-up schedule makes sense for tracking my LDL cholesterol and Vitamin D?',
      'Are there any specific baseline markers we should monitor closely over time?',
    ],
  };
}
