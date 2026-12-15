import { formatRupiah, todayISO } from './helpers';
import { getActiveCompanyBanks, resolveInvoiceBankIds } from './invoiceUtils';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

function resolveInvoiceContext(invoice, db = {}) {
  const safeDb = db && typeof db === 'object' ? db : {};

  // 1. Perusahaan
  const rawComp =
    invoice?.perusahaan ||
    (Array.isArray(safeDb.perusahaan) ? safeDb.perusahaan[0] : safeDb.perusahaan) ||
    {};
  const comp = {
    logo: rawComp.logo || rawComp.logo_url || '',
    nama: rawComp.nama_perusahaan || rawComp.nama || 'Perusahaan Distribusi',
    alamat: rawComp.alamat || '-',
    telepon: rawComp.kontak || rawComp.telepon || '-',
    email: rawComp.email || '-',
    npwp: rawComp.npwp || '-',
  };

  // 2. Outlet Pelanggan
  const rawOutlet =
    (invoice?.outlet && typeof invoice.outlet === 'object' ? invoice.outlet : null) ||
    (safeDb.outlets || []).find((o) => String(o.id) === String(invoice?.outlet_id)) ||
    {};
  const outlet = {
    nama: rawOutlet.nama_outlet || rawOutlet.nama || '-',
    pemilik: rawOutlet.nama_pemilik || rawOutlet.pemilik || '',
    alamat: rawOutlet.alamat || '',
    telepon: rawOutlet.kontak || rawOutlet.telepon || '',
  };

  // 3. Sales Pengampu
  const rawSales =
    (invoice?.sales && typeof invoice.sales === 'object' ? invoice.sales : null) ||
    (safeDb.sales || []).find((s) => String(s.id) === String(invoice?.sales_id)) ||
    {};
  const sales = {
    nama: rawSales.nama || rawSales.name || '-',
  };

  // 4. Order Acuan
  const rawOrder =
    (invoice?.order && typeof invoice.order === 'object' ? invoice.order : null) ||
    (safeDb.orders || []).find((o) => String(o.id) === String(invoice?.order_id)) ||
    {};
  const nomorOrder =
    rawOrder.nomor_order ||
    rawOrder.no_order ||
    invoice?.nomor_order ||
    invoice?.orderNo ||
    (invoice?.order_id ? String(invoice.order_id) : '-');

  // 5. Nomor, Tanggal, & Nominal Utama
  const nomorInvoice = invoice?.nomor_invoice || invoice?.no_invoice || invoice?.no || '-';
  const tanggalTerbit =
    String(invoice?.tanggal_terbit || invoice?.tanggal_invoice || invoice?.tanggal || '').slice(0, 10) || '-';
  const dueDate = invoice?.jatuh_tempo ? String(invoice.jatuh_tempo).slice(0, 10) : null;

  const grandTotal = Number(invoice?.grand_total ?? invoice?.total_tagihan ?? invoice?.total ?? 0);
  const ppnPct = Number(invoice?.persentase_ppn ?? rawOrder.persentase_ppn ?? 11);

  // Hitung DPP & PPN jika kolom terpisah tidak dikirim dari backend
  const rawDetails = Array.isArray(invoice?.details)
    ? invoice.details
    : Array.isArray(invoice?.items)
      ? invoice.items
      : (safeDb.invoice_details || []).filter((d) => String(d.invoice_id) === String(invoice?.id));

  const details = rawDetails.map((it) => {
    const prod =
      (it.produk && typeof it.produk === 'object' ? it.produk : null) ||
      (safeDb.produk || []).find((p) => String(p.id) === String(it.produk_id)) ||
      {};
    const sat =
      (it.satuan && typeof it.satuan === 'object' ? it.satuan : null) ||
      (safeDb.satuan || []).find((s) => String(s.id) === String(it.satuan_id)) ||
      (prod.satuan_dasar && typeof prod.satuan_dasar === 'object' ? prod.satuan_dasar : null) ||
      {};

    const qty = Number(it.kuantitas ?? it.qty ?? 0);
    const harga = Number(it.harga_satuan ?? it.harga ?? 0);
    const diskon = Number(it.diskon ?? 0);
    const subtotal = Number(it.subtotal ?? Math.max(0, qty * harga - diskon));

    return {
      nama: it.nama_produk || prod.nama_produk || prod.nama || '-',
      sku: it.sku || prod.kode_produk || prod.sku || '-',
      qty,
      satuan:
        sat.kode_satuan ||
        sat.nama_satuan ||
        sat.nama ||
        (typeof it.satuan === 'string' ? it.satuan : it.satuan_nama) ||
        '',
      harga_satuan: harga,
      subtotal,
    };
  });

  const sumItems = details.reduce((acc, d) => acc + d.subtotal, 0);
  const totalDpp =
    invoice?.total_dpp != null
      ? Number(invoice.total_dpp)
      : rawOrder.total_dpp != null
        ? Number(rawOrder.total_dpp)
        : grandTotal > 0 && ppnPct > 0
          ? Math.round((grandTotal / (1 + ppnPct / 100)) * 100) / 100
          : sumItems;

  const nominalPpn =
    invoice?.nominal_ppn != null
      ? Number(invoice.nominal_ppn)
      : rawOrder.nominal_ppn != null
        ? Number(rawOrder.nominal_ppn)
        : Math.max(0, Math.round((grandTotal - totalDpp) * 100) / 100);

  // 6. Riwayat Pembayaran & Status Lunas
  const rawPayments = Array.isArray(invoice?.pembayaran)
    ? invoice.pembayaran
    : (safeDb.pembayaran_invoice || []).filter((p) => String(p.invoice_id) === String(invoice?.id));

  const payments = rawPayments
    .map((p) => ({
      ...p,
      tanggal_bayar: String(p.tanggal_bayar || p.created_at || '-').slice(0, 10),
      metode: p.metode_bayar || p.metode_pembayaran || '-',
      keterangan: p.catatan || p.keterangan || 'Pembayaran Tagihan',
      nominal: Number(p.jumlah_bayar ?? p.nominal ?? 0),
      status: p.status || 'Lunas',
    }))
    .sort((a, b) => (a.angsuran_ke || 0) - (b.angsuran_ke || 0));

  const statusDocRaw = String(invoice?.status_dokumen || 'Terbit').toLowerCase();
  const statusPayRaw = String(invoice?.status_pembayaran || '').toLowerCase();
  const isCancelled = ['batal', 'dibatalkan', 'cancelled'].includes(statusDocRaw);

  const totalTerbayar =
    invoice?.jumlah_terbayar != null
      ? Number(invoice.jumlah_terbayar)
      : invoice?.sisa_tagihan != null
        ? Math.max(0, grandTotal - Number(invoice.sisa_tagihan))
        : payments.reduce((sum, p) => sum + p.nominal, 0);

  const isPaid =
    !isCancelled &&
    (invoice?.is_lunas === true ||
      ['lunas', 'paid'].includes(statusPayRaw) ||
      (grandTotal > 0 && invoice?.sisa_tagihan != null && Number(invoice.sisa_tagihan) <= 0) ||
      (grandTotal > 0 && totalTerbayar >= grandTotal));

  const sisaTagihan = isPaid ? 0 : Math.max(0, grandTotal - totalTerbayar);
  const isOverdue = !isPaid && !isCancelled && Boolean(dueDate) && dueDate < todayISO();

  // 7. Rekening Bank Pembayaran
  let selectedBanks = [];
  if (Array.isArray(invoice?.banks) && invoice.banks.length > 0) {
    selectedBanks = invoice.banks.map((b) => ({
      nama: b.nama_bank || b.nama || 'Bank',
      no_rekening: b.no_rekening || '-',
      atas_nama: b.atas_nama_rekening || b.atas_nama || '-',
    }));
  } else {
    const companyBanks = getActiveCompanyBanks(safeDb);
    const selectedIds = resolveInvoiceBankIds(invoice, safeDb);
    selectedBanks = companyBanks
      .filter((b) => selectedIds.some((id) => String(id) === String(b.id)))
      .map((b) => ({
        nama: b.nama_bank || b.nama || 'Bank',
        no_rekening: b.no_rekening || '-',
        atas_nama: b.atas_nama_rekening || b.atas_nama || '-',
      }));
  }

  return {
    comp,
    outlet,
    sales,
    nomorOrder,
    nomorInvoice,
    tanggalTerbit,
    dueDate,
    grandTotal,
    ppnPct,
    totalDpp,
    nominalPpn,
    details,
    payments,
    isCancelled,
    isPaid,
    isOverdue,
    totalTerbayar,
    sisaTagihan,
    selectedBanks,
    metodeRaw: String(invoice?.metode_pembayaran || 'Cash'),
  };
}

export function openInvoicePdf(invoice, db = {}) {
  if (!invoice) return false;
  const ctx = resolveInvoiceContext(invoice, db);
  const {
    comp,
    outlet,
    sales,
    nomorOrder,
    nomorInvoice,
    tanggalTerbit,
    dueDate,
    grandTotal,
    ppnPct,
    totalDpp,
    nominalPpn,
    details,
    payments,
    isCancelled,
    isPaid,
    isOverdue,
    totalTerbayar,
    sisaTagihan,
    selectedBanks,
    metodeRaw,
  } = ctx;

  const metode = metodeRaw.toLowerCase();

  const syaratText = (() => {
    switch (metode) {
      case 'transfer':
      case 'transfer bank': {
        if (selectedBanks.length === 1) {
          const b = selectedBanks[0];
          return `Transfer ke <b>${esc(b.nama)}</b>, No. Rekening <b>${esc(b.no_rekening)}</b> a.n. <b>${esc(b.atas_nama)}</b>.`;
        }
        if (selectedBanks.length > 1) {
          return `Transfer ke salah satu <b>Rekening Pembayaran Perusahaan</b> yang tercantum di bawah dokumen ini.`;
        }
        return 'Transfer bank.';
      }
      case 'termin':
        return `Pembayaran tempo <b>${invoice.termin_hari || 14} hari</b> — jatuh tempo <b>${esc(dueDate || '-')}</b>.`;
      case 'cicilan':
        return `Pembayaran mengangsur sesuai jadwal angsuran di bawah.`;
      case 'konsinyasi':
        return `Konsinyasi — penagihan mengikuti hasil stock-take (jumlah barang terjual).`;
      default:
        return esc(metodeRaw || 'Pembayaran tunai saat penyerahan barang.');
    }
  })();

  const statusText = isCancelled
    ? 'DIBATALKAN'
    : isPaid
      ? 'LUNAS'
      : isOverdue
        ? 'JATUH TEMPO'
        : totalTerbayar > 0
          ? 'SEBAGIAN DIBAYAR'
          : 'BELUM LUNAS';

  const statusColor = isCancelled
    ? '#64748b'
    : isPaid
      ? '#16a34a'
      : isOverdue
        ? '#dc2626'
        : '#f59e0b';

  const rows = details.length
    ? details
        .map(
          (it, ix) => `
      <tr>
        <td class="c">${ix + 1}</td>
        <td><b>${esc(it.nama)}</b><br/><small style="color:#64748b">${esc(it.sku)}</small></td>
        <td class="c">${it.qty} ${esc(it.satuan)}</td>
        <td class="r">${formatRupiah(it.harga_satuan)}</td>
        <td class="r"><b>${formatRupiah(it.subtotal)}</b></td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="5" class="c" style="color:#64748b">Tidak ada rincian barang.</td></tr>`;

  const installmentTable =
    metode === 'cicilan' && payments.length
      ? `
    <h3>Jadwal Angsuran</h3>
    <table>
      <thead><tr><th>Angsuran</th><th class="r">Nominal</th><th class="c">Jatuh Tempo</th><th class="c">Metode / Tgl Bayar</th><th class="c">Status</th></tr></thead>
      <tbody>
        ${payments
          .map(
            (a) => `
          <tr>
            <td>Angsuran ${a.angsuran_ke || '-'}</td>
            <td class="r">${formatRupiah(a.nominal)}</td>
            <td class="c">${esc(a.jatuh_tempo || '-')}</td>
            <td class="c">${['lunas', 'paid'].includes(String(a.status).toLowerCase()) ? `${esc(a.metode)} (${esc(a.tanggal_bayar)})` : '-'}</td>
            <td class="c">${['lunas', 'paid'].includes(String(a.status).toLowerCase()) ? '<b style="color:#16a34a">LUNAS</b>' : esc(a.status || 'Belum Bayar')}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`
      : '';

  const paidRows = payments.filter((p) =>
    ['lunas', 'paid'].includes(String(p.status || 'Lunas').toLowerCase())
  );
  const paymentTable = paidRows.length
    ? `
    <h3>Riwayat Pembayaran Diterima</h3>
    <table>
      <thead>
        <tr>
          <th class="c">Waktu</th>
          <th>Metode</th>
          <th>Keterangan</th>
          <th class="r">Nominal</th>
        </tr>
      </thead>
      <tbody>
        ${paidRows
          .map(
            (p) => `
          <tr>
            <td class="c">${esc(p.tanggal_bayar)}</td>
            <td>${esc(p.metode)}</td>
            <td><b>${esc(p.keterangan)}</b></td>
            <td class="r" style="color:#16a34a"><b>${formatRupiah(p.nominal)}</b></td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`
    : '';

  const bankFooter = selectedBanks.length
    ? `
    <div class="banks">
      <b>Rekening Pembayaran Resmi Perusahaan:</b><br/>
      ${selectedBanks
        .map(
          (b) =>
            `• <b>${esc(b.nama)}</b> — No. Rek: <b>${esc(b.no_rekening)}</b> a.n. ${esc(b.atas_nama)}`
        )
        .join('<br/>')}
    </div>`
    : '';

  const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"/>
<title>Invoice ${esc(nomorInvoice)}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;font-size:12.5px;margin:32px;max-width:780px}
  .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #dc2626;padding-bottom:14px}
  .comp small{color:#64748b}
  .title{text-align:right}
  .title h1{margin:0;color:#dc2626;font-size:26px;letter-spacing:2px}
  .meta{font-size:11.5px;text-align:right;color:#334155;line-height:1.6}
  .to{margin:18px 0 4px;padding:10px 14px;background:#fef2f2;border-radius:8px;line-height:1.5}
  table{width:100%;border-collapse:collapse;margin-top:10px;font-size:11.5px}
  th,td{border:1px solid #cbd5e1;padding:7px 9px}
  th{background:#f1f5f9;text-align:left}
  h3{margin:18px 0 4px;font-size:12.5px;color:#0f172a}
  .c{text-align:center}.r{text-align:right}
  .totals{margin-top:14px;width:320px;margin-left:auto;font-size:12px}
  .totals div{display:flex;justify-content:space-between;padding:4px 0}
  .grand{font-weight:800;font-size:15px;color:#dc2626;border-top:2px solid #dc2626;margin-top:4px;padding-top:6px}
  .stamp{display:inline-block;padding:6px 18px;border:3px solid ${statusColor};color:${statusColor};border-radius:8px;font-size:18px;font-weight:800;letter-spacing:2px;margin:10px 0}
  .banks{margin-top:14px;padding:10px 14px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:8px;font-size:11px;line-height:1.6}
  .tnc{margin-top:16px;font-size:11px;color:#334155;line-height:1.6}
  .sign{display:flex;justify-content:space-between;margin-top:56px;text-align:center;font-size:11.5px}
  .foot{margin-top:28px;border-top:1px solid #e2e8f0;padding-top:8px;font-size:10px;color:#94a3b8;text-align:center}
  @media print{body{margin:12mm}}
</style></head><body>
  <div class="head">
    <div class="comp">
      ${comp.logo ? `<img src="${esc(comp.logo)}" style="max-height:56px;display:block;margin-bottom:6px"/>` : ''}
      <div style="font-size:17px;font-weight:800">${esc(comp.nama)}</div>
      <small>${esc(comp.alamat)}</small><br/>
      <small>${esc(comp.telepon)} • ${esc(comp.email)}</small><br/>
      <small>NPWP: ${esc(comp.npwp)}</small>
    </div>
    <div class="title">
      <h1>INVOICE</h1>
      <div class="meta">
        No: <b>${esc(nomorInvoice)}</b><br/>
        Tanggal Terbit: <b>${esc(tanggalTerbit)}</b><br/>
        Jatuh Tempo: <b>${esc(dueDate || '-')}</b><br/>
        Order: <b>${esc(nomorOrder)}</b>
      </div>
    </div>
  </div>

  <div class="to">
    <b>Kepada Yth.</b><br/>
    <b>${esc(outlet.nama)}</b>${outlet.pemilik ? ` — ${esc(outlet.pemilik)}` : ''}<br/>
    ${outlet.alamat ? `${esc(outlet.alamat)}` : ''}${outlet.telepon ? ` • ${esc(outlet.telepon)}` : ''}
  </div>

  <div class="stamp">${statusText}</div>

  <table>
    <thead><tr><th class="c" style="width:36px">#</th><th>Produk</th><th class="c">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal (DPP)</span><b>${formatRupiah(totalDpp)}</b></div>
    <div><span>PPN ${ppnPct}%</span><b>${formatRupiah(nominalPpn)}</b></div>
    <div class="grand"><span>TOTAL TAGIHAN</span><span>${formatRupiah(grandTotal)}</span></div>
    <div><span>Sudah Dibayar</span><b style="color:#16a34a">${formatRupiah(totalTerbayar)}</b></div>
    <div><span>Sisa Tagihan</span><b style="color:${sisaTagihan > 0 ? '#d97706' : '#16a34a'}">${formatRupiah(sisaTagihan)}</b></div>
  </div>

  <div class="tnc">
    <b>Syarat Pembayaran:</b> ${syaratText}<br/>
    ${dueDate ? `<b>Batas Jatuh Tempo Pembayaran:</b> ${esc(dueDate)}<br/>` : ''}
    ${isPaid ? `<b>Status: Pembayaran telah diterima lunas.</b>` : ''}
  </div>

  ${installmentTable}
  ${paymentTable}
  ${bankFooter}

  <div class="sign">
    <div>Hormat kami,<br/><br/><br/><b>${esc(sales.nama)}</b><br/>Sales Pengampu</div>
    <div>Diterima oleh,<br/><br/><br/><b>${esc(outlet.nama)}</b><br/>Pelanggan</div>
  </div>

  <div class="foot">Dokumen digenerate otomatis oleh Web SFA — ${esc(comp.nama)}.</div>
</body></html>`;

  const w = window.open('', '_blank', 'width=860,height=940');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
  return true;
}

export function shareInvoiceWhatsApp(invoice, db = {}) {
  if (!invoice) return;
  const ctx = resolveInvoiceContext(invoice, db);
  const {
    comp,
    outlet,
    sales,
    nomorOrder,
    nomorInvoice,
    tanggalTerbit,
    dueDate,
    grandTotal,
    totalTerbayar,
    sisaTagihan,
    details,
    isCancelled,
    isPaid,
    isOverdue,
    selectedBanks,
    metodeRaw,
  } = ctx;

  const statusLabel = isCancelled
    ? 'DIBATALKAN'
    : isPaid
      ? 'LUNAS'
      : isOverdue
        ? 'JATUH TEMPO'
        : totalTerbayar > 0
          ? 'SEBAGIAN DIBAYAR'
          : 'BELUM LUNAS';

  const itemLines = details.length
    ? [
        '*Rincian Barang:*',
        ...details.map(
          (it, idx) =>
            `${idx + 1}. ${it.nama} (${it.qty}${it.satuan ? ` ${it.satuan}` : ''}) — ${formatRupiah(it.subtotal)}`
        ),
      ]
    : [];

  const bankLines =
    !isPaid && selectedBanks.length
      ? [
          '*Rekening Pembayaran:*',
          ...selectedBanks.map((b) => `- ${b.nama}: ${b.no_rekening} (a.n. ${b.atas_nama})`),
        ]
      : [];

  const msg = [
    `*INVOICE ${nomorInvoice}*`,
    comp.nama && comp.nama !== 'Perusahaan Distribusi' ? `Dari: *${comp.nama}*` : '',
    `Kepada: *${outlet.nama}*`,
    nomorOrder !== '-' ? `No. Order: ${nomorOrder}` : '',
    `Tanggal Terbit: ${tanggalTerbit}`,
    dueDate ? `Jatuh Tempo: *${dueDate}*` : '',
    `Sales Pengampu: ${sales.nama}`,
    `Metode Pembayaran: ${metodeRaw}`,
    '',
    ...itemLines,
    itemLines.length ? '' : '',
    `Total Tagihan: *${formatRupiah(grandTotal)}*`,
    `Sudah Dibayar: ${formatRupiah(totalTerbayar)}`,
    `Sisa Tagihan: *${formatRupiah(sisaTagihan)}*`,
    `Status: *${statusLabel}*`,
    ...(bankLines.length ? ['', ...bankLines] : []),
    '',
    '_(Dokumen PDF lengkap dapat diunduh dari aplikasi SFA)_',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
}