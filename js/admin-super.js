/* ============================================================
   SUPER ADMIN — rename / reorder / hide public sections + brand
   Persists into site_settings.main alongside the rest of the
   admin settings so the public site picks it up on load.
   ============================================================ */
(function () {
    'use strict';

    const DEFAULTS = [
        { id: 'about',          label: 'About',          title: 'About Me',                     subtitle: 'A systems-first technical profile' },
        { id: 'experience',     label: 'Experience',     title: 'Professional Experience',      subtitle: 'Career journey and achievements' },
        { id: 'technical',      label: 'Technical',      title: 'Technical Expertise',          subtitle: 'A layered skill set spanning infrastructure, systems and security' },
        { id: 'projects',       label: 'Projects',       title: 'Infrastructure Projects',      subtitle: 'Hands-on labs demonstrating configuration, integration, redundancy and security' },
        { id: 'certifications', label: 'Certifications', title: 'Certifications & Training',    subtitle: 'Vendor certifications and professional development' },
        { id: 'education',      label: 'Education',      title: 'Education',                    subtitle: 'Academic background and qualifications' },
        { id: 'learning',       label: 'Learning',       title: 'Learning & Knowledge Base',    subtitle: 'Documenting the journey through networking, systems and security' },
        { id: 'notes',          label: 'Notes',          title: 'Notes & Reading',              subtitle: 'Personal notes, book highlights, and study material' },
        { id: 'explore',        label: 'Explore',        title: 'Explore the Lab',              subtitle: 'Recent gallery moments and the most-used utilities, one click away' },
        { id: 'contact',        label: 'Contact',        title: 'Get in Touch',                 subtitle: "Have an infrastructure or security challenge? Let's talk." }
    ];

    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    let settings = {};

    async function loadSettings() {
        try {
            const client = await initSupabase();
            const { data } = await client.from('site_settings').select('value').eq('key', 'main').maybeSingle();
            if (data && data.value) settings = data.value;
        } catch (e) {
            settings = {};
        }
        if (!settings || !Object.keys(settings).length) {
            settings = window.Utils.getStorage(window.Utils.STORAGE_KEYS.SETTINGS, {});
        }
        return settings;
    }

    function sectionState(id) {
        const cfg = (settings.sections && settings.sections[id]) || {};
        const def = DEFAULTS.find(d => d.id === id) || {};
        return {
            title: cfg.title || def.title || '',
            subtitle: cfg.subtitle || def.subtitle || '',
            order: typeof cfg.order === 'number' ? cfg.order : DEFAULTS.findIndex(d => d.id === id) + 1,
            hidden: !!cfg.hidden
        };
    }

    function render() {
        const body = document.getElementById('saSectionsBody');
        if (!body) return;
        body.innerHTML = DEFAULTS.map(d => {
            const st = sectionState(d.id);
            return `<tr data-section="${d.id}">
                <td><span class="sa-section-name"><i class="fas fa-hashtag"></i>${esc(d.label)}<small>#${d.id}</small></span></td>
                <td><input class="setting-input sa-input" data-field="title" value="${esc(st.title)}" aria-label="${esc(d.label)} title"></td>
                <td><input class="setting-input sa-input sa-input-wide" data-field="subtitle" value="${esc(st.subtitle)}" aria-label="${esc(d.label)} subtitle"></td>
                <td><input class="setting-input sa-input sa-order" type="number" min="1" max="99" value="${st.order}" data-field="order" aria-label="${esc(d.label)} order"></td>
                <td><label class="sa-check"><input type="checkbox" data-field="hidden" ${st.hidden ? 'checked' : ''}> Hide</label></td>
            </tr>`;
        }).join('');

        const tag = document.getElementById('saTagline');
        if (tag) tag.value = settings.tagline || '';
    }

    function collect() {
        const sections = {};
        document.querySelectorAll('#saSectionsBody tr[data-section]').forEach(tr => {
            const id = tr.dataset.section;
            const get = f => tr.querySelector(`[data-field="${f}"]`);
            const title = get('title').value.trim();
            const subtitle = get('subtitle').value.trim();
            const order = parseInt(get('order').value, 10);
            sections[id] = {
                title,
                subtitle,
                order: Number.isFinite(order) ? order : 1,
                hidden: get('hidden').checked
            };
        });
        return sections;
    }

    function status(text, kind) {
        const el = document.getElementById('saStatus');
        if (!el) return;
        el.textContent = text;
        el.className = 'sa-status ' + (kind || '');
        if (text) setTimeout(() => { if (el.textContent === text) el.textContent = ''; }, 4000);
    }

    async function persist() {
        window.Utils.setStorage(window.Utils.STORAGE_KEYS.SETTINGS, settings);
        window.dispatchEvent(new Event('sh:settings-ready'));
        try {
            const client = await initSupabase();
            const { error } = await client.from('site_settings').upsert(
                { key: 'main', value: settings, updated_at: new Date().toISOString() },
                { onConflict: 'key' }
            );
            if (error) throw error;
            return true;
        } catch (e) {
            console.warn('[super-admin] save failed:', e);
            return false;
        }
    }

    async function save() {
        settings.sections = collect();
        const tag = document.getElementById('saTagline');
        if (tag) {
            const v = tag.value.trim();
            if (v) settings.tagline = v; else delete settings.tagline;
        }
        status('Saving…');
        const ok = await persist();
        status(ok ? 'Saved — public site updated.' : 'Saved locally; cloud sync failed.', ok ? 'ok' : 'warn');
        if (window.Utils && Utils.logActivity) Utils.logActivity('super_admin_layout_saved', { sections: Object.keys(settings.sections || {}).length });
    }

    function resetDefaults() {
        settings.sections = {};
        delete settings.tagline;
        render();
        status('Defaults restored — press Save to publish.', 'warn');
    }

    async function init() {
        if (!document.getElementById('saSectionsBody')) return;
        await loadSettings();
        render();
        document.getElementById('saSave')?.addEventListener('click', save);
        document.getElementById('saReset')?.addEventListener('click', resetDefaults);
    }

    document.addEventListener('DOMContentLoaded', init);
    window.AdminSuper = { reload: async () => { await loadSettings(); render(); } };
})();
