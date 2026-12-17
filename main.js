'use strict';
const node = selector => document.querySelector(selector);
const menu = node('.menu');
const nav = node('#main-nav');
const setMenu = open => {
  nav.classList.toggle('active', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
};
menu.addEventListener('click', () => setMenu(!nav.classList.contains('active')));
nav.addEventListener('click', () => setMenu(false));
document.addEventListener('click', e => {
  if (!menu.contains(e.target) && !nav.contains(e.target)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('active')) { setMenu(false); menu.focus(); }
});
document.addEventListener('focusin', e => {
  if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false);
});
const menuQuery = window.matchMedia('(max-width:1050px)');
menuQuery.addEventListener('change', () => setMenu(false));
const anchors = [...nav.querySelectorAll('a')];
const sections = anchors.map(a => document.querySelector(a.hash));
const bar = node('.topbar');
function markCurrent() {
  let index = 0;
  const ref = bar.offsetHeight + Math.min(170, window.innerHeight * 0.27);
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= ref) index = i; });
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) index = sections.length - 1;
  anchors.forEach((a, i) => {
    if (i === index) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
}
let frame = 0;
function scheduleMark() {
  if (frame) return;
  frame = requestAnimationFrame(() => { markCurrent(); frame = 0; });
}
window.addEventListener('scroll', scheduleMark, {passive:true});
window.addEventListener('resize', scheduleMark);
window.addEventListener('load', markCurrent);
document.querySelectorAll('details').forEach(detail => detail.addEventListener('toggle', scheduleMark));
const background = node('#background');
node('#background-open').addEventListener('click', () => { background.showModal(); background.scrollTop = 0; });
background.addEventListener('click', e => { if (e.target === background) background.close(); });
const copyStatus = node('#copy-status');
let copyTimer;
node('#copy-email').addEventListener('click', async () => {
  const address = node('.address .email');
  try {
    await navigator.clipboard.writeText(address.textContent.trim());
    copyStatus.textContent = 'Copied';
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(address);
    selection.removeAllRanges();
    selection.addRange(range);
    copyStatus.textContent = 'Email selected. Use Copy to save it.';
  }
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => copyStatus.textContent = '', 4500);
});

const papers = node('#papers');
const q = node('#query');
const year = node('#year');
const pages = node('#pages');
const clear = node('#reset');
const size = 5;
const narrow = window.matchMedia('(max-width:610px)');
function queryHint() { q.placeholder = narrow.matches ? 'Search papers' : 'Search by title, author, journal or DOI'; }
narrow.addEventListener('change', queryHint);
queryHint();
const normalize = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g,' ').trim();
const catalogue = [...publications].sort((a,b) => b.year - a.year || a.id - b.id)
  .map(p => ({...p, search:normalize([p.title,p.authors,p.journal,p.doi,p.year].join(' '))}));
const el = (tag, cls, value) => {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (value) item.textContent = value;
  return item;
};
function link(url, label, name) {
  const a = el('a', '', label);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  if (name) a.setAttribute('aria-label', name);
  return a;
}
function article(p) {
  const container = el('article','paper');
  const url = 'https://doi.org/' + p.doi;
  const body = el('div','paper-text');
  const h = el('h3');
  h.append(link(url, p.title));
  const authors = el('p', 'authors');
  p.authors.split(/(Fissha, Y\.)/g).forEach(part => {
    authors.append(part === 'Fissha, Y.' ? el('strong','',part) : document.createTextNode(part));
  });
  body.append(h, authors, el('p','journal',p.journal));
  const actions = el('div','pub-actions');
  const doi = link(url,'Paper','Read paper — ' + p.title);
  doi.title = 'DOI ' + p.doi;
  const scholar = link('https://scholar.google.com/scholar?q=' + encodeURIComponent(p.doi), 'Scholar', 'Find on Google Scholar — ' + p.title);
  actions.append(doi,scholar);
  container.append(el('time','',p.year),body,actions);
  return container;
}
function pageLink(label, target, current, total) {
  const button = el('button','',label.toString());
  button.type = 'button';
  button.disabled = target < 1 || target > total;
  button.setAttribute('aria-label', typeof label === 'number' ? 'Publication page ' + label : label + ' page of publications');
  if (current === target) button.setAttribute('aria-current', 'page');
  button.addEventListener('click', () => {
    if (target === current) return;
    render(target);
    const head = node('#publications h2');
    head.tabIndex = -1;
    head.focus({preventScroll:true});
    node('#publications').scrollIntoView({block:'start'});
  });
  pages.append(button);
}
function render(page = 1) {
  const words = normalize(q.value.replace(/https?:\/\/(?:dx\.)?doi\.org\//gi,'')).split(' ').filter(Boolean);
  const results = catalogue.filter(p => (!year.value || p.year === year.value) && words.every(w => p.search.includes(w)));
  const start = (page - 1) * size;
  const total = Math.ceil(results.length / size);
  clear.hidden = !q.value && !year.value;
  papers.replaceChildren(...results.slice(start, start + size).map(article));
  node('#count').textContent = results.length ?
    'Showing ' + (start+1) + '–' + Math.min(results.length, start+size) + ' of ' + results.length + (results.length === 1 ? ' publication' : ' publications') : 'No publications found';
  if (!results.length) papers.append(el('p','no-result','Try a different keyword or clear the year filter.'));
  pages.replaceChildren();
  pages.hidden = total < 2;
  if (total < 2) return;
  pageLink('Previous',page - 1,page,total);
  const first = Math.max(1,Math.min(page - 1, total - 2));
  for (let i = first; i <= Math.min(first+2, total); i++) pageLink(i,i,page,total);
  pageLink('Next',page+1,page,total);
}
q.addEventListener('input',() => render());
year.addEventListener('change',() => render());
node('.search-form').addEventListener('submit', e => {e.preventDefault(); render();});
clear.addEventListener('click',() => {q.value = ''; year.value = ''; render(); q.focus();});
render();
markCurrent();

const cvDialog = node('#cv-access');
for (const trigger of document.querySelectorAll('[data-open-cv]')) {
  trigger.addEventListener('click', event => {
    if (!cvDialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setMenu(false);
    cvDialog.showModal();
    cvDialog.scrollTop = 0;
  });
}
cvDialog.addEventListener('click', event => {
  if (event.target === cvDialog) cvDialog.close();
});
