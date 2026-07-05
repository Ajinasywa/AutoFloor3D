const fs = require('fs');

const path = 'D:\\Tugas\\Komputer Grafik\\AutoFloor3D\\src\\lib\\imageProcessing\\detectionCore.js';
let code = fs.readFileSync(path, 'utf-8');

const replacements = [
  {
    old: `/**
 * Pipeline utama deteksi fitur dari data pixel mentah (Detect walls / doors / windows)
 *
 * Pipeline (robust against broken / dashed / thin lines):
 *  1. Luminance threshold -> binary mask of dark pixels (wall ink)
 *  2. Remove text / labels (room names, dimension numbers) so they are not
 *     mistaken for walls.
 *  3. Morphological CLOSE (dilate then erode) to bridge small gaps so that
 *     anti-aliased / dashed / JPEG-degraded lines become continuous.
 *  4. Horizontal + vertical run extraction with gap tolerance.
 *  5. Collinear merge + endpoint snapping + corner joining so walls connect.
 */`,
    new: `/**
 * Pipeline utama deteksi fitur dari data pixel mentah (Mendeteksi dinding / pintu / jendela)
 *
 * Pipeline (tahan terhadap garis putus-putus / patah / tipis):
 *  1. Threshold luminansi -> mask biner pixel gelap (tinta dinding)
 *  2. Hapus teks / label (nama ruangan, angka dimensi) agar tidak
 *     dianggap sebagai dinding.
 *  3. CLOSE morfologis (dilasi kemudian erosi) untuk menutup celah kecil sehingga
 *     garis yang anti-alias / putus-putus / terdegradasi JPEG menjadi kontinu.
 *  4. Ekstraksi run horizontal + vertikal dengan toleransi celah.
 *  5. Penggabungan sejajar + penarikan titik ujung + penyambungan sudut agar dinding terhubung.
 */`
  },
  {
    old: `  // Drop text labels / dimension numbers so they don't become fake walls.`,
    new: `  // Hapus teks/label ruangan / angka dimensi agar tidak menjadi dinding palsu.`
  },
  {
    old: `  // Bridge small gaps so broken lines reconnect before we trace runs.`,
    new: `  // Tutup celah kecil sehingga garis yang terputus tersambung kembali sebelum kita melacak run.`
  },
  {
    old: `  // Adaptive minimum run length: scales with image size, never too large.`,
    new: `  // Panjang run minimum adaptif: menyesuaikan dengan ukuran gambar, tidak pernah terlalu besar.`
  },
  {
    old: `  // How many consecutive light pixels we tolerate inside a single run.`,
    new: `  // Berapa banyak pixel terang berturut-turut yang ditoleransi di dalam satu run.`
  },
  {
    old: `  // Merge collinear fragments, then snap endpoints and join corners so the
  // resulting 3D building is continuous instead of full of gaps.`,
    new: `  // Gabungkan fragmen yang sejajar, lalu hubungkan titik-titik ujung dan sudut-sudutnya agar
  // bangunan 3D yang dihasilkan menjadi kontinu tanpa celah.`
  },
  {
    old: `  // Use the CLEANED (pre-morphclose) binary for door detection so that
  // real door gaps aren't bridged by the dilate/erode step.`,
    new: `  // Gunakan biner yang telah DIBERSIHKAN (sebelum morphclose) untuk deteksi pintu agar
  // celah pintu yang asli tidak tertutup oleh langkah dilasi/erosi.`
  },
  {
    old: `  // Also detect doors as gaps BETWEEN two separate collinear wall segments
  // (when a door opening splits a wall line into two separate segments,
  // findCanvasGaps won't find the gap because it's between segments, not within one)`,
    new: `  // Deteksi juga pintu sebagai celah DI ANTARA dua segmen dinding sejajar yang terpisah
  // (ketika bukaan pintu membagi garis dinding menjadi dua segmen terpisah,
  // findCanvasGaps tidak akan menemukan celah karena berada di antara segmen, bukan di dalamnya)`
  },
  {
    old: `/* ----------------------------- binary mask ------------------------------ */`,
    new: `/* ----------------------------- masker biner ----------------------------- */`
  },
  {
    old: `  // First pass: compute average luminance for an adaptive threshold so we
  // are robust to scans that aren't pure black-on-white.`,
    new: `  // Tahap pertama: hitung rata-rata luminansi untuk threshold adaptif agar
  // tahan terhadap pemindaian yang tidak murni hitam-putih.`
  },
  {
    old: `  // Threshold a bit below the mean; clamp to a sensible band.`,
    new: `  // Threshold sedikit di bawah rata-rata; dibatasi pada rentang yang masuk akal.`
  },
  {
    old: `/* --------------------------- text removal ------------------------------- */`,
    new: `/* ------------------------ penghapusan teks ------------------------------ */`
  },
  {
    old: `/**
 * Remove text labels (room names, dimension numbers, legends) from the binary
 * mask so they are not detected as walls.
 *
 * Walls are long, thin, axis-aligned strokes; text glyphs are small, compact
 * blobs. We label 8-connected components and discard those whose bounding box
 * is small in BOTH dimensions (typical of letters/digits) while keeping any
 * component that is long along at least one axis (typical of walls).
 */`,
    new: `/**
 * Hapus label teks (nama ruangan, angka dimensi, legenda) dari masker biner
 * agar tidak terdeteksi sebagai dinding.
 *
 * Dinding adalah goresan panjang, tipis, sejajar sumbu; glyph teks adalah
 * gumpalan kecil yang padat. Kami melabeli komponen 8-terhubung dan membuang
 * komponen yang bounding box-nya kecil di KEDUA dimensinya (khas huruf/angka)
 * sambil mempertahankan komponen apa pun yang panjang di setidaknya satu sumbu (khas dinding).
 */`
  },
  {
    old: `  // copy; we clear text pixels from this`,
    new: `  // salin; kami menghapus pixel teks dari sini`
  },
  {
    old: `  // A wall must be at least this long along one axis to be kept.`,
    new: `  // Dinding setidaknya harus sepanjang ini di salah satu sumbu agar dipertahankan.`
  },
  {
    old: `  // Glyphs are rarely bigger than this in their largest dimension.`,
    new: `  // Glyph jarang lebih besar dari ini di dimensi terbesarnya.`
  },
  {
    old: `  // Ignore microscopic noise specks entirely.`,
    new: `  // Abaikan bintik-bintik noise mikroskopis sepenuhnya.`
  },
  {
    old: `    // Flood fill (8-connected) collecting this component's pixels + bounds.`,
    new: `    // Flood fill (8-terhubung) mengumpulkan pixel komponen ini + batasnya.`
  },
  {
    old: `    // Heuristics to distinguish walls from text glyphs:
    //  - Walls are long along at least one axis (large extent), OR
    //  - elongated / thin (high aspect ratio) even if short — e.g. a broken
    //    wall fragment. Keep these.
    //  - Text glyphs are small AND compact (low aspect, low extent). Erase.`,
    new: `    // Heuristik untuk membedakan dinding dari glyph teks:
    //  - Dinding berukuran panjang di setidaknya satu sumbu (extent besar), ATAU
    //  - memanjang / tipis (rasio aspek tinggi) meskipun pendek — misal. fragmen
    //    dinding yang rusak. Pertahankan ini.
    //  - Glyph teks berukuran kecil DAN padat (aspek rendah, extent rendah). Hapus.`
  },
  {
    old: `/** Morphological close = dilate then erode. Bridges small gaps in lines. */`,
    new: `/** Close morfologis = dilasi lalu erosi. Menutup celah kecil pada garis. */`
  },
  {
    old: `/* ------------------------- run / segment extraction --------------------- */`,
    new: `/* ------------------ ekstraksi run / segmen ------------------------------ */`
  },
  {
    old: `/**
 * Extract straight runs of dark pixels along rows ('h') or columns ('v').
 * Tolerates small internal gaps so dashed / broken lines stay as one run.
 */`,
    new: `/**
 * Ekstrak run lurus dari pixel gelap di sepanjang baris ('h') atau kolom ('v').
 * Mentoleransi celah internal kecil sehingga garis putus-putus tetap menjadi satu run.
 */`
  },
  {
    old: `/* --------------------------- segment helpers ---------------------------- */`,
    new: `/* ------------------------- pembantu segmen ------------------------------ */`
  },
  {
    old: `/* ------------------------- door / window gaps --------------------------- */`,
    new: `/* ----------------------- celah pintu / jendela -------------------------- */`
  },
  {
    old: `  // Adaptive thresholds based on image size`,
    new: `  // Threshold adaptif berdasarkan ukuran gambar`
  },
  {
    old: `  // How many pixels perpendicular to the wall to sample (band half-width)`,
    new: `  // Berapa banyak pixel tegak lurus dinding yang akan disampel (setengah lebar pita)`
  },
  {
    old: `    // Sample at ~1px resolution along the wall`,
    new: `    // Sampel pada resolusi ~1px di sepanjang dinding`
  },
  {
    old: `    // Normal direction (perpendicular to wall)`,
    new: `    // Arah normal (tegak lurus dinding)`
  },
  {
    old: `    // Minimum distance from wall endpoints to avoid false gaps at corners`,
    new: `    // Jarak minimum dari titik akhir dinding untuk menghindari celah palsu di sudut`
  },
  {
    old: `      // Sample a band of pixels across the wall width for robustness`,
    new: `      // Sampel sekelompok pixel melintasi lebar dinding agar kuat`
  },
  {
    old: `      // Consider this position "dark" (wall) if enough of the band is dark`,
    new: `      // Anggap posisi ini "gelap" (dinding) jika sebagian besar kelompoknya gelap`
  },
  {
    old: `        // Only accept gaps that aren't right at the wall endpoints (corners)`,
    new: `        // Hanya terima celah yang tidak berada tepat di titik akhir dinding (sudut)`
  },
  {
    old: `    // Handle trailing gap (door at the end of a wall, before a corner)`,
    new: `    // Tangani celah di bagian belakang (pintu di ujung dinding, sebelum sudut)`
  },
  {
    old: `/* --------------------------- collinear merge ---------------------------- */`,
    new: `/* --------------------- penggabungan sejajar ----------------------------- */`
  },
  {
    old: `        // Perpendicular distance of b's endpoints from the (infinite) line of a.`,
    new: `        // Jarak tegak lurus dari titik akhir b terhadap garis (tak terbatas) a.`
  },
  {
    old: `        // Only merge if the segments overlap or are close end-to-end, so we
        // don't fuse two distinct parallel walls into one.`,
    new: `        // Hanya gabungkan jika segmennya tumpang tindih atau dekat di kedua ujungnya, sehingga kita
        // tidak menggabungkan dua dinding sejajar yang berbeda menjadi satu.`
  },
  {
    old: `/** True when projection ranges of the two segments overlap or nearly touch. */`,
    new: `/** Benar ketika rentang proyeksi kedua segmen saling tumpang tindih atau hampir bersentuhan. */`
  },
  {
    old: `/* ----------------------- endpoint & corner snapping --------------------- */`,
    new: `/* --------------- penarikan titik ujung & sudut -------------------------- */`
  },
  {
    old: `/**
 * Snap nearby endpoints to a shared average point so wall ends coincide.
 * This removes the tiny gaps that make the 3D model look disconnected.
 */`,
    new: `/**
 * Hubungkan titik ujung terdekat ke titik rata-rata bersama sehingga ujung dinding bertepatan.
 * Ini menghilangkan celah kecil yang membuat model 3D terlihat tidak terhubung.
 */`
  },
  {
    old: `  // Cluster endpoints that are within snapDist of each other.`,
    new: `  // Kelompokkan titik ujung yang berada dalam jarak snapDist satu sama lain.`
  },
  {
    old: `/**
 * Extend segment endpoints to meet a nearby perpendicular wall, closing the
 * small corner gaps that otherwise leave the building open.
 */`,
    new: `/**
 * Perpanjang titik ujung segmen untuk bertemu dinding tegak lurus terdekat, menutup
 * celah sudut kecil yang jika tidak akan membiarkan bangunan terbuka.
 */`
  },
  {
    old: `/* ------------------------------- geometry ------------------------------- */`,
    new: `/* ------------------------------ geometri -------------------------------- */`
  },
  {
    old: `/**
 * Detect door openings that exist as gaps BETWEEN two separate collinear wall
 * segments. When a door gap is large enough, the run extractor produces two
 * separate wall fragments instead of one continuous wall. findCanvasGaps walks
 * within each fragment and finds nothing. This function finds those inter-segment
 * gaps by looking for pairs of collinear, nearby segments whose nearest endpoints
 * have a door-sized gap between them.
 */`,
    new: `/**
 * Deteksi bukaan pintu yang ada sebagai celah DI ANTARA dua segmen dinding sejajar
 * yang terpisah. Saat celah pintu cukup besar, pengekstraksi run menghasilkan dua
 * fragmen dinding terpisah alih-alih satu dinding kontinu. findCanvasGaps berjalan
 * di dalam setiap fragmen dan tidak menemukan apa pun. Fungsi ini menemukan celah
 * antar-segmen tersebut dengan mencari pasangan segmen sejajar yang berdekatan yang
 * titik ujung terdekatnya memiliki celah seukuran pintu di antara keduanya.
 */`
  },
  {
    old: `      // Check if segments are roughly parallel`,
    new: `      // Periksa apakah segmen kurang lebih sejajar`
  },
  {
    old: `  // Max perpendicular distance for two segments to be considered the same wall`,
    new: `  // Jarak tegak lurus maksimum agar dua segmen dianggap sebagai dinding yang sama`
  },
  {
    old: `      // Check perpendicular distance — both endpoints of b must be close to line of a`,
    new: `      // Periksa jarak tegak lurus — kedua ujung b harus dekat dengan garis a`
  },
  {
    old: `      // Find the gap between nearest endpoints of the two segments`,
    new: `      // Temukan celah di antara titik ujung terdekat dari kedua segmen`
  },
  {
    old: `        { ax: a.x2, ay: a.y2, bx: b.x1, by: b.y1 },  // end of a → start of b
        { ax: a.x1, ay: a.y1, bx: b.x2, by: b.y2 },  // start of a → end of b
        { ax: a.x2, ay: a.y2, bx: b.x2, by: b.y2 },  // end of a → end of b
        { ax: a.x1, ay: a.y1, bx: b.x1, by: b.y1 },  // start of a → start of b`,
    new: `        { ax: a.x2, ay: a.y2, bx: b.x1, by: b.y1 },  // ujung a → awal b
        { ax: a.x1, ay: a.y1, bx: b.x2, by: b.y2 },  // awal a → ujung b
        { ax: a.x2, ay: a.y2, bx: b.x2, by: b.y2 },  // ujung a → ujung b
        { ax: a.x1, ay: a.y1, bx: b.x1, by: b.y1 },  // awal a → awal b`
  },
  {
    old: `          // Check that the gap doesn't overlap with either segment's body
          // (project the gap midpoint onto both segments; it should be outside [0,1])`,
    new: `          // Pastikan celah tidak tumpang tindih dengan badan segmen mana pun
          // (proyeksikan titik tengah celah ke kedua segmen; harus di luar [0,1])`
  },
  {
    old: `          // Use the angle of the longer segment for the door orientation`,
    new: `          // Gunakan sudut dari segmen yang lebih panjang untuk orientasi pintu`
  },
  {
    old: `          break // one door per segment pair`,
    new: `          break // satu pintu per pasangan segmen`
  }
];

let replaced = code;
let missing = [];

for (const rep of replacements) {
  if (replaced.includes(rep.old)) {
    replaced = replaced.replace(rep.old, rep.new);
  } else {
    missing.push(rep.old);
  }
}

if (missing.length > 0) {
  console.log("Failed to find some strings:");
  missing.forEach(m => console.log("---", m));
} else {
  fs.writeFileSync(path, replaced, 'utf-8');
  console.log("Successfully replaced all comments.");
}
