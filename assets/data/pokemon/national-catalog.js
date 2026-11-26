/* Read-only adapter for games that use the national Pokédex's local assets. */
(() => {
  "use strict";
  const root = new URL("../../../pokedex/", document.currentScript.src);
  const sharedImages = new URL("../../images/pokemon/", document.currentScript.src);
  const cache = new Map();

  function read(path) {
    if (!cache.has(path)) {
      const promise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        const fail = () => finish(() => reject(new Error(`${path} をよみこめませんでした。`)));
        const timer = setTimeout(fail, 10000);
        function finish(callback) {
          clearTimeout(timer);
          script.remove();
          callback();
        }
        script.onload = () => {
          if (script.pokedexData === undefined) fail();
          else finish(() => resolve(script.pokedexData));
        };
        script.onerror = fail;
        script.src = new URL(path, root);
        document.head.append(script);
      }).catch(error => {
        cache.delete(path);
        throw error;
      });
      cache.set(path, promise);
    }
    return cache.get(path);
  }

  async function load() {
    const [data, catalog, manifest] = await Promise.all([
      read("data/pokemon.js"), read("data/games.js"), read("images/manifest.js").catch(() => ({})),
    ]);
    const games = new Map(catalog.games.map(game => [game.id, game]));
    const manual = () => read("data/availability/verified.js");
    const confirmedStatuses = new Set(["catch", "obtain", "trade", "transfer", "dlc", "event", "present", "unavailable"]);
    const availability = new Map();
    const entries = data.pokemon.flatMap(species => [null, ...species.forms].map(form => {
      const key = form ? `form-${form.id}` : String(species.id).padStart(3, "0");
      const name = !form ? species.name : form.name.includes(species.name)
        ? form.name : `${species.name}（${form.name}）`;
      const imageURLs = size => [
        ...(manifest[key] ? [new URL(`images/${size}/${key}.webp`, root).href] : []),
        ...(!form ? [new URL(`${key}.png`, sharedImages).href] : []),
      ];
      return {key, number: species.id, pokemonId: form?.pokemonId ?? species.pokemonId, name,
        generation: form?.generation ?? species.generation, kind: form?.kind ?? "standard",
        types: form?.types ?? species.types, imageURLs};
    }));

    async function loadConfirmed(id) {
      const game = games.get(id);
      if (!game) return new Set();
      const edition = game.sameContentAs ?? id;
      const tables = [(await manual())[id] ?? {}];
      if (catalog.encounterFiles.includes(edition)) {
        tables.push(await read(`data/availability/${edition}.js`));
      }
      for (const lookup of new Set([edition, id])) {
        if (catalog.additionalEncounterFiles?.includes(lookup)) {
          tables.push(await read(`data/availability/extra/${lookup}.js`));
        }
      }
      const confirmed = new Set();
      for (const table of tables) {
        for (const records of Object.values(table)) {
          for (const record of records) {
            if (confirmedStatuses.has(record.status) && record.pokemonId) confirmed.add(record.pokemonId);
          }
        }
      }
      for (const child of games.values()) {
        if (child.dlc === id) {
          for (const pokemonId of await confirmedForms(child.id)) confirmed.add(pokemonId);
        }
      }
      return confirmed;
    }

    function confirmedForms(id) {
      if (!availability.has(id)) {
        availability.set(id, loadConfirmed(id).catch(error => {
          availability.delete(id);
          throw error;
        }));
      }
      return availability.get(id);
    }

    return {entries, games: catalog.games, platforms: catalog.platforms, typeNames: data.typeNames, confirmedForms};
  }

  window.NationalPokemonCatalog = {load};
})();
