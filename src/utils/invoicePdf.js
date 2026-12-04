import { formatRupiah, todayISO } from './helpers';
import { getActiveCompanyBanks, resolveInvoiceBankIds } from './invoiceUtils';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export function openInvoicePdf(invoice, db) {
  const comp = (db.perusahaan || [])[0] || {};
  const outlet = (db.outlets || []).find((o) => o.id === invoice.outlet_id) || {};
  const sales = (db.sales || []).find((s) => s.id === invoice.sales_id) || {};
  const order = (db.orders || []).find((o) => o.id === invoice.order_id) || {};

  const companyBanks = getActiveCompanyBanks(db);
  const selectedIds = resolveInvoiceBankIds(invoice, db);
  const selectedBanks = companyBanks.filter((b) =>
    selectedIds.some((id) => String(id) === String(b.id))
  );

  const dueDate = invoice.jatuh_tempo || null;
  const metode = String(invoice.metode_pembayaran || 'Cash').toLowerCase();

  const syaratText = (() => {
    switch (metode) {
      case 'transfer': {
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
        return 'Pembayaran tunai saat penyerahan barang.';
    }
  })();

  const statusPay = invoice.status_pembayaran || 'Belum Lunas';
  const statusDoc = invoice.status_dokumen || 'Terbit';
  const isOverdue = statusPay !== 'Lunas' && statusDoc !== 'Batal' && dueDate && dueDate < todayISO();

  const statusText = statusDoc === 'Batal' ? 'DIBATALKAN'
    : statusPay === 'Lunas' ? 'LUNAS'
      : (isOverdue ? 'JATUH TEMPO' : statusPay.toUpperCase());

  const statusColor = statusDoc === 'Batal' ? '#64748b'
    : statusPay === 'Lunas' ? '#16a34a'
      : (isOverdue ? '#dc2626' : '#f59e0b');

  /* Baris item dari invoice_details + produk + satuan */
  const details = (db.invoice_details || []).filter((d) => d.invoice_id === invoice.id);
  const rows = details.map((it, ix) => {
    const prod = (db.produk || []).find((p) => p.id === it.produk_id) || {};
    const sat = (db.satuan || []).find((s) => s.id === it.satuan_id) || {};
    return `
    <tr>
      <td class="c">${ix + 1}</td>
      <td>${esc(prod.nama || '-')}<br/><small>${esc(prod.sku || '-')}</small></td>
      <td class="c">${it.qty} ${esc(sat.nama || '')}</td>
      <td class="r">${formatRupiah(it.harga_satuan)}</td>
      <td class="r">${formatRupiah(it.subtotal)}</td>
    </tr>`;
  }).join('');

  /* Jadwal & Riwayat Pembayaran dari pembayaran_invoice */
  const payments = (db.pembayaran_invoice || [])
    .filter((p) => p.invoice_id === invoice.id)
    .sort((a, b) => (a.angsuran_ke || 0) - (b.angsuran_ke || 0));

  const installmentTable = metode === 'cicilan' && payments.length ? `
    <h3>Jadwal Angsuran</h3>
    <table>
      <thead><tr><th>Angsuran</th><th class="r">Nominal</th><th class="c">Jatuh Tempo</th><th class="c">Metode / Tgl Bayar</th><th class="c">Status</th></tr></thead>
      <tbody>
        ${payments.map((a) => `
          <tr>
            <td>Angsuran ${a.angsuran_ke}</td>
            <td class="r">${formatRupiah(a.nominal)}</td>
            <td class="c">${esc(a.jatuh_tempo || '-')}</td>
            <td class="c">${a.status === 'Lunas' ? `${esc(a.metode_pembayaran || '-')} (${esc(a.tanggal_bayar || '-')})` : '-'}</td>
            <td class="c">${a.status === 'Lunas' ? '<b style="color:#16a34a">LUNAS</b>' : esc(a.status || 'Belum Bayar')}</td>
          </tr>`).join('')}
      </tbody>
    </table>` : '';

  const paidRows = payments.filter((p) => p.status === 'Lunas');
  const paymentTable = paidRows.length ? `
    <h3>Riwayat Pembayaran</h3>
    <table>
      <thead>
        <tr>
          <th class="c">Tanggal Bayar</th>
          <th>Keterangan</th>
          <th class="c">Metode</th>
          <th class="r">Nominal</th>
        </tr>
      </thead>
      <tbody>
        ${paidRows.map((p) => `
          <tr>
            <td class="c">${esc(p.tanggal_bayar || p.created_at || '-')}</td>
            <td><b>${esc(p.keterangan || 'Pembayaran')}</b></td>
            <td class="c">${esc(p.metode_pembayaran || '-')}</td>
            <td class="r">${formatRupiah(p.nominal)}</td>
          </tr>`).join('')}
      </tbody>
    </table>` : '';

  const bankFooter = selectedBanks.length ? `
    <div class="banks">
      <b>Rekening Pembayaran Resmi Perusahaan:</b><br/>
      ${selectedBanks.map((b) => `• <b>${esc(b.nama)}</b> — No. Rek: <b>${esc(b.no_rekening)}</b> a.n. ${esc(b.atas_nama)}`).join('<br/>')}
    </div>` : '';

  const html = `<!doctype html>
<html lang="id"><head><meta charset="utf-8"/>
<title>Invoice ${esc(invoice.no_invoice)}</title>
<style>
  *{box-sizing:border-box}
  body{font-family:'Segoe UI',Arial,sans-serif;color:#0f172a;font-size:12.5px;margin:32px;max-width:780px}
  .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #dc2626;padding-bottom:14px}
  .comp small{color:#64748b}
  .title{text-align:right}
  .title h1{margin:0;color:#dc2626;font-size:26px;letter-spacing:2px}
  .meta{font-size:11.5px;text-align:right;color:#334155;line-height:1.6}
  .to{margin:18px 0 4px;padding:10px 14px;background:#fef2f2;border-radius:8px}
  table{width:100%;border-collapse:collapse;margin-top:12px;font-size:11.5px}
  th,td{border:1px solid #cbd5e1;padding:7px 9px}
  th{background:#f1f5f9;text-align:left}
  .c{text-align:center}.r{text-align:right}
  .totals{margin-top:14px;width:310px;margin-left:auto;font-size:12px}
  .totals div{display:flex;justify-content:space-between;padding:4px 0}
  .grand{font-weight:800;font-size:15px;color:#dc2626;border-top:2px solid #dc2626;margin-top:4px;padding-top:6px}
  .stamp{display:inline-block;padding:6px 18px;border:3px solid ${statusColor};color:${statusColor};border-radius:8px;font-size:18px;font-weight:800;letter-spacing:2px;margin:10px 0}
  .banks{margin-top:14px;padding:10px 14px;background:#f8fafc;border:1px dashed #94a3b8;border-radius:8px;font-size:11px;line-height:1.6}
  .tnc{margin-top:16px;font-size:11px;color:#334155}
  .sign{display:flex;justify-content:space-between;margin-top:56px;text-align:center;font-size:11.5px}
  .foot{margin-top:28px;border-top:1px solid #e2e8f0;padding-top:8px;font-size:10px;color:#94a3b8;text-align:center}
  @media print{body{margin:12mm}}
</style></head><body>
  <div class="head">
    <div class="comp">
      ${comp.logo ? `<img src="${comp.logo}" style="max-height:56px;display:block;margin-bottom:6px"/>` : ''}
      <div style="font-size:17px;font-weight:800">${esc(comp.nama || 'Perusahaan Distribusi')}</div>
      <small>${esc(comp.alamat || '-')}</small><br/>
      <small>${esc(comp.telepon || '-')} • ${esc(comp.email || '-')}</small><br/>
      <small>NPWP: ${esc(comp.npwp || '-')}</small>
    </div>
    <div class="title">
      <h1>INVOICE</h1>
      <div class="meta">
        No: <b>${esc(invoice.no_invoice)}</b><br/>
        Tanggal Terbit: ${esc(invoice.tanggal_terbit)}<br/>
        Jatuh Tempo: <b>${esc(dueDate || '-')}</b><br/>
        Order: <b>${esc(order.no_order || '-')}</b>
      </div>
    </div>
  </div>

  <div class="to">
    <b>Kepada Yth.</b><br/>
    ${esc(outlet.nama || '-')} — ${esc(outlet.pemilik || '')}<br/>
    ${esc(outlet.alamat || '')}${outlet.telepon ? ` • ${esc(outlet.telepon)}` : ''}
  </div>

  <div class="stamp">${statusText}</div>

  <table>
    <thead><tr><th>#</th><th>Produk</th><th class="c">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>

  <div class="totals">
    <div><span>Subtotal (DPP)</span><b>${formatRupiah(invoice.total_dpp)}</b></div>
    <div><span>PPN ${Number(invoice.persentase_ppn ?? 11)}%</span><b>${formatRupiah(invoice.nominal_ppn)}</b></div>
    <div class="grand"><span>TOTAL</span><span>${formatRupiah(invoice.total_tagihan)}</span></div>
  </div>

  <div class="tnc">
    <b>Syarat Pembayaran:</b> ${syaratText}<br/>
    ${dueDate ? `<b>Batas Jatuh Tempo Pembayaran:</b> ${esc(dueDate)}<br/>` : ''}
    ${statusPay === 'Lunas' ? `<b>Pembayaran telah diterima lunas.</b>` : ''}
  </div>

  ${installmentTable}
  ${paymentTable}
  ${bankFooter}

  <div class="sign">
    <div>Hormat kami,<br/><br/><br/><b>${esc(sales.nama || '-')}</b><br/>Sales</div>
    <div>Diterima oleh,<br/><br/><br/><b>${esc(outlet.nama || '-')}</b><br/>Pelanggan</div>
  </div>

  <div class="foot">Dokumen digenerate otomatis oleh Web SFA — ${esc(comp.nama || 'Web SFA')}.</div>
</body></html>`;

  const w = window.open('', '_blank', 'width=860,height=940');
  if (!w) return false;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
  return true;
}

export function shareInvoiceWhatsApp(invoice, db) {
  const outlet = (db.outlets || []).find((o) => o.id === invoice.outlet_id) || {};
  const companyBanks = getActiveCompanyBanks(db);
  const selectedIds = resolveInvoiceBankIds(invoice, db);
  const selectedBanks = companyBanks.filter((b) =>
    selectedIds.some((id) => String(id) === String(b.id))
  );
  const dueDate = invoice.jatuh_tempo || null;

  const bankLines = selectedBanks.length
    ? ['*Rekening Pembayaran:*', ...selectedBanks.map((b) => `- ${b.nama}: ${b.no_rekening} (a.n. ${b.atas_nama})`)]
    : [];

  const msg = [
    `*INVOICE ${invoice.no_invoice}*`,
    `Kepada: ${outlet.nama || '-'}`,
    `Tanggal Terbit: ${invoice.tanggal_terbit}`,
    dueDate ? `Jatuh Tempo: *${dueDate}*` : '',
    `Total: *${formatRupiah(invoice.total_tagihan)}*`,
    `Status: ${invoice.status_pembayaran === 'Lunas' ? 'LUNAS' : (invoice.status_pembayaran || 'Belum Lunas')}`,
    ...bankLines,
    '',
    '(Dokumen PDF lengkap dapat diunduh dari aplikasi SFA)',
  ].filter(Boolean).join('\n');
  window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
}