import { parseCSVStream } from './csvParser.js';
import { SENSITIVE_PATIENT_COLUMNS } from '../utils/clinicalRefs.js';

function colMap(headers) {
  const m = {};
  headers.forEach((h, i) => {
    m[h] = i;
  });
  return m;
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url} (${res.status})`);
  return res.text();
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url} (${res.status})`);
  return res.json();
}

self.onmessage = async (event) => {
  const { type } = event.data || {};
  if (type !== 'LOAD_ALL') return;

  try {
    self.postMessage({ type: 'PROGRESS', stage: 'Fetching clinical datasets…', pct: 10 });

    const [
      patientsTxt,
      allergiesTxt,
      payersTxt,
      orgsTxt,
      providersTxt,
      conditionsTxt,
      medicationsTxt,
      encountersTxt,
      obsIndex,
    ] = await Promise.all([
      fetchText('/data/patients.csv'),
      fetchText('/data/allergies.csv'),
      fetchText('/data/payers.csv'),
      fetchText('/data/organizations.csv'),
      fetchText('/data/providers.csv'),
      fetchText('/data/conditions.csv'),
      fetchText('/data/medications.csv'),
      fetchText('/data/encounters.csv'),
      fetchJson('/data/observations/index.json'),
    ]);

    self.postMessage({ type: 'PROGRESS', stage: 'Indexing patients & providers…', pct: 40 });

    // 1. Payers (10 rows)
    const payers = [];
    let pyMap = null;
    parseCSVStream(payersTxt, (v, h) => {
      if (!pyMap) pyMap = colMap(h);
      payers.push({
        id: v[pyMap.Id] || '',
        name: v[pyMap.NAME] || 'Unknown',
        address: v[pyMap.ADDRESS] || '',
        city: v[pyMap.CITY] || '',
        state: v[pyMap.STATE_HEADQUARTERED] || '',
        zip: v[pyMap.ZIP] || '',
        phone: v[pyMap.PHONE] || '',
        amountCovered: Number(v[pyMap.AMOUNT_COVERED]) || 0,
        amountUncovered: Number(v[pyMap.AMOUNT_UNCOVERED]) || 0,
        revenue: Number(v[pyMap.REVENUE]) || 0,
        coveredEncounters: Number(v[pyMap.COVERED_ENCOUNTERS]) || 0,
        uncoveredEncounters: Number(v[pyMap.UNCOVERED_ENCOUNTERS]) || 0,
        coveredMedications: Number(v[pyMap.COVERED_MEDICATIONS]) || 0,
        uncoveredMedications: Number(v[pyMap.UNCOVERED_MEDICATIONS]) || 0,
        uniqueCustomers: Number(v[pyMap.UNIQUE_CUSTOMERS]) || 0,
      });
    });

    // 2. Organizations (1,127 rows)
    const organizations = [];
    let oMap = null;
    parseCSVStream(orgsTxt, (v, h) => {
      if (!oMap) oMap = colMap(h);
      organizations.push({
        id: v[oMap.Id] || '',
        name: v[oMap.NAME] || 'Unknown organization',
        address: v[oMap.ADDRESS] || '',
        city: v[oMap.CITY] || '',
        state: v[oMap.STATE] || '',
        zip: v[oMap.ZIP] || '',
        phone: v[oMap.PHONE] || '',
        revenue: Number(v[oMap.REVENUE]) || 0,
        utilization: Number(v[oMap.UTILIZATION]) || 0,
      });
    });

    // 3. Providers (5,056 rows)
    const providers = [];
    let prMap = null;
    const specialtyCounts = {};
    parseCSVStream(providersTxt, (v, h) => {
      if (!prMap) prMap = colMap(h);
      const speciality = v[prMap.SPECIALITY] || 'GENERAL PRACTICE';
      specialtyCounts[speciality] = (specialtyCounts[speciality] || 0) + 1;
      providers.push({
        id: v[prMap.Id] || '',
        organizationId: v[prMap.ORGANIZATION] || '',
        name: v[prMap.NAME] || '',
        gender: v[prMap.GENDER] || '',
        speciality,
        address: v[prMap.ADDRESS] || '',
        city: v[prMap.CITY] || '',
        state: v[prMap.STATE] || '',
        zip: v[prMap.ZIP] || '',
        utilization: Number(v[prMap.UTILIZATION]) || 0,
      });
    });

    // 4. Patients (1,163 rows) — explicitly strip SSN, DRIVERS, PASSPORT even if present
    const patients = [];
    let pMap = null;
    let pSeq = 1;
    let deceasedCount = 0;
    let femaleCount = 0;
    let maleCount = 0;
    const raceCounts = {};

    parseCSVStream(patientsTxt, (v, h) => {
      if (!pMap) pMap = colMap(h);
      const getSafe = (col) => (SENSITIVE_PATIENT_COLUMNS.has(col) ? '' : v[pMap[col]] ?? '');
      const id = getSafe('Id');
      const prefix = getSafe('PREFIX');
      const first = getSafe('FIRST');
      const last = getSafe('LAST');
      const suffix = getSafe('SUFFIX');
      const name = [prefix, first, last, suffix].filter(Boolean).join(' ').trim() || id;
      const genderRaw = getSafe('GENDER');
      const gender = genderRaw === 'F' ? 'Female' : genderRaw === 'M' ? 'Male' : genderRaw || '—';
      if (genderRaw === 'F') femaleCount += 1;
      else if (genderRaw === 'M') maleCount += 1;

      const deathdate = getSafe('DEATHDATE');
      if (deathdate) deceasedCount += 1;

      const race = getSafe('RACE') || 'unknown';
      raceCounts[race] = (raceCounts[race] || 0) + 1;

      const code = `MV-${1000 + pSeq}`;
      pSeq += 1;

      patients.push({
        id,
        code,
        name,
        first,
        last,
        prefix,
        dob: getSafe('BIRTHDATE'),
        deathdate,
        gender,
        genderRaw,
        marital: getSafe('MARITAL'),
        race,
        ethnicity: getSafe('ETHNICITY'),
        birthplace: getSafe('BIRTHPLACE'),
        address: getSafe('ADDRESS'),
        city: getSafe('CITY'),
        state: getSafe('STATE'),
        county: getSafe('COUNTY'),
        zip: getSafe('ZIP'),
        expenses: Number(getSafe('HEALTHCARE_EXPENSES')) || 0,
        coverage: Number(getSafe('HEALTHCARE_COVERAGE')) || 0,
        observationCount: obsIndex.patientCounts?.[id] || 0,
        source: 'dataset',
      });
    });

    self.postMessage({ type: 'PROGRESS', stage: 'Indexing allergies, conditions & medications…', pct: 65 });

    // 5. Allergies (794 rows)
    const allergies = [];
    let alMap = null;
    const allergySeverityCounts = { SEVERE: 0, MODERATE: 0, MILD: 0, UNSPECIFIED: 0 };
    const allergyCategoryCounts = {};
    parseCSVStream(allergiesTxt, (v, h) => {
      if (!alMap) alMap = colMap(h);
      const sev1 = v[alMap.SEVERITY1] || '';
      const sev2 = v[alMap.SEVERITY2] || '';
      const maxSev = sev1 === 'SEVERE' || sev2 === 'SEVERE'
        ? 'SEVERE'
        : sev1 === 'MODERATE' || sev2 === 'MODERATE'
          ? 'MODERATE'
          : sev1 === 'MILD' || sev2 === 'MILD'
            ? 'MILD'
            : 'UNSPECIFIED';
      allergySeverityCounts[maxSev] = (allergySeverityCounts[maxSev] || 0) + 1;
      const cat = v[alMap.CATEGORY] || 'other';
      allergyCategoryCounts[cat] = (allergyCategoryCounts[cat] || 0) + 1;

      allergies.push({
        start: v[alMap.START] || '',
        stop: v[alMap.STOP] || '',
        patientId: v[alMap.PATIENT] || '',
        encounterId: v[alMap.ENCOUNTER] || '',
        code: v[alMap.CODE] || '',
        description: v[alMap.DESCRIPTION] || '',
        type: v[alMap.TYPE] || '',
        category: cat,
        reaction1: v[alMap.DESCRIPTION1] || '',
        severity1: sev1,
        reaction2: v[alMap.DESCRIPTION2] || '',
        severity2: sev2,
        maxSeverity: maxSev,
      });
    });

    // 6. Conditions (38,094 rows)
    const conditions = [];
    let cMap = null;
    let activeConditionsCount = 0;
    const conditionCounts = {};
    parseCSVStream(conditionsTxt, (v, h) => {
      if (!cMap) cMap = colMap(h);
      const stop = v[cMap.STOP] || '';
      const desc = v[cMap.DESCRIPTION] || '';
      if (!stop) activeConditionsCount += 1;
      if (desc) conditionCounts[desc] = (conditionCounts[desc] || 0) + 1;

      conditions.push({
        start: v[cMap.START] || '',
        stop,
        patientId: v[cMap.PATIENT] || '',
        encounterId: v[cMap.ENCOUNTER] || '',
        code: v[cMap.CODE] || '',
        description: desc,
      });
    });

    // 7. Medications (56,430 rows)
    const medications = [];
    let mMap = null;
    let activeMedicationsCount = 0;
    let totalMedicationCost = 0;
    let totalMedicationCovered = 0;
    const medCounts = {};
    parseCSVStream(medicationsTxt, (v, h) => {
      if (!mMap) mMap = colMap(h);
      const stop = v[mMap.STOP] || '';
      const desc = v[mMap.DESCRIPTION] || '';
      const totalCost = Number(v[mMap.TOTALCOST]) || 0;
      const payerCov = Number(v[mMap.PAYER_COVERAGE]) || 0;
      if (!stop) activeMedicationsCount += 1;
      totalMedicationCost += totalCost;
      totalMedicationCovered += payerCov;
      if (desc) medCounts[desc] = (medCounts[desc] || 0) + 1;

      medications.push({
        start: v[mMap.START] || '',
        stop,
        patientId: v[mMap.PATIENT] || '',
        payerId: v[mMap.PAYER] || '',
        encounterId: v[mMap.ENCOUNTER] || '',
        code: v[mMap.CODE] || '',
        description: desc,
        baseCost: Number(v[mMap.BASE_COST]) || 0,
        payerCoverage: payerCov,
        dispenses: Number(v[mMap.DISPENSES]) || 0,
        totalCost,
        reasonCode: v[mMap.REASONCODE] || '',
        reasonDescription: v[mMap.REASONDESCRIPTION] || '',
      });
    });

    self.postMessage({ type: 'PROGRESS', stage: 'Indexing 61,459 encounters…', pct: 85 });

    // 8. Encounters (61,459 rows)
    const encounters = [];
    let eMap = null;
    const encounterClassCounts = {};
    const encountersByYear = {};
    let totalClaimCost = 0;
    let totalPayerCoverage = 0;

    parseCSVStream(encountersTxt, (v, h) => {
      if (!eMap) eMap = colMap(h);
      const cls = v[eMap.ENCOUNTERCLASS] || 'other';
      const start = v[eMap.START] || '';
      const yr = start.slice(0, 4);
      const claimCost = Number(v[eMap.TOTAL_CLAIM_COST]) || 0;
      const coverage = Number(v[eMap.PAYER_COVERAGE]) || 0;

      encounterClassCounts[cls] = (encounterClassCounts[cls] || 0) + 1;
      if (yr && yr >= '2012' && yr <= '2025') {
        if (!encountersByYear[yr]) {
          encountersByYear[yr] = { year: yr, total: 0, wellness: 0, ambulatory: 0, outpatient: 0, emergency: 0, urgentcare: 0, inpatient: 0 };
        }
        encountersByYear[yr].total += 1;
        if (encountersByYear[yr][cls] !== undefined) encountersByYear[yr][cls] += 1;
      }
      totalClaimCost += claimCost;
      totalPayerCoverage += coverage;

      encounters.push({
        id: v[eMap.Id] || '',
        start,
        stop: v[eMap.STOP] || '',
        patientId: v[eMap.PATIENT] || '',
        organizationId: v[eMap.ORGANIZATION] || '',
        providerId: v[eMap.PROVIDER] || '',
        payerId: v[eMap.PAYER] || '',
        encounterClass: cls,
        code: v[eMap.CODE] || '',
        description: v[eMap.DESCRIPTION] || '',
        baseCost: Number(v[eMap.BASE_ENCOUNTER_COST]) || 0,
        totalClaimCost: claimCost,
        payerCoverage: coverage,
        reasonCode: v[eMap.REASONCODE] || '',
        reasonDescription: v[eMap.REASONDESCRIPTION] || '',
      });
    });

    const topN = (obj, limit = 12) =>
      Object.entries(obj)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([label, count]) => ({ label, count }));

    const analytics = {
      patientsTotal: patients.length,
      patientsLiving: patients.length - deceasedCount,
      patientsDeceased: deceasedCount,
      femaleCount,
      maleCount,
      raceBreakdown: topN(raceCounts, 6),
      encountersTotal: encounters.length,
      encounterClasses: topN(encounterClassCounts, 10),
      encountersTimeline: Object.values(encountersByYear).sort((a, b) => a.year.localeCompare(b.year)),
      totalClaimCost,
      totalPayerCoverage,
      conditionsTotal: conditions.length,
      activeConditionsCount,
      resolvedConditionsCount: conditions.length - activeConditionsCount,
      topConditions: topN(conditionCounts, 15),
      medicationsTotal: medications.length,
      activeMedicationsCount,
      totalMedicationCost,
      totalMedicationCovered,
      topMedications: topN(medCounts, 15),
      allergiesTotal: allergies.length,
      allergySeverityCounts,
      allergyCategoryCounts: topN(allergyCategoryCounts, 5),
      providersTotal: providers.length,
      topSpecialties: topN(specialtyCounts, 15),
      organizationsTotal: organizations.length,
      payersTotal: payers.length,
      observationsTotal: obsIndex.totalRows || 0,
      observationCategories: Object.entries(obsIndex.categories || {}).map(([label, count]) => ({ label, count })),
      topObservations: obsIndex.topDescriptions || [],
      observationDateRange: [obsIndex.dateMin, obsIndex.dateMax],
    };

    self.postMessage({
      type: 'READY',
      payload: {
        patients,
        encounters,
        conditions,
        allergies,
        medications,
        providers,
        organizations,
        payers,
        obsIndex,
        analytics,
      },
    });
  } catch (err) {
    self.postMessage({
      type: 'ERROR',
      error: err instanceof Error ? err.message : 'Unable to parse clinical datasets.',
    });
  }
};
