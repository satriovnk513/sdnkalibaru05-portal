// =============================================================================
// Rekap bulanan versi HP — daftar kartu per siswa (bukan tabel lebar).
// Dipakai Panel Admin (Laporan → Rekap Bulanan, hanya layar kecil) dan
// akun guru (menu Rekap). Data = hasil RPC get_class_month_recap.
//
//   RekapKartu.html(recap)  → string HTML (ringkasan kelas + urutkan + kartu)
//   RekapKartu.wire(root)   → pasang klik (urutkan, buka/tutup kalender)
//   RekapKartu.hitung(recap)→ { siswa:[{...s, t, pct}], ringkas }  (untuk tes)
// =============================================================================
(function () {
    'use strict';

    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const LABEL = { H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Alpa', D: 'Dispensasi' };
    const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

    // Persentase hadir dihitung dari hari yang sudah diisi; dispensasi = hadir.
    function hitung(r) {
        const siswa = (r.siswa || []).map((s) => {
            const t = { H: 0, S: 0, I: 0, A: 0, D: 0 };
            for (const v of Object.values(s.status || {})) if (v in t) t[v] += 1;
            const base = t.H + t.S + t.I + t.A + t.D;
            return { ...s, status: s.status || {}, t, pct: base ? Math.round(((t.H + t.D) / base) * 100) : null };
        });
        const ada = siswa.filter((s) => s.pct !== null);
        const tot = { S: 0, I: 0, A: 0, D: 0 };
        for (const s of siswa) for (const k of Object.keys(tot)) tot[k] += s.t[k];
        const hari = r.hari || [];
        return {
            siswa,
            ringkas: {
                rata: ada.length ? Math.round(ada.reduce((a, s) => a + s.pct, 0) / ada.length) : null,
                tot,
                terisi: hari.filter((d) => d.diisi).length,
                efektif: Number(r.hari_efektif) || hari.filter((d) => !d.libur).length,
                perhatian: siswa.filter((s) => s.t.A >= 3 || (s.pct !== null && s.pct < 80)).length,
            },
        };
    }

    const nada = (pct) => (pct === null ? 'mute' : pct >= 90 ? 'ok' : pct >= 80 ? 'warn' : 'bad');

    function titik(s, hari) {
        return hari.filter((d) => !d.libur).map((d) => {
            const v = s.status[d.tanggal];
            const tgl = Number(d.tanggal.slice(8));
            return `<i class="rk-dot ${v ? `s-${v}` : ''}" title="${tgl}: ${v ? LABEL[v] : 'belum diisi'}"></i>`;
        }).join('');
    }

    function kalender(s, hari) {
        if (!hari.length) return '';
        const geser = (new Date(`${hari[0].tanggal}T00:00:00Z`).getUTCDay() + 6) % 7;   // Senin = 0
        const sel = [];
        for (let i = 0; i < geser; i += 1) sel.push('<span class="rk-cal-x"></span>');
        for (const d of hari) {
            const v = s.status[d.tanggal];
            const tgl = Number(d.tanggal.slice(8));
            const cls = d.libur ? 'libur' : v ? `s-${v}` : 'kosong';
            sel.push(`<span class="rk-cal-d ${cls}" title="${tgl}: ${d.libur ? 'libur' : v ? LABEL[v] : 'belum diisi'}"><b>${tgl}</b>${!d.libur && v && v !== 'H' ? `<em>${v}</em>` : ''}</span>`);
        }
        return `<div class="rk-cal">${HARI.map((h) => `<span class="rk-cal-h">${h}</span>`).join('')}${sel.join('')}</div>`;
    }

    function kartu(s, hari) {
        const badge = ['S', 'I', 'A', 'D'].map((k) => (s.t[k] ? `<span class="rk-n s-${k}">${k} ${s.t[k]}</span>` : '')).join('');
        return `<details class="att-student-card rk-card" data-no="${esc(s.no)}">
            <summary>
                <div class="rk-top"><b class="rk-nm">${esc(s.no)}. ${esc(s.nama)}</b>${s.jk ? `<span class="rk-jk">${esc(s.jk)}</span>` : ''}
                    <span class="att-badge ${nada(s.pct)} rk-pct">${s.pct === null ? '–' : `${s.pct}%`}</span></div>
                <div class="rk-mid">${badge || (s.pct === null ? '<span class="att-muted">Belum ada data</span>' : '<span class="rk-n s-H">Selalu hadir</span>')}</div>
                <div class="rk-dots" aria-hidden="true">${titik(s, hari)}</div>
            </summary>
            ${kalender(s, hari)}
        </details>`;
    }

    function urut(siswa, mode) {
        const a = siswa.slice();
        if (mode === 'absen') {
            a.sort((x, y) => (x.pct ?? 101) - (y.pct ?? 101) || y.t.A - x.t.A || Number(x.no) - Number(y.no));
        } else {
            a.sort((x, y) => Number(x.no) - Number(y.no));
        }
        return a;
    }

    function daftar(data, hari, mode) {
        return urut(data.siswa, mode).map((s) => kartu(s, hari)).join('') || '<div class="att-alert info">Belum ada siswa.</div>';
    }

    function html(r) {
        const data = hitung(r);
        const hari = r.hari || [];
        const g = data.ringkas;
        const stat = (lbl, val, cls) => `<div class="rk-stat ${cls || ''}"><b>${val}</b><span>${lbl}</span></div>`;
        const id = `rk${Math.random().toString(36).slice(2, 8)}`;
        cache.set(id, { data, hari });
        while (cache.size > 8) cache.delete(cache.keys().next().value);
        return `<div class="rk" data-rk="${id}">
            <div class="rk-sum">
                ${stat('Rata-rata hadir', g.rata === null ? '–' : `${g.rata}%`, `n-${nada(g.rata)}`)}
                ${stat('Sakit', g.tot.S, 's-S')}${stat('Izin', g.tot.I, 's-I')}${stat('Alpa', g.tot.A, 's-A')}
                ${stat('Hari diisi', `${g.terisi}/${g.efektif}`, g.terisi < g.efektif ? 'n-warn' : '')}
            </div>
            ${g.perhatian ? `<p class="rk-note">${g.perhatian} siswa perlu perhatian (alpa ≥ 3 atau hadir &lt; 80%).</p>` : ''}
            <div class="rk-sort" role="group" aria-label="Urutkan">
                <span class="att-muted">Urutkan:</span>
                <button type="button" class="att-btn att-btn-sm on" data-rk-sort="nama">Nama</button>
                <button type="button" class="att-btn att-btn-sm" data-rk-sort="absen">Paling sering absen</button>
            </div>
            <div class="att-student-cards rk-list">${daftar(data, hari, 'nama')}</div>
            <p class="att-muted rk-leg"><i class="rk-dot s-H"></i>hadir <i class="rk-dot s-S"></i>sakit <i class="rk-dot s-I"></i>izin <i class="rk-dot s-A"></i>alpa <i class="rk-dot s-D"></i>dispensasi <i class="rk-dot"></i>belum diisi · ketuk nama untuk kalender.</p>
        </div>`;
    }

    const cache = new Map();

    function wire(root) {
        (root || document).querySelectorAll('.rk[data-rk]').forEach((box) => {
            if (box.dataset.wired) return;
            box.dataset.wired = '1';
            box.addEventListener('click', (e) => {
                const b = e.target.closest('[data-rk-sort]');
                if (!b) return;
                const c = cache.get(box.dataset.rk);
                if (!c) return;
                box.querySelectorAll('[data-rk-sort]').forEach((x) => x.classList.toggle('on', x === b));
                box.querySelector('.rk-list').innerHTML = daftar(c.data, c.hari, b.dataset.rkSort);
            });
        });
    }

    window.RekapKartu = { html, wire, hitung };
})();
