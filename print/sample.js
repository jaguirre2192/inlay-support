// This example lives only in memory. It has no link, storage key or exportable design.
export function sampleAtlas(defaults) {
  const name = 'Marisol';
  const ids = ['AR','AU','BR','CA','ES','FR','IN','IT','JP','MA','MX','PE','US','ZA'];
  return {
    snapshot: {people: [{name, ids, source: 'own'}]},
    config: {
      ...structuredClone(defaults), names: [name], country: 'IT',
      dedication: 'For all the roads we took home.'
    }
  };
}

export function editSamplePlaces(state, catalog, onChange) {
  const select = document.getElementById('sample-place');
  const toggle = document.getElementById('sample-toggle');
  const ids = state.snapshot.people[0].ids;
  const names = new Map(catalog.countries.map(row => [row.id, row.name]));
  const country = document.getElementById('country');
  for (const option of country.options) select.add(option.cloneNode(true));
  select.value = 'IT';

  function syncToggle() {
    toggle.textContent = ids.includes(select.value) ? 'Remove from map' : 'Add to map';
  }
  select.addEventListener('change', syncToggle);
  toggle.addEventListener('click', () => {
    const id = select.value;
    const index = ids.indexOf(id);
    if (index < 0) ids.push(id);
    else ids.splice(index, 1);
    const option = country.options[select.selectedIndex];
    const label = option.textContent.replace(/ · in this atlas$/, '');
    option.textContent = label + (index < 0 ? ' · in this atlas' : '');
    select.options[select.selectedIndex].textContent = option.textContent;
    syncToggle();
    document.getElementById('sample-feedback').textContent =
      names.get(id) + (index < 0 ? ' added to the map.' : ' removed from the map.');
    onChange();
  });
  syncToggle();
}
