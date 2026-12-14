/**
 * Descriptive mappings for dataset classifications & badge tones.
 * Strictly presents recorded attributes without generating clinical diagnoses or advice.
 */

export const ENCOUNTER_CLASS_LABELS = {
  wellness: 'Wellness',
  ambulatory: 'Ambulatory',
  outpatient: 'Outpatient',
  urgentcare: 'Urgent care',
  emergency: 'Emergency',
  inpatient: 'Inpatient',
};

export const ENCOUNTER_CLASS_TONES = {
  wellness: 'green',
  ambulatory: 'blue',
  outpatient: 'slate',
  urgentcare: 'amber',
  emergency: 'red',
  inpatient: 'amber',
};

export const ALLERGY_SEVERITY_TONES = {
  SEVERE: 'red',
  MODERATE: 'amber',
  MILD: 'blue',
};

export const OBSERVATION_CATEGORY_LABELS = {
  'vital-signs': 'Vital signs',
  laboratory: 'Laboratory',
  survey: 'Survey',
  exam: 'Exam',
  procedure: 'Procedure',
  'social-history': 'Social history',
  imaging: 'Imaging',
  therapy: 'Therapy',
  uncategorized: 'Other clinical',
};

export const CORE_VITAL_DESCRIPTIONS = [
  'Systolic Blood Pressure',
  'Diastolic Blood Pressure',
  'Heart rate',
  'Respiratory rate',
  'Body Weight',
  'Body Height',
  'Body Mass Index',
  'Pain severity - 0-10 verbal numeric rating [Score] - Reported',
  'Body temperature',
  'Oxygen saturation in Arterial blood',
];

export const SENSITIVE_PATIENT_COLUMNS = new Set(['SSN', 'DRIVERS', 'PASSPORT']);
