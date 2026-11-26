// Stores unique Pokédex numbers by prefecture, with the last catch for encounter selection.
const PREF_CAPTURE_PROGRESS = (() => {
  function migrate(stages) {
    let changed = false;
    const result = {...stages};
    for (const [stage, progress] of Object.entries(stages)) {
      if (!progress || !Object.hasOwn(progress, 'captureDetails')) continue;
      const {captureDetails, ...updated} = progress;
      const captures = {...updated.captures};
      for (const [code, records] of Object.entries(captureDetails ?? {})) {
        const ids = Object.keys(records ?? {}).map(Number).filter(id => Number.isInteger(id) && id >= 1 && id <= 1025);
        captures[code] = [...new Set([...(captures[code] ?? []), ...ids])];
      }
      result[stage] = {...updated, captures};
      changed = true;
    }
    return changed ? result : stages;
  }

  function choose(candidates, progress, code) {
    const history = progress.captures?.[code] ?? [];
    const caught = new Set(history);
    const unseen = candidates.filter(id => !caught.has(id));
    const pool = unseen.length ? unseen : candidates;
    const last = progress.lastCaptured?.[code] ?? history[history.length - 1];
    const alternatives = pool.filter(id => id !== last);
    const options = alternatives.length ? alternatives : pool;
    return options[Math.floor(Math.random() * options.length)];
  }

  function record(progress, code, id) {
    const ids = progress.captures?.[code] ?? [];
    return {
      captures: {...progress.captures, [code]: [...new Set([...ids, id])]},
      lastCaptured: {...progress.lastCaptured, [code]: id},
    };
  }

  function totals(stages, regions = PREF_QUIZ_STAGES) {
    const prefectures = {};
    const regional = {};
    const all = new Set();
    for (const {key, map} of regions) {
      const group = new Set();
      for (const {code} of map.prefectures) {
        const caught = new Set(stages[key]?.captures?.[code] ?? []);
        prefectures[code] = caught.size;
        for (const id of caught) {
          group.add(id);
          all.add(id);
        }
      }
      regional[key] = group.size;
    }
    return {prefectures, regions: regional, nationwide: all.size};
  }

  return {migrate, choose, record, totals};
})();
