// Shared markup for facts. Used in the browser and by scripts/build-science.mjs.
import { html } from './util.js';
import { TOPICS, EVIDENCE } from '../content/facts.js';

export const vizBlock = (viz) => (viz ? html`<figure class="fv" data-viz>
  <figcaption>${viz.caption}</figcaption>
  ${viz.rows.map(([name, pct, value], i) => html`<div class="fv-row" style="--v:${pct}%;--i:${i}"><span>${name}</span><span class="fv-track"><i></i></span><b>${value}</b></div>`)}
</figure>` : '');

export const sourceLine = (f) => html`<p class="fact-source">${f.source.cite}. <a href="https://doi.org/${f.source.doi}" target="_blank" rel="noopener">Read the study</a></p>`;

const watch = (f) => (f.video ? html`<button class="link-btn fact-watch" type="button" data-play="${f.video}" data-short="1">Watch my short on this</button>` : '');

// Homepage: one fact, large.
export const factSlide = (f) => html`<div class="fact-main">
    <p class="fact-big"><span>${f.big}</span> <small>${f.unit}</small></p>
    <h3>${f.claim}</h3>
  </div>
  <div class="fact-side">
    <p>${f.detail}</p>
    ${vizBlock(f.viz)}
    <p class="fact-do"><b>Do this:</b> ${f.action}</p>
    <p class="fact-who"><b>${EVIDENCE[f.evidence].label}.</b> ${f.who}.</p>
    ${sourceLine(f)}${watch(f)}
  </div>`;

// Science page: one row per fact.
export const factRow = (f) => html`<article class="fact-row" id="${f.id}" data-topic="${f.topic}">
  <p class="fact-big"><span>${f.big}</span> <small>${f.unit}</small></p>
  <div class="fact-text">
    <h2>${f.claim}</h2>
    <p>${f.detail}</p>
    <p class="fact-do"><b>Do this:</b> ${f.action}</p>
  </div>
  <div class="fact-proof">
    ${vizBlock(f.viz)}
    <p class="fact-who"><span class="ev ev-${f.evidence}">${EVIDENCE[f.evidence].label}</span> ${f.who}.</p>
    ${sourceLine(f)}${watch(f)}
  </div>
</article>`;

export const topicLabel = (t) => TOPICS[t] || t;
