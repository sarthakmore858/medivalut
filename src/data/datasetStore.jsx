import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { parseCSVStream } from './csvParser.js';

const DatasetContext = createContext(null);

function groupBy(items, keyFn) {
  const map = new Map();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const key = keyFn(item);
    if (!key) continue;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(item);
  }
  return map;
}

function colMap(headers) {
  const m = {};
  headers.forEach((h, i) => {
    m[h] = i;
  });
  return m;
}

export function DatasetProvider({ children }) {
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [progress, setProgress] = useState({ stage: 'Initializing dataset engine…', pct: 5 });
  const [error, setError] = useState('');
  const [raw, setRaw] = useState(null);

  // Cache of loaded observation shards: shardIndex -> Map<patientId, Observation[]>
  const shardCacheRef = useRef(new Map());
  const inflightShardsRef = useRef(new Map());

  useEffect(() => {
    const worker = new Worker(new URL('./datasetWorker.js', import.meta.url), { type: 'module' });

    worker.onmessage = (event) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === 'PROGRESS') {
        setProgress({ stage: msg.stage, pct: msg.pct });
      } else if (msg.type === 'READY') {
        setRaw(msg.payload);
        setProgress({ stage: 'All clinical datasets indexed', pct: 100 });
        setStatus('ready');
        worker.terminate();
      } else if (msg.type === 'ERROR') {
        setError(msg.error || 'Failed to load clinical datasets.');
        setStatus('error');
        worker.terminate();
      }
    };

    worker.onerror = (err) => {
      setError(err?.message || 'Dataset worker error.');
      setStatus('error');
      worker.terminate();
    };

    worker.postMessage({ type: 'LOAD_ALL' });
    return () => worker.terminate();
  }, []);

  const indices = useMemo(() => {
    if (!raw) return null;

    const patientById = new Map();
    const patientByCode = new Map();
    for (const p of raw.patients) {
      patientById.set(p.id, p);
      patientByCode.set(p.code, p);
    }

    const organizationById = new Map();
    for (const o of raw.organizations) {
      organizationById.set(o.id, o);
    }

    const providerById = new Map();
    const providersByOrg = new Map();
    for (const pr of raw.providers) {
      providerById.set(pr.id, pr);
      if (pr.organizationId) {
        let list = providersByOrg.get(pr.organizationId);
        if (!list) {
          list = [];
          providersByOrg.set(pr.organizationId, list);
        }
        list.push(pr);
      }
    }

    const payerById = new Map();
    for (const py of raw.payers) {
      payerById.set(py.id, py);
    }

    const encounterById = new Map();
    const encountersByPatient = new Map();
    const encounterCountByOrg = new Map();
    const encounterCountByProvider = new Map();
    const patientCountByOrg = new Map();

    // Sort encounters newest-first globally once
    const sortedEncounters = [...raw.encounters].sort((a, b) => (b.start || '').localeCompare(a.start || ''));
    for (const enc of sortedEncounters) {
      encounterById.set(enc.id, enc);
      let list = encountersByPatient.get(enc.patientId);
      if (!list) {
        list = [];
        encountersByPatient.set(enc.patientId, list);
      }
      list.push(enc);
      if (enc.organizationId) {
        encounterCountByOrg.set(enc.organizationId, (encounterCountByOrg.get(enc.organizationId) || 0) + 1);
        let pSet = patientCountByOrg.get(enc.organizationId);
        if (!pSet) {
          pSet = new Set();
          patientCountByOrg.set(enc.organizationId, pSet);
        }
        pSet.add(enc.patientId);
      }
      if (enc.providerId) {
        encounterCountByProvider.set(enc.providerId, (encounterCountByProvider.get(enc.providerId) || 0) + 1);
      }
    }

    const conditionsByPatient = groupBy(
      [...raw.conditions].sort((a, b) => (b.start || '').localeCompare(a.start || '')),
      (c) => c.patientId
    );
    const allergiesByPatient = groupBy(
      [...raw.allergies].sort((a, b) => (b.start || '').localeCompare(a.start || '')),
      (a) => a.patientId
    );
    const medicationsByPatient = groupBy(
      [...raw.medications].sort((a, b) => (b.start || '').localeCompare(a.start || '')),
      (m) => m.patientId
    );

    return {
      patientById,
      patientByCode,
      organizationById,
      providerById,
      providersByOrg,
      payerById,
      encounterById,
      encountersByPatient,
      encounterCountByOrg,
      encounterCountByProvider,
      patientCountByOrg,
      conditionsByPatient,
      allergiesByPatient,
      medicationsByPatient,
    };
  }, [raw]);

  const resolvePatient = useCallback(
    (idOrCode) => {
      if (!indices || !idOrCode) return null;
      return indices.patientById.get(idOrCode) || indices.patientByCode.get(idOrCode) || null;
    },
    [indices]
  );

  const loadPatientObservations = useCallback(
    async (patientId) => {
      if (!raw || !patientId) return [];
      const resolved = indices?.patientById.get(patientId) || indices?.patientByCode.get(patientId);
      const canonicalId = resolved?.id || patientId;
      const shardIdx = raw.obsIndex?.patientShard?.[canonicalId];
      if (shardIdx === undefined) return [];

      const cachedShard = shardCacheRef.current.get(shardIdx);
      if (cachedShard) {
        return cachedShard.get(canonicalId) || [];
      }

      if (inflightShardsRef.current.has(shardIdx)) {
        const shardMap = await inflightShardsRef.current.get(shardIdx);
        return shardMap.get(canonicalId) || [];
      }

      const promise = (async () => {
        const padded = String(shardIdx).padStart(2, '0');
        const res = await fetch(`/data/observations/shard-${padded}.csv`);
        if (!res.ok) throw new Error(`Failed to fetch observation shard ${padded}`);
        const text = await res.text();
        const shardMap = new Map();
        let oMap = null;
        parseCSVStream(text, (v, h) => {
          if (!oMap) oMap = colMap(h);
          const pid = v[oMap.PATIENT] || '';
          if (!pid) return;
          let list = shardMap.get(pid);
          if (!list) {
            list = [];
            shardMap.set(pid, list);
          }
          list.push({
            date: v[oMap.DATE] || '',
            patientId: pid,
            encounterId: v[oMap.ENCOUNTER] || '',
            category: v[oMap.CATEGORY] || 'uncategorized',
            code: v[oMap.CODE] || '',
            description: v[oMap.DESCRIPTION] || '',
            value: v[oMap.VALUE] || '',
            units: v[oMap.UNITS] || '',
            type: v[oMap.TYPE] || '',
          });
        });
        for (const list of shardMap.values()) {
          list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        }
        shardCacheRef.current.set(shardIdx, shardMap);
        inflightShardsRef.current.delete(shardIdx);
        return shardMap;
      })();

      inflightShardsRef.current.set(shardIdx, promise);
      const shardMap = await promise;
      return shardMap.get(canonicalId) || [];
    },
    [raw, indices]
  );

  const value = useMemo(
    () => ({
      status,
      progress,
      error,
      data: raw,
      indices,
      resolvePatient,
      loadPatientObservations,
    }),
    [status, progress, error, raw, indices, resolvePatient, loadPatientObservations]
  );

  return <DatasetContext.Provider value={value}>{children}</DatasetContext.Provider>;
}

export function useDataset() {
  const ctx = useContext(DatasetContext);
  if (!ctx) throw new Error('useDataset must be used inside DatasetProvider.');
  return ctx;
}
