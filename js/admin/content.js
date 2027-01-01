import { route, go, refreshCounts, statusTag, q, supa } from './shell.js';
import { $, $$, html, raw, setHTML, fmtNum, timeAgo, label, LABELS, toast, confirmDialog, numOrNull, intOrNull, slugify, safeUrl } from '../lib/util.js';
import { openModal } from '../lib/portal.js';
import { publicFileUrl } from '../lib/rest.js';
import { signedUrl, signedUrls, shrinkImage } from '../lib/supabase.js';
import { icon } from '../lib/icons.js';
import { recipeArt } from '../lib/render.js';
import { mergedExercises, builtInText, searchExercises, videoId } from '../lib/exercises.js';
import { MUSCLES } from '../content/muscles.js';

async function uploadPublic(bucket, original, prefix) {
  if (!original) return null;
  // Public photos are always redrawn: smaller, and without the GPS position phones hide inside them.
  const file = await shrinkImage(original, 1800, 0.86, true);
  if (file === original) throw new Error('This photo could not be read. Open it on your phone, take a screenshot of it, and add the screenshot.');
  if (file.size > 5e6) throw new Error('This photo is too large even after shrinking. Crop it and try again.');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await supa.storage.from(bucket).upload(path, file, { contentType: file.type, cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return path;
}
const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
const checks = (name, options, selected) => html`<div class="choices">${Object.entries(options).map(([k, v]) => html`<label class="choice"><input type="checkbox" name="${name}" value="${k}" ${selected.includes(k) ? raw('checked') : ''}><span>${v}</span></label>`)}</div>`;
const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => i.value);

// ------------------------------------------------------------------ Recipes
route('recipes', async (view) => {
  const rows = await q(supa.from('recipes').select('*').order('sort_order').order('title'));
  setHTML(view, html`
    <div class="page-intro"><div><h2>Recipes</h2><p>${rows.filter((r) => r.is_published).length} published in the Nutrition Hub.</p></div><button class="btn btn-primary btn-sm" type="button" data-new>New recipe</button></div>
    <div class="notice" style="margin-bottom:16px"><span>New and edited recipes show on the site straight away. Search engines see new recipes after the next site rebuild (<code>node scripts/build-recipe-pages.mjs</code>).</span></div>
    <div class="table-wrap"><table class="table cards-sm"><thead><tr><th>Recipe</th><th class="num">kcal</th><th class="num">Protein</th><th>Categories</th><th>Status</th><th></th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><td><b>${r.title}</b><div class="small muted">/nutrition/recipes/${r.slug}</div></td><td class="num" data-l="kcal">${fmtNum(r.calories)}</td><td class="num" data-l="Protein">${fmtNum(r.protein_g)} g</td><td class="small">${r.categories.map((c) => label('category', c)).join(', ')}</td><td>${statusTag(r.is_published ? 'published' : 'draft', r.is_published ? 'Published' : 'Hidden')}</td><td><button class="btn btn-quiet btn-sm" type="button" data-edit="${r.id}">Edit</button></td></tr>`)}</tbody></table></div>`);
  $('[data-new]').addEventListener('click', () => recipeModal({}));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => recipeModal(rows.find((r) => r.id === b.dataset.edit))));
});

function recipeModal(r) {
  const isEdit = !!r.id;
  openModal({
    title: isEdit ? `Edit ${r.title}` : 'New recipe', wide: true, danger: isEdit ? 'Delete' : null,
    body: html`
      <div class="form-row"><div class="field"><label for="r-t">Title</label><input class="input" id="r-t" name="title" value="${r.title || ''}" required maxlength="120"></div>
        <div class="field"><label for="r-s">URL slug</label><input class="input" id="r-s" name="slug" value="${r.slug || ''}" placeholder="auto from title" pattern="[a-z0-9-]+"></div></div>
      <div class="field"><label for="r-sum">Summary</label><textarea class="input" id="r-sum" name="summary" maxlength="500" style="min-height:70px">${r.summary || ''}</textarea></div>
      <div class="form-row">
        ${[['servings', 'Servings', 1], ['prep_minutes', 'Prep (min)', 0], ['cook_minutes', 'Cook (min)', 0], ['calories', 'kcal / serving', 0], ['protein_g', 'Protein g', 0], ['carbs_g', 'Carbs g', 0], ['fat_g', 'Fat g', 0], ['fiber_g', 'Fibre g', 0]].map(([k, l, min]) => html`<div class="field"><label for="r-${k}">${l}</label><input class="input" id="r-${k}" name="${k}" type="number" step="any" min="${min}" value="${r[k] ?? (k === 'servings' ? 1 : '')}"></div>`)}
      </div>
      <div class="field"><label for="r-ing">Ingredients, one per line</label><textarea class="input" id="r-ing" name="ingredients" style="min-height:140px">${(r.ingredients || []).map((i) => i.item).join('\n')}</textarea></div>
      <div class="field"><label for="r-steps">Method, one step per line</label><textarea class="input" id="r-steps" name="steps" style="min-height:140px">${(r.steps || []).join('\n')}</textarea></div>
      <div class="field"><label for="r-tips">Tip</label><input class="input" id="r-tips" name="tips" value="${r.tips || ''}" maxlength="2000"></div>
      <fieldset><legend>Categories</legend>${checks('categories', LABELS.category, r.categories || [])}</fieldset>
      <fieldset><legend>Diet tags</legend>${checks('diet_tags', { vegetarian: 'Vegetarian', eggetarian: 'Eggetarian', vegan: 'Vegan', jain: 'Jain', gluten_free: 'Gluten-free' }, r.diet_tags || [])}</fieldset>
      <div class="field"><label for="r-img">Photo ${r.image_url ? '(replace)' : '(optional; a generated graphic is used without one)'}</label><input class="input" id="r-img" name="image" type="file" accept="image/jpeg,image/png,image/webp"></div>
      <div class="form-row"><label class="check"><input type="checkbox" name="is_published" ${r.is_published !== false ? raw('checked') : ''}> Published</label>
        <div class="field"><label for="r-so">Sort order</label><input class="input" id="r-so" name="sort_order" type="number" value="${r.sort_order ?? 100}"></div></div>
      <p class="hint">Work out macros from weighed ingredients and standard food tables. Visitors see "estimate" next to the numbers.</p>`,
    onSubmit: async (f) => {
      const e = f.elements;
      const row = {
        title: e.title.value.trim(), slug: (e.slug.value.trim() || slugify(e.title.value)), summary: e.summary.value.trim() || null,
        servings: intOrNull(e.servings.value) || 1, prep_minutes: intOrNull(e.prep_minutes.value), cook_minutes: intOrNull(e.cook_minutes.value),
        calories: intOrNull(e.calories.value), protein_g: numOrNull(e.protein_g.value), carbs_g: numOrNull(e.carbs_g.value), fat_g: numOrNull(e.fat_g.value), fiber_g: numOrNull(e.fiber_g.value),
        ingredients: lines(e.ingredients.value).map((item) => ({ item, grams: null })), steps: lines(e.steps.value), tips: e.tips.value.trim() || null,
        categories: checked(f, 'categories'), diet_tags: checked(f, 'diet_tags'), is_published: e.is_published.checked, sort_order: intOrNull(e.sort_order.value) ?? 100,
      };
      if (!row.title || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(row.slug)) throw new Error('Add a title (and a slug of lowercase letters, numbers and dashes).');
      if (!row.ingredients.length || !row.steps.length) throw new Error('Add ingredients and method steps.');
      if (row.calories == null || row.protein_g == null) throw new Error('Add calories and protein per serving.');
      const img = await uploadPublic('site-media', e.image.files[0], 'recipes');
      if (img) row.image_url = img;
      if (isEdit) await q(supa.from('recipes').update(row).eq('id', r.id)); else await q(supa.from('recipes').insert(row));
      toast('Recipe saved'); go('recipes');
    },
  });
  $('[data-danger]')?.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: `Delete ${r.title}?`, body: 'It is removed from the site. To hide it temporarily, untick Published instead.' }))) return;
    await q(supa.from('recipes').delete().eq('id', r.id)); document.querySelector('dialog.modal')?.remove(); toast('Deleted'); go('recipes');
  });
  void recipeArt;
}

// ---------------------------------------------------------------- Exercises
let xFind = '';
route('exercises', async (view) => {
  const db = await q(supa.from('exercises').select('*')); const ids = Object.fromEntries(db.map((r) => [r.slug, r.id]));
  const hidden = db.filter((r) => r.is_published === false); const rows = await mergedExercises(db);
  const line = (x) => html`<div class="row" data-slug="${x.slug}"><button class="row-open grow" type="button" data-edit="${x.slug}"><b>${x.name}</b><span>${MUSCLES[x.muscle]?.name || label('muscle', x.muscle_group)}, ${label('equipment', x.equipment).toLowerCase()}${x.edited ? html`, <i>${x.own ? 'added by you' : 'edited by you'}${x.is_published === false ? ', hidden' : ''}</i>` : ''}</span></button>${x.video_url ? html`<a class="btn btn-quiet btn-sm" href="${safeUrl(x.video_url)}" target="_blank" rel="noopener">Watch<span class="sr-only"> ${x.name}</span></a>` : html`<span class="small muted">No video</span>`}</div>`;
  setHTML(view, html`
    <div class="page-intro"><div><h2>Exercise library</h2><p>${rows.length} exercises, ${rows.filter((x) => x.video_url).length} with a video${hidden.length ? `, ${hidden.length} hidden` : ''}. <a href="/workouts/" target="_blank">See it as a visitor</a></p></div><button class="btn btn-primary btn-sm" type="button" data-new>New exercise</button></div>
    <div class="notice" style="margin-bottom:16px"><span>Swap any video for your own: tap Edit and paste your YouTube link (unlisted is fine). It changes in the public library and in the plan list clients see. Animated plan pages keep the video they were made with.</span></div>
    <input class="input" type="search" placeholder="Search exercises" aria-label="Search exercises" data-find style="margin-bottom:14px">
    <p class="small muted">Tap an exercise to edit it.</p><section class="panel"><div class="rows" data-xlist>${rows.map(line)}</div><p class="muted" data-none hidden>Nothing matches. Try a muscle, or tap New exercise.</p></section>`);
  const box = $('[data-find]'); const find = () => { xFind = box.value; const ok = new Set(searchExercises(rows, xFind).map((x) => x.slug)); let n = 0; $$('[data-slug]', view).forEach((r) => { r.hidden = !ok.has(r.dataset.slug); n += !r.hidden; }); $('[data-none]', view).hidden = n > 0; };
  box.value = xFind; box.addEventListener('input', find); if (xFind) find();
  $('[data-new]').addEventListener('click', () => exerciseModal({ rows }));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', async () => {
    const x = rows.find((r) => r.slug === b.dataset.edit);
    try { exerciseModal(x.edited ? { ...x, builtin: !x.own } : { ...x, ...(await builtInText(x)), id: ids[x.slug], builtin: true }); } catch (err) { toast(err.message, 'error'); }
  }));
});

function exerciseModal(x) {
  const isEdit = !!x.slug; const saved = !!x.id;
  const sel = (name, opts, cur) => html`<select class="input" name="${name}" id="x-${name}">${Object.entries(opts).map(([k, v]) => html`<option value="${k}" ${k === cur ? raw('selected') : ''}>${v}</option>`)}</select>`;
  openModal({
    title: isEdit ? `Edit ${x.name}` : 'New exercise', wide: true, danger: !saved ? null : x.builtin ? (x.edited ? 'Undo my changes' : null) : 'Delete',
    body: html`<div class="form-row"><div class="field"><label for="x-n">Name</label><input class="input" id="x-n" name="name" value="${x.name || ''}" required maxlength="80"></div>
        <div class="field"><label for="x-video_url">Demo video URL</label><input class="input" id="x-video_url" name="video_url" type="url" value="${x.video_url || ''}" placeholder="https://youtu.be/..."></div></div>
      <div class="form-row"><div class="field"><label for="x-target_muscle">Muscle page</label>${sel('target_muscle', Object.fromEntries(Object.entries(MUSCLES).map(([k, m]) => [k, m.name])), x.muscle || 'chest')}</div>
        <div class="field"><label for="x-equipment">Equipment</label>${sel('equipment', LABELS.equipment, x.equipment || 'bodyweight')}</div>
        <div class="field"><label for="x-level">Level</label>${sel('level', LABELS.experience, x.level || 'beginner')}</div></div>
      <div class="field"><label for="x-s">Summary</label><input class="input" id="x-s" name="summary" value="${x.summary || ''}" maxlength="300"></div>
      <div class="field"><label for="x-st">Steps, one per line</label><textarea class="input" id="x-st" name="steps">${(x.steps || []).join('\n')}</textarea></div>
      <div class="form-row"><div class="field"><label for="x-c">Cues, one per line</label><textarea class="input" id="x-c" name="cues">${(x.cues || []).join('\n')}</textarea></div>
        <div class="field"><label for="x-m">Common mistakes, one per line</label><textarea class="input" id="x-m" name="mistakes">${(x.mistakes || []).join('\n')}</textarea></div></div>
      <div class="field"><label for="x-sub">Substitutions, comma separated</label><input class="input" id="x-sub" name="substitutions" value="${(x.substitutions || []).join(', ')}"></div>
      <label class="check" ${x.builtin ? raw('hidden') : ''}><input type="checkbox" name="is_published" ${x.is_published !== false ? raw('checked') : ''}> Published</label>`,
    onSubmit: async (f) => {
      const e = f.elements;
      const row = { name: e.name.value.trim(), slug: x.slug || slugify(e.name.value), video_url: e.video_url.value.trim() || null, muscle_group: MUSCLES[e.target_muscle.value].group, target_muscle: e.target_muscle.value, equipment: e.equipment.value, level: e.level.value, summary: e.summary.value.trim() || null, steps: lines(e.steps.value), cues: lines(e.cues.value), mistakes: lines(e.mistakes.value), substitutions: e.substitutions.value.split(',').map((s) => s.trim()).filter(Boolean), is_published: e.is_published.checked };
      if (!row.name) throw new Error('Add a name.');
      if (row.video_url && !videoId(row.video_url)) throw new Error('Paste a YouTube link, for example https://youtu.be/... or a Shorts link.');
      const same = !isEdit && (x.rows || []).find((r) => r.slug === row.slug || r.name.toLowerCase() === row.name.toLowerCase());
      if (same) throw new Error(`You already have “${same.name}”. Close this and edit that one instead.`);
      if (saved) await q(supa.from('exercises').update(row).eq('id', x.id)); else await q(supa.from('exercises').insert(row));
      toast('Saved'); go('exercises');
    },
  });
  $('[data-danger]')?.addEventListener('click', async () => {
    if (!(await confirmDialog(x.builtin ? { title: `Undo your changes to ${x.name}?`, body: 'The library goes back to the built-in text and video.', confirm: 'Undo my changes' } : { title: `Delete ${x.name}?`, body: 'It is removed from the library. Client plans that mention it keep the name.' }))) return;
    await q(supa.from('exercises').delete().eq('id', x.id)); document.querySelector('dialog.modal')?.remove(); go('exercises');
  });
}

// ---------------------------------------------------------------- Resources
route('resources', async (view) => {
  const rows = await q(supa.from('resources').select('*').order('sort_order'));
  setHTML(view, html`
    <div class="page-intro"><div><h2>Resources and PDFs</h2><p>Public guides and client-only downloads.</p></div><button class="btn btn-primary btn-sm" type="button" data-new>Add resource</button></div>
    <div class="table-wrap"><table class="table cards-sm"><thead><tr><th>Title</th><th>Category</th><th>Who can see it</th><th>Type</th><th></th></tr></thead>
    <tbody>${rows.map((r) => html`<tr><td><b>${r.title}</b><div class="small muted">${r.url || r.file_path}</div></td><td>${label('resourceCat', r.category)}</td><td data-l="For">${r.access === 'clients' ? 'Active clients' : 'Everyone'}${r.is_published ? '' : ' (hidden)'}</td><td>${r.file_path ? 'File' : 'Link'}</td><td><button class="btn btn-quiet btn-sm" type="button" data-edit="${r.id}">Edit</button></td></tr>`)}</tbody></table></div>`);
  $('[data-new]').addEventListener('click', () => resourceModal({}));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => resourceModal(rows.find((r) => r.id === b.dataset.edit))));
});

async function resourceModal(r) {
  const isEdit = !!r.id;
  const fileLink = r.file_path ? await signedUrl('resources', r.file_path) : '';
  openModal({
    title: isEdit ? `Edit ${r.title}` : 'Add resource', danger: isEdit ? 'Delete' : null,
    body: html`<div class="field"><label for="rs-t">Title</label><input class="input" id="rs-t" name="title" value="${r.title || ''}" required maxlength="120"></div>
      <div class="field"><label for="rs-d">Description</label><input class="input" id="rs-d" name="description" value="${r.description || ''}" maxlength="500"></div>
      <div class="form-row"><div class="field"><label for="rs-c">Category</label><select class="input" id="rs-c" name="category">${Object.entries(LABELS.resourceCat).map(([k, v]) => html`<option value="${k}" ${k === r.category ? raw('selected') : ''}>${v}</option>`)}</select></div>
        <div class="field"><label for="rs-a">Who can see it</label><select class="input" id="rs-a" name="access"><option value="public" ${r.access !== 'clients' ? raw('selected') : ''}>Everyone</option><option value="clients" ${r.access === 'clients' ? raw('selected') : ''}>Active clients only</option></select></div></div>
      <div class="field"><label for="rs-u">Link (a page on the site or an external URL)</label><input class="input" id="rs-u" name="url" value="${r.url || ''}" placeholder="/library/... or https://..."></div>
      <div class="field"><label for="rs-f">Or upload a file (PDF, up to 25 MB) ${fileLink ? html`<a class="small" href="${fileLink}" target="_blank">current file</a>` : ''}</label><input class="input" id="rs-f" name="file" type="file" accept="application/pdf,image/*"><p class="hint">Uploaded files are private and served with expiring links, even for public resources.</p></div>
      <div class="form-row"><label class="check"><input type="checkbox" name="is_published" ${r.is_published !== false ? raw('checked') : ''}> Published</label>
        <div class="field"><label for="rs-o">Sort order</label><input class="input" id="rs-o" name="sort_order" type="number" value="${r.sort_order ?? 100}"></div></div>`,
    onSubmit: async (f) => {
      const e = f.elements;
      const row = { title: e.title.value.trim(), slug: r.slug || slugify(e.title.value), description: e.description.value.trim() || null, category: e.category.value, access: e.access.value, url: e.url.value.trim() || null, is_published: e.is_published.checked, sort_order: intOrNull(e.sort_order.value) ?? 100 };
      if (!row.title) throw new Error('Add a title.');
      if (row.url && !safeUrl(row.url)) throw new Error('Links must start with / or https://');
      const file = e.file.files[0];
      if (file) {
        if (file.size > 25e6) throw new Error('File must be under 25 MB.');
        const path = `${row.slug}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, '-').slice(-60)}`;
        const { error } = await supa.storage.from('resources').upload(path, file, { contentType: file.type });
        if (error) throw new Error(error.message);
        row.file_path = path; row.kind = 'pdf';
      } else row.file_path = r.file_path || null;
      if (!row.url && !row.file_path) throw new Error('Add a link or upload a file.');
      if (isEdit) await q(supa.from('resources').update(row).eq('id', r.id)); else await q(supa.from('resources').insert(row));
      toast('Saved'); go('resources');
    },
  });
  $('[data-danger]')?.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: `Delete ${r.title}?`, body: 'The resource and any uploaded file are removed.' }))) return;
    if (r.file_path) await supa.storage.from('resources').remove([r.file_path]);
    await q(supa.from('resources').delete().eq('id', r.id)); document.querySelector('dialog.modal')?.remove(); go('resources');
  });
}

// ---------------------------------------------------------- Transformations
route('transformations', async (view) => {
  const rows = await q(supa.from('transformations').select('*').order('sort_order').order('created_at', { ascending: false }));
  setHTML(view, html`
    <div class="page-intro"><div><h2>Transformations</h2><p>Stories you publish from <a href="#reviews">Reviews</a> appear here. You can also add one by hand.</p></div><button class="btn btn-primary btn-sm" type="button" data-new>Add transformation</button></div>
    ${rows.length ? html`<div class="table-wrap"><table class="table cards-sm"><thead><tr><th>Client</th><th>Goal</th><th>Weeks</th><th>Consent</th><th>Status</th><th></th></tr></thead>
    <tbody>${rows.map((t) => html`<tr><td><b>${t.client_display_name}</b><div class="small muted">${t.headline || ''}</div></td><td>${label('tf', t.goal_category)}</td><td data-l="Weeks">${t.duration_weeks || '-'}</td><td data-l="Consent">${t.consent_confirmed ? 'Confirmed' : html`<span class="tag tag-warn">Missing</span>`}</td><td>${statusTag(t.status, t.status)}</td><td><button class="btn btn-quiet btn-sm" type="button" data-edit="${t.id}">Edit</button></td></tr>`)}</tbody></table></div>`
    : html`<div class="empty"><h3>No transformations yet</h3><p>Send a client your <a href="#reviews">review link</a>. When they add their before and after and agree to share it, publish it from Reviews and it shows up here and on the Results page.</p></div>`}`);
  $('[data-new]').addEventListener('click', () => tfModal({}));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => tfModal(rows.find((r) => r.id === b.dataset.edit))));
});

async function tfModal(t) {
  const isEdit = !!t.id;
  const clients = await q(supa.from('profiles').select('id,full_name').eq('role', 'client').order('full_name'));
  openModal({
    title: isEdit ? `Edit ${t.client_display_name}` : 'Add transformation', wide: true, danger: isEdit ? 'Delete' : null,
    body: html`<div class="form-row"><div class="field"><label for="tf-n">Display name</label><input class="input" id="tf-n" name="client_display_name" value="${t.client_display_name || ''}" required maxlength="60" placeholder="e.g. Rahul S."></div>
        <div class="field"><label for="tf-c">Linked client (optional)</label><select class="input" id="tf-c" name="client_id"><option value="">None</option>${clients.map((c) => html`<option value="${c.id}" ${c.id === t.client_id ? raw('selected') : ''}>${c.full_name || c.id.slice(0, 8)}</option>`)}</select></div></div>
      <div class="field"><label for="tf-h">Headline</label><input class="input" id="tf-h" name="headline" value="${t.headline || ''}" maxlength="120" placeholder="e.g. 9 kg down in 16 weeks while working night shifts"></div>
      <div class="form-row"><div class="field"><label for="tf-g">Category</label><select class="input" id="tf-g" name="goal_category">${Object.entries(LABELS.tf).map(([k, v]) => html`<option value="${k}" ${k === t.goal_category ? raw('selected') : ''}>${v}</option>`)}</select></div>
        <div class="field"><label for="tf-w">Weeks</label><input class="input" id="tf-w" name="duration_weeks" type="number" min="1" max="260" value="${t.duration_weeks ?? ''}"></div>
        <div class="field"><label for="tf-sw">Start kg</label><input class="input" id="tf-sw" name="start_weight_kg" type="number" step="0.1" value="${t.start_weight_kg ?? ''}"></div>
        <div class="field"><label for="tf-ew">End kg</label><input class="input" id="tf-ew" name="end_weight_kg" type="number" step="0.1" value="${t.end_weight_kg ?? ''}"></div></div>
      <div class="field"><label for="tf-goal">Client's goal</label><input class="input" id="tf-goal" name="goal" value="${t.goal || ''}" maxlength="300"></div>
      <div class="field"><label for="tf-s">What we did (achievement summary)</label><textarea class="input" id="tf-s" name="summary" maxlength="3000">${t.summary || ''}</textarea></div>
      <div class="field"><label for="tf-q">Client testimonial, in their words</label><textarea class="input" id="tf-q" name="testimonial" maxlength="2000">${t.testimonial || ''}</textarea></div>
      <div class="form-row"><div class="field"><label for="tf-b">Before photo ${t.before_image_url ? html`<a class="small" href="${publicFileUrl('transformations', t.before_image_url)}" target="_blank">(current)</a>` : ''}</label><input class="input" id="tf-b" name="before" type="file" accept="image/jpeg,image/png,image/webp"></div>
        <div class="field"><label for="tf-a">After photo ${t.after_image_url ? html`<a class="small" href="${publicFileUrl('transformations', t.after_image_url)}" target="_blank">(current)</a>` : ''}</label><input class="input" id="tf-a" name="after" type="file" accept="image/jpeg,image/png,image/webp"></div></div>
      <label class="check"><input type="checkbox" name="consent_confirmed" ${t.consent_confirmed ? raw('checked') : ''}> <span>I have the client's written consent to publish these photos, numbers and words.</span></label>
      <div class="field"><label for="tf-cn">Where the consent is recorded</label><input class="input" id="tf-cn" name="consent_note" value="${t.consent_note || ''}" placeholder="e.g. WhatsApp message, 3 Oct 2026"></div>
      <div class="form-row"><div class="field"><label for="tf-st">Status</label><select class="input" id="tf-st" name="status">${['draft', 'published', 'archived'].map((s) => html`<option value="${s}" ${s === (t.status || 'draft') ? raw('selected') : ''}>${s}</option>`)}</select></div>
        <div class="field"><label for="tf-o">Sort order</label><input class="input" id="tf-o" name="sort_order" type="number" value="${t.sort_order ?? 0}"></div></div>
      <p class="hint">Photos uploaded here are public once published. Crop out faces or anything the client asked to hide before uploading.</p>`,
    onSubmit: async (f) => {
      const e = f.elements;
      const row = { client_display_name: e.client_display_name.value.trim(), client_id: e.client_id.value || null, headline: e.headline.value.trim() || null, goal_category: e.goal_category.value, duration_weeks: intOrNull(e.duration_weeks.value), start_weight_kg: numOrNull(e.start_weight_kg.value), end_weight_kg: numOrNull(e.end_weight_kg.value), goal: e.goal.value.trim() || null, summary: e.summary.value.trim() || null, testimonial: e.testimonial.value.trim() || null, consent_confirmed: e.consent_confirmed.checked, consent_note: e.consent_note.value.trim() || null, status: e.status.value, sort_order: intOrNull(e.sort_order.value) ?? 0 };
      if (!row.client_display_name) throw new Error('Add a display name.');
      if (row.status === 'published' && !row.consent_confirmed) throw new Error('Confirm written consent before publishing.');
      row.slug = t.slug || `${slugify(row.client_display_name)}-${Date.now().toString(36).slice(-4)}`;
      const b = await uploadPublic('transformations', e.before.files[0], row.slug); if (b) row.before_image_url = b;
      const a = await uploadPublic('transformations', e.after.files[0], row.slug); if (a) row.after_image_url = a;
      if (isEdit) await q(supa.from('transformations').update(row).eq('id', t.id)); else await q(supa.from('transformations').insert(row));
      toast(row.status === 'published' ? 'Published' : 'Saved'); go('transformations');
    },
  });
  $('[data-danger]')?.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: 'Delete this transformation?', body: 'The story and its photos are removed from the site.' }))) return;
    const paths = [t.before_image_url, t.after_image_url].filter((p) => p && !/^https?:/.test(p));
    if (paths.length) await supa.storage.from('transformations').remove(paths);
    await q(supa.from('transformations').delete().eq('id', t.id)); document.querySelector('dialog.modal')?.remove(); go('transformations');
  });
}

// ------------------------------------------------------------------ Reviews
const SOURCES = { whatsapp: 'WhatsApp', instagram: 'Instagram', google: 'Google', email: 'Email', in_person: 'In person', other: 'Somewhere else' };
const REVIEW_URL = `${location.origin}/review/`;
const ASK = `Hi! Would you leave a short review of your coaching? You can add your before and after too, and you choose what goes public. It takes two minutes: ${REVIEW_URL}`;
const starText = (n) => (n ? `${'★'.repeat(n)}${'☆'.repeat(5 - n)}` : 'No rating');

// "9 kg down in 16 weeks", from the client's own numbers. The coach can edit it before publishing.
function suggestHeadline(st) {
  const d = st.start_weight_kg && st.end_weight_kg ? Math.round((st.end_weight_kg - st.start_weight_kg) * 10) / 10 : 0;
  if (!d) return '';
  return `${fmtNum(Math.abs(d), 1)} kg ${d < 0 ? 'down' : 'up'}${st.duration_weeks ? ` in ${st.duration_weeks} weeks` : ''}`;
}

// Copies an approved photo from the private bucket to the public one.
async function publishPhoto(key, name, folder) {
  const { data, error } = await supa.storage.from('story-uploads').download(`${key}/${name}.jpg`);
  if (error || !data) return null;
  const path = `${folder}/${name}-${Date.now().toString(36)}.jpg`;
  const up = await supa.storage.from('transformations').upload(path, data, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (up.error) throw new Error(up.error.message);
  return path;
}

route('reviews', async (view, which = 'pending') => {
  const [rows, stories] = await Promise.all([
    q(supa.from('feedback').select('*').order('created_at', { ascending: false }).limit(300)),
    q(supa.from('story_submissions').select('*').order('created_at', { ascending: false }).limit(300)),
  ]);
  const storyOf = Object.fromEntries(stories.map((x) => [x.feedback_id, x]));
  const list = rows.filter((r) => (which === 'all' ? true : r.status === which));
  const paths = list.flatMap((r) => { const st = storyOf[r.id]; return st ? [st.has_before && `${st.upload_key}/before.jpg`, st.has_after && `${st.upload_key}/after.jpg`].filter(Boolean) : []; });
  const urls = await signedUrls('story-uploads', paths);
  const thumb = (st, name) => { if (!st[`has_${name}`]) return ''; const u = urls[`${st.upload_key}/${name}.jpg`]; return u ? html`<a href="${u}" target="_blank" rel="noopener"><img src="${u}" alt="${name === 'before' ? 'Before' : 'After'} photo" loading="lazy"><span>${name === 'before' ? 'Before' : 'After'}</span></a>` : html`<span class="muted small">The ${name} photo did not upload</span>`; };
  setHTML(view, html`
    <div class="page-intro"><div><h2>Reviews and transformations</h2><p>Nothing is public until you publish it, and only when the person agreed.</p></div><button class="btn btn-primary btn-sm" type="button" data-add>Add a review yourself</button></div>
    <section class="panel ask-panel"><div class="grow"><h3>Your review link</h3><p class="small muted">Send this to clients. They rate you, write a few lines and can add before and after photos.</p><code>${REVIEW_URL.replace(/^https?:\/\//, '')}</code></div>
      <div class="cluster"><button class="btn btn-ghost btn-sm" type="button" data-copy>${raw(icon('copy'))} Copy link</button><a class="btn btn-ghost btn-sm" href="https://wa.me/?text=${encodeURIComponent(ASK)}" target="_blank" rel="noopener">${raw(icon('whatsapp'))} Ask on WhatsApp</a></div></section>
    <div class="cluster" style="margin:16px 0">${['pending', 'approved', 'rejected', 'all'].map((x) => html`<a class="btn btn-sm ${which === x ? 'btn-primary' : 'btn-quiet'}" href="#reviews/${x}">${{ pending: 'To check', approved: 'Published', rejected: 'Not published', all: 'All' }[x]} (${x === 'all' ? rows.length : rows.filter((r) => r.status === x).length})</a>`)}</div>
    ${list.length ? html`<div class="stack" style="--stack:12px">${list.map((r) => { const st = storyOf[r.id]; return html`<section class="panel">
      <div class="panel-head"><h3><span class="stars">${starText(r.rating)}</span> <span class="small muted" style="font-weight:500">${r.is_anonymous ? 'Anonymous' : r.name || r.display_name || 'No name'}${r.relationship ? `, ${label('relationship', r.relationship).toLowerCase()}` : ''}${r.source !== 'website' && SOURCES[r.source] ? `, from ${SOURCES[r.source]}` : ''}, ${timeAgo(r.created_at)}</span></h3>
        ${statusTag(r.status, { pending: 'To check', approved: 'Published', rejected: 'Not published' }[r.status])}</div>
      <p class="pre-wrap">${r.feedback}</p>
      ${st ? html`<div class="story-box"><div class="story-pics">${thumb(st, 'before')}${thumb(st, 'after')}</div>
        <div><b>${label('tf', st.goal_category)}${suggestHeadline(st) ? `: ${suggestHeadline(st)}` : ''}</b>
        ${st.goal ? html`<p class="small"><span class="muted">Wanted:</span> ${st.goal}</p>` : ''}${st.what_changed ? html`<p class="small pre-wrap"><span class="muted">What helped:</span> ${st.what_changed}</p>` : ''}
        <p class="small muted">${st.consent_photos ? `Agreed to show numbers and photos on the website${st.consent_social ? ', Instagram and YouTube' : ' only, not on social media'}.` : 'Numbers and photos are for your eyes only.'}${st.transformation_id ? ' Transformation is live.' : ''}</p></div></div>` : ''}
      <p class="small muted">${r.consent_public ? (r.consent_note ? `Permission: ${r.consent_note}` : 'Agreed to be published.') : 'Asked to keep this private.'}${r.email ? html` <a href="mailto:${r.email}">${r.email}</a>` : ''}</p>
      <div class="cluster">
        ${r.consent_public && (r.status !== 'approved' || (st?.consent_photos && !st.transformation_id)) ? html`<button class="btn btn-primary btn-sm" type="button" data-publish="${r.id}">${r.status === 'approved' ? 'Publish the transformation' : 'Check and publish'}</button>` : ''}
        ${r.status === 'approved' ? html`<button class="btn btn-ghost btn-sm" type="button" data-feature="${r.id}">${r.featured ? 'Stop featuring' : 'Feature on homepage'}</button><button class="btn btn-quiet btn-sm" type="button" data-reject="${r.id}">Unpublish</button>` : ''}
        ${r.status === 'pending' ? html`<button class="btn btn-quiet btn-sm" type="button" data-reject="${r.id}">${r.consent_public ? 'Do not publish' : 'Mark as read'}</button>` : ''}
        <button class="btn btn-quiet btn-sm" type="button" data-del="${r.id}">Delete</button></div></section>`; })}</div>`
    : html`<div class="empty"><h3>${which === 'pending' ? 'Nothing to check' : 'Nothing here'}</h3><p>${which === 'pending' ? 'New reviews land here. Send your review link to a client to get the first one.' : 'Reviews move here as you publish or decline them.'}</p></div>`}`);

  const reload = () => { refreshCounts(); go(`reviews/${which}`); };
  const upd = async (id, patch, msg) => { try { await q(supa.from('feedback').update(patch).eq('id', id)); toast(msg); reload(); } catch (err) { toast(err.message, 'error'); } };
  $('[data-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(REVIEW_URL); toast('Link copied'); } catch { toast(`Copy this link: ${REVIEW_URL}`); } });
  $('[data-add]').addEventListener('click', () => addReviewModal(reload));
  $$('[data-publish]').forEach((b) => b.addEventListener('click', () => { const r = rows.find((x) => x.id === b.dataset.publish); publishModal(r, storyOf[r.id], urls, reload); }));
  // Taking a review down takes its transformation down too, so a change of mind is one click.
  const hideStory = async (st) => { if (st?.transformation_id) await q(supa.from('transformations').update({ status: 'archived' }).eq('id', st.transformation_id)); };
  $$('[data-reject]').forEach((b) => b.addEventListener('click', async () => { const r = rows.find((x) => x.id === b.dataset.reject); try { if (r.status === 'approved') await hideStory(storyOf[r.id]); } catch (err) { toast(err.message, 'error'); return; } upd(r.id, { status: 'rejected', featured: false }, r.status === 'approved' ? 'Unpublished' : 'Done'); }));
  $$('[data-feature]').forEach((b) => b.addEventListener('click', () => { const r = rows.find((x) => x.id === b.dataset.feature); upd(r.id, { featured: !r.featured }, r.featured ? 'No longer featured' : 'Featured'); }));
  $$('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    const st = storyOf[b.dataset.del];
    if (!(await confirmDialog({ title: 'Delete this review?', body: st?.transformation_id ? 'The review and the photos sent with it are permanently removed, and its transformation is taken off the site.' : 'The review and any photos sent with it are permanently removed.' }))) return;
    try {
      await hideStory(st);
      if (st) await supa.storage.from('story-uploads').remove(['before', 'after'].filter((n) => st[`has_${n}`]).map((n) => `${st.upload_key}/${n}.jpg`));
      await q(supa.from('feedback').delete().eq('id', b.dataset.del)); toast('Deleted'); reload();
    } catch (err) { toast(err.message, 'error'); }
  }));
});

function publishModal(r, st, urls, done) {
  const withTf = !!(st && st.consent_photos && !st.transformation_id);
  const pic = (n) => { const u = st && urls[`${st.upload_key}/${n}.jpg`]; return u ? html`<img src="${u}" alt="${n === 'before' ? 'Before' : 'After'} photo">` : ''; };
  openModal({
    title: withTf ? 'Publish review and transformation' : 'Publish review', submit: 'Publish', wide: withTf,
    body: html`<blockquote class="pre-wrap" style="margin:0">${r.feedback}</blockquote>
      <div class="field"><label for="pb-n">Name shown on the site</label><input class="input" id="pb-n" name="display_name" maxlength="60" value="${r.display_name || (r.is_anonymous ? 'Anonymous' : shortName(r.name))}"></div>
      ${withTf ? html`<label class="check"><input type="checkbox" name="with_transformation" checked> <span>Also add their transformation to the Results page</span></label>
      <div class="form" data-tf>
        <div class="story-pics">${pic('before')}${pic('after')}</div>
        <div class="field"><label for="pb-h">Headline</label><input class="input" id="pb-h" name="headline" maxlength="120" value="${suggestHeadline(st)}" placeholder="e.g. 9 kg down in 16 weeks around night shifts"></div>
        <div class="form-row"><div class="field"><label for="pb-sw">Start kg</label><input class="input" id="pb-sw" name="start_weight_kg" type="number" step="0.1" value="${st.start_weight_kg ?? ''}"></div>
          <div class="field"><label for="pb-ew">End kg</label><input class="input" id="pb-ew" name="end_weight_kg" type="number" step="0.1" value="${st.end_weight_kg ?? ''}"></div>
          <div class="field"><label for="pb-w">Weeks</label><input class="input" id="pb-w" name="duration_weeks" type="number" min="1" max="260" value="${st.duration_weeks ?? ''}"></div></div>
        <div class="field"><label for="pb-s">What we did</label><textarea class="input" id="pb-s" name="summary" maxlength="3000">${st.what_changed || ''}</textarea></div>
      </div>` : ''}`,
    onSubmit: async (f) => {
      const e = f.elements;
      const p = { display_name: e.display_name.value.trim() };
      if (withTf && e.with_transformation.checked) {
        Object.assign(p, { with_transformation: true, headline: e.headline.value.trim(), start_weight_kg: e.start_weight_kg.value, end_weight_kg: e.end_weight_kg.value, duration_weeks: e.duration_weeks.value, summary: e.summary.value.trim() });
        const folder = `story-${r.id.slice(0, 8)}`;
        for (const n of ['before', 'after']) if (urls[`${st.upload_key}/${n}.jpg`]) { const path = await publishPhoto(st.upload_key, n, folder); if (path) p[`${n}_image_url`] = path; }
      }
      try { await q(supa.rpc('publish_story', { p_feedback: r.id, p })); } catch (err) {
        const copied = [p.before_image_url, p.after_image_url].filter(Boolean);
        if (copied.length) await supa.storage.from('transformations').remove(copied);
        throw err;
      }
      toast('Published'); done();
    },
  });
  $('[name="with_transformation"]')?.addEventListener('change', (e) => { $('[data-tf]').hidden = !e.target.checked; });
}
const shortName = (n) => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); return p.length > 1 ? `${p[0]} ${p[1][0].toUpperCase()}.` : p[0] || 'Anonymous'; };

function addReviewModal(done) {
  openModal({
    title: 'Add a review yourself', submit: 'Publish review',
    body: html`<p class="small muted" style="margin:0">For reviews someone sent you directly. Paste their words as they wrote them.</p>
      <div class="field"><label for="ar-t">Their review</label><textarea class="input" id="ar-t" name="feedback" maxlength="2000" required></textarea></div>
      <div class="form-row"><div class="field"><label for="ar-n">Name to show</label><input class="input" id="ar-n" name="display_name" maxlength="60" placeholder="e.g. Neha K."></div>
        <div class="field"><label for="ar-r">Stars</label><select class="input" id="ar-r" name="rating"><option value="">They did not give any</option>${[5, 4, 3, 2, 1].map((n) => html`<option value="${n}">${n}</option>`)}</select></div></div>
      <div class="form-row"><div class="field"><label for="ar-s">Where they sent it</label><select class="input" id="ar-s" name="source">${Object.entries(SOURCES).map(([k, v]) => html`<option value="${k}">${v}</option>`)}</select></div>
        <div class="field"><label for="ar-rel">They are a</label><select class="input" id="ar-rel" name="relationship"><option value="current_client">Current client</option><option value="past_client">Past client</option><option value="follower">Follower</option><option value="friend_family">Friend or family</option></select></div></div>
      <label class="check"><input type="checkbox" name="ok"> <span>They said I can publish this on the website.</span></label>
      <div class="field"><label for="ar-c">Where they said yes</label><input class="input" id="ar-c" name="consent_note" maxlength="200" placeholder="e.g. WhatsApp message, 20 Dec 2026"></div>`,
    onSubmit: async (f) => {
      const e = f.elements;
      const text = e.feedback.value.trim(); const name = e.display_name.value.trim();
      if (text.length < 10) throw new Error('Paste their review.');
      if (!name) throw new Error('Add the name to show, or type Anonymous.');
      if (!e.ok.checked || !e.consent_note.value.trim()) throw new Error('Confirm they said yes, and note where.');
      await q(supa.from('feedback').insert({ name, display_name: name, is_anonymous: /^anonymous$/i.test(name), rating: intOrNull(e.rating.value), relationship: e.relationship.value, feedback: text, source: e.source.value, consent_public: true, can_share: 'Yes', consent_note: e.consent_note.value.trim(), status: 'approved' }));
      toast('Published'); done();
    },
  });
}
