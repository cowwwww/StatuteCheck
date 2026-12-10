const get = id => document.getElementById(id);
const from = get('from'), to = get('to'), topic = get('topic');
function options(select, entries, preferred) {
  select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
  if (entries.some(([value]) => value === preferred)) select.value = preferred;
}
async function initialise() {
  const response = await fetch('results/transfer.json');
  if (!response.ok) throw new Error('Comparison file unavailable');
  const {states, trials} = await response.json();
  const statesList = states.map(state => [state, state]);
  options(from, statesList, 'NSW');
  function configure() {
    const available = trials.filter(row => row.from === from.value);
    const subjects = new Map(available.map(row => [row.model, row.subject]));
    options(topic, [...subjects], topic.value || '25');
    options(to, statesList.filter(([v]) => v !== from.value), to.value || 'SA');
    show();
  }
  function show() {
    const row = trials.find(r => r.from === from.value && r.to === to.value && r.model === topic.value);
    const start = row.from + ' section ' + row.number + ' covers ' + row.subject.toLowerCase() + '. ';
    const at = row.to + ' section ' + row.number;
    const status = row.match ? at + ' has the same subject.' : row.active
      ? at + ' has a different subject.' : at + ' has no active entry in the indexed edition.';
    const counterpart = row.match ? '' : row.counterpart
      ? ' The corresponding subject is at section ' + row.counterpart + '.'
      : ' The crosswalk has no dedicated counterpart in this edition.';
    get('comparison').textContent = start + status + counterpart;
    const urls = [[row.originUrl, row.from + ' source'], [row.checkedUrl, row.to + ' destination']];
    if (row.counterpartUrl && !row.match) urls.push([row.counterpartUrl, row.to + ' counterpart']);
    get('evidence').replaceChildren(...urls.map(([url, label]) => {
      const a = document.createElement('a');
      a.href = url;
      a.textContent = label;
      return a;
    }));
  }
  from.addEventListener('change', configure);
  to.addEventListener('change', show);
  topic.addEventListener('change', show);
  configure();
}
initialise().catch(() => {
  get('comparison').textContent = 'The comparisons could not be loaded. Use the data links in Figure 1.';
});
