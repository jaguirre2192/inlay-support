import { h } from 'preact';
import htm from 'htm';
import { language, t, tracking, upper } from './i18n.js';
import { MilestoneBanner, Seal } from './milestones.js';
import { Continent } from './continent.js';

const html = htm.bind(h);
export { GROUPS, groupTitle, Legend };
const GROUPS = ['europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania'];
const GROUP_TITLE = { europe: 'Europe', asia: 'Asia', africa: 'Africa', 'north-america': 'North America', 'south-america': 'South America', oceania: 'Oceania' };
const groupTitle = (g) => t(GROUP_TITLE[g] ?? g);

function Legend({ children, color, class: cls = '' }) {
  return html`<span class=${'legend ' + cls} style=${{ color, letterSpacing: tracking() }}>${typeof children === 'string' ? upper(children) : children}</span>`;
}

const formatDate = (d) => {
  const [y, m] = d.split('-').map(Number);
  return m ? new Intl.DateTimeFormat(language(), { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1)) : String(y);
};

// ---- the place panel -------------------------------------------------------------------------
/** What a country's subregions are called, lowercase plural (PlaceNames.kind in the app). */
const KINDS = ['states', 'provinces', 'prefectures', 'voivodeships', 'autonomous communities', 'divisions', 'island groups', 'areas', 'countries'];
export const kindWord = (kind) => t(KINDS.includes(kind) ? kind : 'regions');

export function Panel({ ref_, world, atlas, area, selected, region, name, regionName, visited, wanted, counts, banner, onDismissBanner,
                 onWorld, onGroup, onChoose, onCountry, onRegions, onMark, onUnmark, onWant, onDate, onInfo,
                 milestone, onMilestone, onDismissMilestone }) {
  const row = selected ? world.rows.get(selected) : null;
  const regionRow = region ? world.regions.rows.get(region) : null;
  const target = regionRow && regionRow.markable !== false ? region : row?.id;
  const isVisited = target && visited.has(target), isWanted = row && !regionRow && wanted.has(row.id);
  const date = target && atlas.visits[target]?.date;
  const share = Math.round(counts.countries / world.countryCount * 100);
  const markable = row ? (world.regions.byCountry.get(row.id) ?? []).filter((r) => r.markable !== false) : [];
  let title, legend;
  if (regionRow) {
    title = regionName(region);
    const parts = [name(row.id)];
    if (regionRow.markable !== false) parts.push(isVisited ? (date ? t('Visited %@', formatDate(date)) : t('Visited')) : t('Not yet visited'));
    legend = parts.join(' · ');
  } else if (row) {
    title = name(row.id);
    const parts = [row.kind === 'territory' ? t('Territory') : groupTitle(row.group)];
    if (isVisited) parts.push(date ? t('Visited %@', formatDate(date)) : t('Visited'));
    else if (isWanted) parts.push(t('On your Want to go list'));
    else parts.push(t('Not yet visited'));
    legend = parts.join(' · ');
  } else if (area.kind === 'group') {
    title = groupTitle(area.id);
    legend = t('%@ · %lld destinations', groupTitle(area.id), world.byGroup[area.id].length);
  } else {
    title = t('All places');
    legend = t('%lld of %lld countries · %@ of the world', counts.countries, world.countryCount, `${share}%`);
  }
  const earned = milestone?.notice && (!banner || milestone.notice === banner.visit);
  const regionsDone = markable.filter((r) => visited.has(r.id)).length;
  return html`
    <div class="dock-stack">
      ${milestone && !earned && html`<${MilestoneBanner} milestone=${milestone} onDismiss=${onDismissMilestone} onOpen=${onMilestone} />`}
      ${(banner || earned) && html`<div class="banner glass" role="status" aria-live="polite">
        ${earned ? html`
          <button class="visit-seal" onClick=${onMilestone}>
            <${Seal} symbol=${milestone.symbol} size=${40} done=${1} total=${1} still />
            <span class="visit-words"><${Legend} color="var(--sage)">${t('Milestone collected')}<//>
              <b>${milestone.title}</b></span>
          </button>` : html`
          <div class="visit-note">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>
            <span>${banner.text}</span>
          </div>`}
        ${banner?.undo && html`<button class="link" onClick=${() => { banner.undo(); onDismissBanner(); }}>${t('Undo')}</button>`}
        <button class="x" onClick=${() => { if (earned) onDismissMilestone(); onDismissBanner(); }}
          aria-label=${earned ? t('Dismiss milestone') : t('Dismiss visit update')}>×</button>
      </div>`}
      <section class="panel glass" ref=${ref_} aria-live="polite">
      <div class="title-row">
        <button class="crumb" onClick=${onWorld}><${Legend} color=${area.kind === 'world' && !row ? 'var(--ink)' : 'var(--sage)'}>${t('World')}<//></button>
        <span class="slash" aria-hidden="true">/</span>
        ${regionRow && html`<button class="crumb" onClick=${onCountry}><${Legend} color="var(--sage)">${name(row.id)}<//></button>
          <span class="slash" aria-hidden="true">/</span>`}
        <button class="place-title" onClick=${regionRow ? onRegions : onChoose} aria-label=${t('Choose destination')}>
          <span key=${title}>${title}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg>
        </button>
        ${row && !regionRow && markable.length > 0 && html`<span class="spacer"></span>
          <button class="chip" onClick=${onRegions}><${Legend} color="var(--paper)">${kindWord(world.regions.kinds[row.id])}<//>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></button>`}
      </div>
      <${Legend} class="status">${legend}<//>
      ${row ? html`
        <div class="actions">
          ${regionRow && regionRow.markable === false ? null : isVisited ? html`
            <button class="outline" onClick=${() => onDate(target)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4"/></svg>
              ${date ? formatDate(date) : t('Add date')}
            </button>
            <button class="outline round" onClick=${() => onInfo(target)} aria-label=${t('About %@', title)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg></button>
            <span class="spacer"></span>
            <button class="quiet" onClick=${() => onUnmark(target)}>${t('Unmark')}</button>
          ` : html`
            <button class="ink" onClick=${() => onMark(target)}>${t('Mark as visited')}</button>
            <button class="outline round" onClick=${() => onInfo(target)} aria-label=${t('About %@', title)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/></svg></button>
            ${!regionRow && html`<button class=${'outline round' + (isWanted ? ' on' : '')} onClick=${() => onWant(row.id)} aria-label=${t('Want to go')} aria-pressed=${isWanted}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-3.5L7 20z"/></svg>
            </button>`}
          `}
        </div>
        ${!regionRow && markable.length > 0 && html`<button class="regions-row" onClick=${onRegions}>
          <${Legend}>${kindWord(world.regions.kinds[row.id])}<//>
          <span class="bar"><i style=${{ width: regionsDone / markable.length * 100 + '%' }}></i></span>
          <span class="num">${t('%lld of %lld', regionsDone, markable.length)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 7 5 5-5 5"/></svg>
        </button>`}` : html`
        <div class="tiles">
          ${(area.kind === 'group' ? [area.id] : GROUPS).map((g) => {
            const ids = world.byGroup[g].filter((id) => world.rows.get(id).kind === 'country');
            const done = ids.filter((id) => visited.has(id)).length;
            return html`<button class="tile" key=${g} onClick=${() => onGroup(g)}>
              <${Continent} world=${world} group=${g} visited=${visited} />
              <span class="tile-name">${groupTitle(g)}</span>
              <span class="tile-foot"><span class="bar"><i style=${{ width: done / ids.length * 100 + '%' }}></i></span><span class="num">${done}/${ids.length}</span></span>
            </button>`;
          })}
        </div>`}
      </section>
    </div>`;
}
