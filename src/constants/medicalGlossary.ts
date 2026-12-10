/**
 * @module constants/medicalGlossary
 * Built-in plain-language dictionary of 25+ common laboratory abbreviations,
 * biomarkers, measurement units, and organ-system clinical panel categories
 * for instant offline tooltips and panel grouping.
 */

export type ClinicalPanelCategory =
  | 'Complete Blood Count (CBC)'
  | 'Lipid Profile'
  | 'Blood Sugar & Metabolic'
  | 'Kidney & Liver Function'
  | 'Vitamins & Electrolytes'
  | 'General Biomarkers';

export const PANEL_CATEGORY_ORDER: readonly ClinicalPanelCategory[] = [
  'Complete Blood Count (CBC)',
  'Lipid Profile',
  'Blood Sugar & Metabolic',
  'Kidney & Liver Function',
  'Vitamins & Electrolytes',
  'General Biomarkers',
] as const;

export interface GlossaryEntry {
  term: string;
  fullName: string;
  category: 'Biomarker' | 'Unit';
  panelCategory: ClinicalPanelCategory;
  plainDescription: string;
}

export const MEDICAL_GLOSSARY: readonly GlossaryEntry[] = [
  {
    term: 'HbA1c',
    fullName: 'Hemoglobin A1c (Glycated Hemoglobin)',
    category: 'Biomarker',
    panelCategory: 'Blood Sugar & Metabolic',
    plainDescription:
      'Reflects average blood sugar levels over the past 2 to 3 months by measuring sugar attached to red blood cells.',
  },
  {
    term: 'LDL',
    fullName: 'Low-Density Lipoprotein Cholesterol',
    category: 'Biomarker',
    panelCategory: 'Lipid Profile',
    plainDescription:
      'A lipoprotein particle that carries cholesterol through the bloodstream; clinicians track it as part of cardiovascular health.',
  },
  {
    term: 'HDL',
    fullName: 'High-Density Lipoprotein Cholesterol',
    category: 'Biomarker',
    panelCategory: 'Lipid Profile',
    plainDescription:
      'A lipoprotein that helps carry excess cholesterol away from blood vessels back to the liver.',
  },
  {
    term: 'Triglycerides',
    fullName: 'Serum Triglycerides',
    category: 'Biomarker',
    panelCategory: 'Lipid Profile',
    plainDescription:
      'A common type of fat circulating in the blood used by the body for stored energy; levels can vary with recent meals.',
  },
  {
    term: 'WBC',
    fullName: 'White Blood Cell Count',
    category: 'Biomarker',
    panelCategory: 'Complete Blood Count (CBC)',
    plainDescription:
      'Measures the immune system cells in your blood that help defend against infections and respond to inflammation.',
  },
  {
    term: 'RBC',
    fullName: 'Red Blood Cell Count',
    category: 'Biomarker',
    panelCategory: 'Complete Blood Count (CBC)',
    plainDescription:
      'Counts the oxygen-carrying cells circulating in your bloodstream.',
  },
  {
    term: 'Hemoglobin',
    fullName: 'Blood Hemoglobin',
    category: 'Biomarker',
    panelCategory: 'Complete Blood Count (CBC)',
    plainDescription:
      'The iron-rich protein inside red blood cells that transports oxygen from the lungs to tissues throughout the body.',
  },
  {
    term: 'Platelets',
    fullName: 'Thrombocytes (Platelet Count)',
    category: 'Biomarker',
    panelCategory: 'Complete Blood Count (CBC)',
    plainDescription:
      'Tiny cell fragments in blood that clump together to help form normal clots and stop bleeding.',
  },
  {
    term: 'TSH',
    fullName: 'Thyroid-Stimulating Hormone',
    category: 'Biomarker',
    panelCategory: 'Blood Sugar & Metabolic',
    plainDescription:
      'A pituitary signal hormone that regulates how actively the thyroid gland produces metabolic hormones.',
  },
  {
    term: 'Free T4',
    fullName: 'Free Thyroxine',
    category: 'Biomarker',
    panelCategory: 'Blood Sugar & Metabolic',
    plainDescription:
      'Measures the unbound, active form of thyroid hormone circulating in the blood.',
  },
  {
    term: 'Creatinine',
    fullName: 'Serum Creatinine',
    category: 'Biomarker',
    panelCategory: 'Kidney & Liver Function',
    plainDescription:
      'A normal muscle breakdown byproduct filtered out of the blood by the kidneys.',
  },
  {
    term: 'eGFR',
    fullName: 'Estimated Glomerular Filtration Rate',
    category: 'Biomarker',
    panelCategory: 'Kidney & Liver Function',
    plainDescription:
      'An estimate calculated from creatinine, age, and other factors to indicate how efficiently the kidneys filter blood.',
  },
  {
    term: 'ALT',
    fullName: 'Alanine Aminotransferase',
    category: 'Biomarker',
    panelCategory: 'Kidney & Liver Function',
    plainDescription:
      'An enzyme concentrated mostly in liver cells; measured as part of routine liver function panels.',
  },
  {
    term: 'AST',
    fullName: 'Aspartate Aminotransferase',
    category: 'Biomarker',
    panelCategory: 'Kidney & Liver Function',
    plainDescription:
      'An enzyme found in the liver, heart, and muscles that clinicians evaluate alongside ALT.',
  },
  {
    term: 'Sodium',
    fullName: 'Serum Sodium (Na+)',
    category: 'Biomarker',
    panelCategory: 'Vitamins & Electrolytes',
    plainDescription:
      'A key electrolyte that helps maintain fluid balance, blood pressure, and normal nerve and muscle signaling.',
  },
  {
    term: 'Potassium',
    fullName: 'Serum Potassium (K+)',
    category: 'Biomarker',
    panelCategory: 'Vitamins & Electrolytes',
    plainDescription:
      'An essential mineral electrolyte involved in heart rhythm, muscle contraction, and nerve impulses.',
  },
  {
    term: 'Fasting Blood Glucose',
    fullName: 'Fasting Plasma Glucose',
    category: 'Biomarker',
    panelCategory: 'Blood Sugar & Metabolic',
    plainDescription:
      'Measures the amount of sugar (glucose) in the blood after going without food or caloric drinks for several hours.',
  },
  {
    term: 'Vitamin D',
    fullName: '25-Hydroxy Vitamin D',
    category: 'Biomarker',
    panelCategory: 'Vitamins & Electrolytes',
    plainDescription:
      'Reflects vitamin D stores in the body, which play a major role in bone strength, calcium absorption, and immune function.',
  },
  {
    term: 'Vitamin B12',
    fullName: 'Cobalamin (Vitamin B12)',
    category: 'Biomarker',
    panelCategory: 'Vitamins & Electrolytes',
    plainDescription:
      'An essential nutrient needed for healthy nerve function, DNA synthesis, and red blood cell production.',
  },
  {
    term: 'mg/dL',
    fullName: 'Milligrams per Deciliter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'Standard US concentration unit measuring the weight of a substance in one-tenth of a liter of blood.',
  },
  {
    term: 'mmol/L',
    fullName: 'Millimoles per Liter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'International (SI) concentration unit counting the number of molecules of a substance per liter of fluid.',
  },
  {
    term: 'g/dL',
    fullName: 'Grams per Deciliter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'Concentration unit commonly used for proteins and hemoglobin, measuring grams in one-tenth of a liter of blood.',
  },
  {
    term: 'mIU/L',
    fullName: 'Milli-International Units per Liter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'Activity concentration unit typically used for hormone measurements such as TSH.',
  },
  {
    term: 'U/L',
    fullName: 'Units per Liter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'Measures enzyme catalytic activity per liter of blood, commonly used for liver enzymes like ALT and AST.',
  },
  {
    term: 'ng/mL',
    fullName: 'Nanograms per Milliliter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'Measures very small concentrations of vitamins or hormones (one billionth of a gram per milliliter).',
  },
  {
    term: 'K/uL',
    fullName: 'Thousands per Microliter',
    category: 'Unit',
    panelCategory: 'General Biomarkers',
    plainDescription:
      'Cell count unit representing thousands of blood cells (such as white cells or platelets) in a tiny drop of blood.',
  },
] as const;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Looks up a glossary definition matching an exact term, full name, or bounded biomarker abbreviation.
 */
export function lookupGlossaryEntry(query: string): GlossaryEntry | undefined {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }

  const exactMatch = MEDICAL_GLOSSARY.find(
    (entry) =>
      entry.term.toLowerCase() === normalized ||
      entry.fullName.toLowerCase() === normalized
  );
  if (exactMatch) {
    return exactMatch;
  }

  return MEDICAL_GLOSSARY.find((entry) => {
    const termLower = entry.term.toLowerCase();
    const boundaryPattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(termLower)}(?:$|[^a-z0-9])`, 'i');
    return boundaryPattern.test(normalized);
  });
}

/**
 * Finds glossary definitions matching a test name and/or its measurement unit without duplicates.
 */
export function findMatchingGlossaryEntries(
  testName: string,
  unit: string
): GlossaryEntry[] {
  const matches: GlossaryEntry[] = [];
  const seen = new Set<string>();

  const testMatch = lookupGlossaryEntry(testName);
  if (testMatch) {
    matches.push(testMatch);
    seen.add(testMatch.term);
  }

  const unitMatch = lookupGlossaryEntry(unit);
  if (unitMatch && !seen.has(unitMatch.term)) {
    matches.push(unitMatch);
  }

  return matches;
}

/**
 * Classifies a laboratory biomarker name into its clinical organ-system panel category.
 */
export function classifyBiomarkerPanel(testName: string): ClinicalPanelCategory {
  const matched = lookupGlossaryEntry(testName);
  if (matched && matched.category === 'Biomarker') {
    return matched.panelCategory;
  }

  const lower = testName.toLowerCase();
  if (/(hemoglobin|wbc|rbc|platelet|hematocrit|mcv|mch)/.test(lower)) {
    return 'Complete Blood Count (CBC)';
  }
  if (/(cholesterol|ldl|hdl|triglyceride|lipid|vldl)/.test(lower)) {
    return 'Lipid Profile';
  }
  if (/(glucose|hba1c|a1c|insulin|tsh|thyroid|free t4|free t3)/.test(lower)) {
    return 'Blood Sugar & Metabolic';
  }
  if (/(creatinine|egfr|bun|urea|alt|ast|bilirubin|alp|albumin)/.test(lower)) {
    return 'Kidney & Liver Function';
  }
  if (/(vitamin|sodium|potassium|calcium|magnesium|chloride|ferritin|iron)/.test(lower)) {
    return 'Vitamins & Electrolytes';
  }

  return 'General Biomarkers';
}

export interface GlossaryTextSegment {
  text: string;
  entry?: GlossaryEntry;
}

const SORTED_GLOSSARY_BY_LENGTH: readonly GlossaryEntry[] = [...MEDICAL_GLOSSARY].sort(
  (a, b) => b.term.length - a.term.length
);

const GLOSSARY_MAP_LOWER = new Map<string, GlossaryEntry>(
  MEDICAL_GLOSSARY.map((entry) => [entry.term.toLowerCase(), entry])
);

const HIGHLIGHT_PATTERN = new RegExp(
  `(?<![A-Za-z0-9/])(${SORTED_GLOSSARY_BY_LENGTH.map((e) => escapeRegExp(e.term)).join('|')})(?![A-Za-z0-9/])`,
  'gi'
);

/**
 * Splits plain-language explanation text into plain and glossary-matched segments
 * so medical abbreviations and units can be highlighted with interactive definitions.
 */
export function tokenizeTextWithGlossary(text: string): GlossaryTextSegment[] {
  if (!text) {
    return [];
  }

  const segments: GlossaryTextSegment[] = [];
  let lastIndex = 0;
  HIGHLIGHT_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null = HIGHLIGHT_PATTERN.exec(text);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index) });
    }
    const matchedText = match[0];
    const entry = GLOSSARY_MAP_LOWER.get(matchedText.toLowerCase());
    segments.push(entry ? { text: matchedText, entry } : { text: matchedText });
    lastIndex = match.index + matchedText.length;
    match = HIGHLIGHT_PATTERN.exec(text);
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ text }];
}

