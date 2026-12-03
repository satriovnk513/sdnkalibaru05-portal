import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {} };
vm.runInNewContext(readFileSync(new URL('../rekap-kartu.js', import.meta.url), 'utf8'), ctx);
const RK = ctx.window.RekapKartu;

const recap = {
    hari_efektif: 3,
    hari: [
        { tanggal: '2026-12-01', libur: false, diisi: true },
        { tanggal: '2026-12-02', libur: false, diisi: true },
        { tanggal: '2026-12-03', libur: false, diisi: false },
        { tanggal: '2026-12-05', libur: true, diisi: false },
    ],
    siswa: [
        { no: 1, nama: 'Andi <b>', jk: 'L', status: { '2026-12-01': 'H', '2026-12-02': 'H' } },
        { no: 2, nama: 'Budi', jk: 'L', status: { '2026-12-01': 'A', '2026-12-02': 'S' } },
        { no: 3, nama: 'Cici', jk: 'P', status: { '2026-12-01': 'D' } },
        { no: 4, nama: 'Dodi', jk: 'L', status: {} },
    ],
};

test('hitung: persentase hadir (dispensasi = hadir), ringkasan kelas', () => {
    const { siswa, ringkas } = RK.hitung(recap);
    assert.deepEqual(siswa.map((s) => s.pct), [100, 0, 100, null]);
    assert.equal(ringkas.rata, 67);
    assert.deepEqual({ ...ringkas.tot }, { S: 1, I: 0, A: 1, D: 1 });
    assert.equal(ringkas.terisi, 2);
    assert.equal(ringkas.efektif, 3);
    assert.equal(ringkas.perhatian, 1);
});

test('html: kartu per siswa, nama di-escape, kalender mulai Senin, libur ditandai', () => {
    const h = RK.html(recap);
    assert.equal((h.match(/class="att-student-card rk-card"/g) || []).length, 4);
    assert.ok(h.includes('Andi &lt;b&gt;') && !h.includes('Andi <b>'));
    assert.ok(h.includes('Selalu hadir') && h.includes('Belum ada data'));
    // 1 Des 2026 = Selasa → 1 sel kosong sebelum tanggal 1
    const cal = h.slice(h.indexOf('class="rk-cal"'), h.indexOf('</div>', h.indexOf('class="rk-cal"')));
    assert.equal((cal.match(/rk-cal-x/g) || []).length, 1);
    assert.ok(h.includes('rk-cal-d libur'));
    assert.ok(h.includes('rk-cal-d kosong'));
    assert.ok(h.includes('1 siswa perlu perhatian'));
});
