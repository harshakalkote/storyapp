/* Katha Kids — Write Your Own Story
 * Add after js/app.js in index.html. Uses the existing State/DB/FirebaseStore APIs.
 */
(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const cats = () => (window.CATEGORIES || []);
  const categoryName = (id) => {
    const c = cats().find(x => x.id === id);
    return c ? `${c.icon || '📖'} ${c.nameEn || c.name || id}` : '📖 Story';
  };
  let editingId = null;
  let currentStory = null;

  function allOwnStories() {
    return Array.isArray(State.savedStories) ? State.savedStories : [];
  }

  function openHomeFormButton() {
    const view = $('#view');
    if (!view || !$('.hero', view) || $('#write-story-home')) return;
    const button = document.createElement('section');
    button.id = 'write-story-home';
    button.className = 'own-story-promo card fade-up';
    button.innerHTML = `
      <div class="own-story-promo-copy">
        <span class="own-story-promo-icon" aria-hidden="true">✍️</span>
        <div><h2>Write your own story</h2>
        <p class="muted">Your imagination, your words. Save and read it anytime.</p></div>
      </div>
      <button class="btn primary" type="button" data-own-action="new">＋ Create a story</button>`;
    $('.hero', view).insertAdjacentElement('afterend', button);
    button.querySelector('[data-own-action="new"]').addEventListener('click', () => showEditor());
  }

  function addLibraryShortcut() {
    const view = $('#view');
    const list = $('#lib-list');
    if (!view || !list || $('#my-stories-shortcut')) return;
    const section = list.closest('.card');
    if (!section) return;
    const shortcut = document.createElement('div');
    shortcut.id = 'my-stories-shortcut';
    shortcut.className = 'own-story-shortcut';
    shortcut.innerHTML = `<button class="btn ghost" type="button">✍️ My own stories (${allOwnStories().length})</button>`;
    shortcut.querySelector('button').addEventListener('click', showMyStories);
    section.insertBefore(shortcut, list);
  }

  function showEditor(story = null) {
    editingId = story?.id || null;
    currentStory = story;
    const categoryOptions = cats().map(c =>
      `<option value="${esc(c.id)}" ${story?.categoryId === c.id ? 'selected' : ''}>${esc(c.icon || '📖')} ${esc(c.nameEn || c.name || c.id)}</option>`
    ).join('');
    $('#view').innerHTML = `
      <button class="btn ghost back-btn" id="own-back">← Back</button>
      <section class="card own-story-editor fade-up">
        <div class="card-head"><h2>${story ? '✏️ Edit your story' : '✨ Write your own story'}</h2></div>
        <p class="muted">Write the complete story in your own words. Use a blank line between paragraphs.</p>
        <form id="own-story-form">
          <label class="own-field"><span>Story title <b>*</b></span>
            <input class="input" id="own-title" name="title" maxlength="120" required
              placeholder="e.g. The Little Star Who Helped" value="${esc(story?.titleEn || '')}"></label>
          <label class="own-field"><span>Category <b>*</b></span>
            <select class="input" id="own-category" name="category" required>${categoryOptions}</select></label>
          <label class="own-field"><span>Your complete story <b>*</b></span>
            <textarea class="input own-story-textarea" id="own-text" name="story" required
              placeholder="Once upon a time...">${esc((story?.textEn || []).join('\n\n'))}</textarea>
            <small class="muted">Separate paragraphs with a blank line. Your full text is saved.</small>
          </label>
          <label class="own-field"><span>Moral / lesson (optional)</span>
            <textarea class="input own-moral" id="own-moral" name="moral" maxlength="600"
              placeholder="What can children learn from this story?">${esc(story?.moralEn || '')}</textarea></label>
          <div class="own-form-actions">
            <button class="btn ghost" type="button" id="own-cancel">Cancel</button>
            <button class="btn primary big" type="submit">${story ? 'Save changes' : '💾 Save my story'}</button>
          </div>
          <p class="own-save-note muted">Saved on this device. If Firebase is configured, it will also sync to your account.</p>
          <div id="own-form-status" role="status" aria-live="polite"></div>
        </form>
      </section>`;
    $('#own-back').addEventListener('click', showMyStories);
    $('#own-cancel').addEventListener('click', showMyStories);
    $('#own-story-form').addEventListener('submit', saveFromForm);
  }

  async function saveFromForm(event) {
    event.preventDefault();
    const title = $('#own-title').value.trim();
    const rawText = $('#own-text').value.trim();
    const categoryId = $('#own-category').value;
    const moral = $('#own-moral').value.trim();
    const status = $('#own-form-status');
    if (!title || !rawText || !categoryId) {
      status.textContent = 'Please add a title, category and story.';
      return;
    }
    const paragraphs = rawText.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    if (!paragraphs.length) {
      status.textContent = 'Please write your story before saving.';
      return;
    }
    const previous = editingId ? allOwnStories().find(s => s.id === editingId) : null;
    const story = {
      ...(previous || {}),
      id: editingId || undefined,
      categoryId,
      lang: 'en',
      titleEn: title,
      titleHi: previous?.titleHi || '',
      textEn: paragraphs,
      textHi: previous?.textHi || [],
      moralEn: moral,
      moralHi: previous?.moralHi || '',
      imageUrl: previous?.imageUrl || '',
      createdAt: previous?.createdAt || Date.now(),
      updatedAt: Date.now(),
      authorType: 'user',
      source: 'user-created'
    };
    try {
      if (typeof ensureStoryId === 'function') ensureStoryId(story);
      // State.addStory preserves the existing id when editing and stores locally.
      State.addStory(story);
      // FirebaseStore.addStory writes the same record to Firestore when configured.
      let cloudSaved = false;
      if (window.FirebaseStore?.isConfigured?.()) {
        const result = await FirebaseStore.addStory(story);
        cloudSaved = !!result?.cloud;
      }
      toast(cloudSaved
        ? 'Story saved on this device and synced to the cloud ☁️'
        : 'Story saved on this device 💾');
      showMyStories();
    } catch (err) {
      console.error('Could not save own story:', err);
      status.textContent = 'The story could not be saved. Please try again.';
    }
  }

  function showMyStories() {
    const stories = allOwnStories().filter(s =>
      s && (s.authorType === 'user' || s.source === 'user-created')
    );
    $('#view').innerHTML = `
      <button class="btn ghost back-btn" id="own-home">← Home</button>
      <section class="card fade-up">
        <div class="card-head own-list-head">
          <h2>✍️ My own stories <span class="count">(${stories.length})</span></h2>
          <button class="btn primary" id="own-new">＋ New story</button>
        </div>
        <p class="muted">Stories written by you, saved on this device and synced when cloud storage is available.</p>
        <div id="own-list" class="own-story-list"></div>
      </section>`;
    $('#own-home').addEventListener('click', () => {
      const home = document.querySelector('.nav-btn[data-view="home"]');
      if (home) home.click();
    });
    $('#own-new').addEventListener('click', () => showEditor());
    const list = $('#own-list');
    if (!stories.length) {
      list.innerHTML = `<div class="own-empty"><span>📚</span><h3>Your storybook is waiting!</h3><p>Write your first story and it will appear here.</p><button class="btn primary" id="own-empty-new">Create my first story</button></div>`;
      $('#own-empty-new').addEventListener('click', () => showEditor());
      return;
    }
    list.innerHTML = stories.map(s => `
      <article class="own-story-item" data-story-id="${esc(s.id)}">
        <div class="own-story-item-icon">📖</div>
        <div class="own-story-item-copy">
          <span class="chip">${esc(categoryName(s.categoryId))}</span>
          <h3>${esc(s.titleEn || 'Untitled story')}</h3>
          <p>${esc((s.textEn || []).join(' ').slice(0, 150))}${(s.textEn || []).join(' ').length > 150 ? '…' : ''}</p>
          <small class="muted">${s.updatedAt ? 'Updated ' + new Date(s.updatedAt).toLocaleDateString() : ''}</small>
        </div>
        <div class="own-story-item-actions">
          <button class="btn ghost small" data-own-edit="${esc(s.id)}" type="button">Edit</button>
          <button class="btn ghost small own-delete" data-own-delete="${esc(s.id)}" type="button">Delete</button>
          <button class="btn ghost small" data-own-read="${esc(s.id)}" type="button">Read</button>
        </div>
      </article>`).join('');
    list.querySelectorAll('[data-own-edit]').forEach(b => b.addEventListener('click', () => {
      const s = allOwnStories().find(x => x.id === b.dataset.ownEdit);
      if (s) showEditor(s);
    }));
    list.querySelectorAll('[data-own-delete]').forEach(b => b.addEventListener('click', () => deleteOwnStory(b.dataset.ownDelete)));
    list.querySelectorAll('[data-own-read]').forEach(b => b.addEventListener('click', () => {
      const s = allOwnStories().find(x => x.id === b.dataset.ownRead);
      if (s) showStory(s);
    }));
  }

  function showStory(story) {
    currentStory = story;
    const text = (story.textEn || []).map(p => `<p>${esc(p)}</p>`).join('');
    $('#view').innerHTML = `
      <button class="btn ghost back-btn" id="own-story-back">← My stories</button>
      <section class="card own-read-view">
        <span class="chip">${esc(categoryName(story.categoryId))}</span>
        <h2>${esc(story.titleEn)}</h2>
        <div class="own-read-text">${text}</div>
        ${story.moralEn ? `<div class="moral"><strong>🌟 Moral:</strong> ${esc(story.moralEn)}</div>` : ''}
        <div class="own-form-actions">
          <button class="btn ghost" id="own-tts">🔊 Read aloud</button>
          <button class="btn primary" id="own-edit-read">Edit story</button>
        </div>
      </section>`;
    $('#own-story-back').addEventListener('click', showMyStories);
    $('#own-edit-read').addEventListener('click', () => showEditor(story));
    $('#own-tts').addEventListener('click', () => {
      if (!window.TTS) return;
      if (TTS.speaking()) { TTS.stop(); $('#own-tts').textContent = '🔊 Read aloud'; return; }
      TTS.speak([story.titleEn, ...(story.textEn || []), story.moralEn || ''].filter(Boolean).join('. '), 'en', {
        onend: () => { const b = $('#own-tts'); if (b) b.textContent = '🔊 Read aloud'; }
      });
      $('#own-tts').textContent = 'Stop';
    });
  }

  async function deleteOwnStory(id) {
    const story = allOwnStories().find(s => s.id === id);
    if (!story || !confirm(`Delete “${story.titleEn}” from My Stories? This cannot be undone.`)) return;
    // Remove the local copy immediately. Cloud deletion is attempted only
    // when the Firebase layer exposes its owner-checked delete method.
    State.savedStories = allOwnStories().filter(s => s.id !== id);
    DB.set('savedStories', State.savedStories);
    try {
      if (window.FirebaseStore?.deleteOwnStory) {
        await FirebaseStore.deleteOwnStory(id);
        toast('Story deleted from this device and cloud.');
      } else {
        toast('Story deleted from this device. Cloud copy may remain until owner-delete is enabled.');
      }
    } catch (err) {
      console.warn('Cloud delete failed; local copy removed:', err);
      toast('Deleted locally. Cloud delete was not permitted.');
    }
    showMyStories();
  }

  // App renders views asynchronously. Observe its view container and add
  // entry points without changing or replacing the existing app controller.
  function install() {
    const view = $('#view');
    if (!view) return;
    const observer = new MutationObserver(() => {
      openHomeFormButton();
      addLibraryShortcut();
    });
    observer.observe(view, { childList: true, subtree: true });
    openHomeFormButton();
    addLibraryShortcut();
    // Add an always-available link beside the existing bottom navigation.
    const nav = $('.bottomnav');
    if (nav && !$('#own-nav-btn')) {
      const b = document.createElement('button');
      b.id = 'own-nav-btn';
      b.className = 'nav-btn own-nav-btn';
      b.type = 'button';
      b.innerHTML = '✍️<span>My Stories</span>';
      b.addEventListener('click', showMyStories);
      nav.appendChild(b);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }
})();
