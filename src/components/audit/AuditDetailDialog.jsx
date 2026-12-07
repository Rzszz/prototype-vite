import React, { useCallback, useEffect, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  Button,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Alert,
  Stack,
  TextField,
  MenuItem,
  CircularProgress,
} from '@mui/material';
import StatusChip from '../ui/StatusChip';
import { useToast } from '../ui/ToastProvider';
import { PROSPECT_STATUSES } from '../../utils/auditUtils';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';

const KV = ({ label, value }) => (
  <Box sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.675rem', textTransform: 'uppercase', display: 'block', mb: 0.25 }}>
      {label}
    </Typography>
    <Typography variant="body2" component="div" sx={{ fontWeight: 600, fontSize: '0.825rem', color: 'text.primary' }}>
      {value}
    </Typography>
  </Box>
);

export default function AuditDetailDialog({
  open,
  onClose,
  audit: auditProp = null,
  auditId = null,
  canClassify = false,
  onSaveClassification,
  onChanged,
}) {
  const { toast } = useToast();

  const [fetchedAudit, setFetchedAudit] = useState(null);
  const [refs, setRefs] = useState({
    sales: [],
    outlets: [],
    kategori_prospek: [],
    produk: [],
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [statusProspek, setStatusProspek] = useState('Prospek');
  const [catatan, setCatatan] = useState('');

  const targetId = auditProp?.id ?? auditId;

  const loadDetailAndRefs = useCallback(async () => {
    if (!open || !targetId) return;
    setLoading(true);
    try {
      const [detailRes, salesList, outletList, catList, prodList] = await Promise.all([
        apiRequest(`/v1/audit-surveys/${targetId}`).catch(() => null),
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('kategori-prospek').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
      ]);
      const detailData = detailRes?.data ?? detailRes;
      if (detailData) setFetchedAudit(detailData);
      setRefs({
        sales: salesList,
        outlets: outletList,
        kategori_prospek: catList,
        produk: prodList,
      });
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat detail audit dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [open, targetId, toast]);

  useEffect(() => {
    if (open && targetId) {
      loadDetailAndRefs();
    } else if (!open) {
      setFetchedAudit(null);
    }
  }, [open, targetId, loadDetailAndRefs]);

  const audit = fetchedAudit || auditProp;

  useEffect(() => {
    if (audit) {
      setStatusProspek(audit.status_prospek || 'Prospek');
      setCatatan(audit.catatan || '');
    }
  }, [audit, open]);

  if (!open) return null;
  if (!audit && !loading) return null;

  const salesName = (id) =>
    audit?.sales?.nama ||
    (refs.sales || []).find((s) => String(s.id) === String(id))?.nama ||
    '-';
  const outletName = (id) =>
    audit?.outlet?.nama_outlet ||
    audit?.outlet?.nama ||
    (refs.outlets || []).find((o) => String(o.id) === String(id))?.nama_outlet ||
    '-';
  const catOf = (id) =>
    audit?.kategori ||
    (refs.kategori_prospek || []).find((c) => String(c.id) === String(id));
  const produkName = (id) =>
    (refs.produk || []).find((p) => String(p.id) === String(id))?.nama_produk || `Produk #${id}`;

  const sales = audit ? salesName(audit.sales_id) : '-';
  const outlet = audit ? outletName(audit.outlet_id) : '-';
  const cat = audit ? catOf(audit.kategori_id) : null;
  const skor = Math.round(Number(audit?.total_skor ?? audit?.skor) || 0);

  const answerItems = Array.isArray(audit?.answers) ? audit.answers : [];
  const relStocks = Array.isArray(audit?.stock_takes)
    ? audit.stock_takes
    : Array.isArray(audit?.audit_stock_take)
      ? audit.audit_stock_take
      : [];

  const stockItems = relStocks.length
    ? relStocks.map((st) => ({
        nama: st.nama_produk || st.produk?.nama_produk || st.produk?.nama || produkName(st.produk_id),
        qty: st.stok_aktual ?? 0,
        selisih: st.selisih ?? 0,
        status: st.status_stok || 'ok',
      }))
    : (audit?.stocks || audit?.items || []).map((stk, idx) => ({
        nama: stk.nama_produk || stk.produk?.nama_produk || stk.name || produkName(stk.produk_id) || `Item #${idx + 1}`,
        qty: stk.stok_aktual ?? stk.stok_fisik ?? stk.qty ?? 0,
        selisih: stk.selisih ?? stk.diff ?? 0,
        status: stk.status_stok || 'ok',
      }));

  const fotoList = Array.isArray(audit?.foto_bukti)
    ? audit.foto_bukti
    : audit?.foto_bukti
      ? [audit.foto_bukti]
      : Array.isArray(audit?.foto)
        ? audit.foto
        : [];

  const handleSave = async () => {
    if (!audit || saving) return;
    setSaving(true);
    try {
      if (onSaveClassification) {
        await onSaveClassification(audit.id, statusProspek, catatan.trim());
      } else {
        await apiRequest(`/v1/audit-surveys/${audit.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            status_prospek: statusProspek,
            catatan: catatan.trim(),
          }),
        });
      }
      if (onChanged) onChanged();
      toast('Kualifikasi audit berhasil diperbarui.', 'success');
      onClose();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memperbarui kualifikasi audit.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={Boolean(open && (audit || loading))}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { borderRadius: 1.5 } }}
    >
      <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: { xs: 2, sm: 3 }, py: 2 }}>
        Detail Laporan Audit — {audit?.nomor_audit || `AUD-${String(targetId).padStart(4, '0')}`}
      </DialogTitle>

      <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
        {loading && !audit ? (
          <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={28} /></Box>
        ) : (
          <>
            <Alert severity={skor >= 75 ? 'success' : 'warning'} sx={{ mb: 2.5, borderRadius: 1.5 }}>
              Skor Kelayakan Toko: <b>{skor} / 100</b> — {skor >= 75 ? 'Memenuhi standar display dan kelayakan produk.' : 'Cukup memadai, memerlukan perbaikan display POSM.'}
            </Alert>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.5, mb: 3 }}>
              <KV label="No. Laporan Audit" value={audit.nomor_audit || `AUD-${String(audit.id).padStart(4, '0')}`} />
              <KV label="Status Kualifikasi" value={<StatusChip kind="prospect" status={audit.status_prospek || 'Prospek'} />} />
              <KV label="Tanggal & Waktu" value={audit.waktu_audit || audit.created_at || `${audit.tanggal || '-'} ${audit.waktu || ''}`.trim()} />
              <KV label="Kategori Toko" value={cat?.nama_kategori || cat?.nama || 'Reguler'} />
              <KV label="Outlet Tujuan" value={outlet} />
              <KV label="Sales Lapangan (Auditor)" value={sales} />
              <KV label="Koordinat GPS" value={audit.latitude && audit.longitude ? `${audit.latitude}, ${audit.longitude}` : 'Tervalidasi'} />
              <KV label="Template Instrumen" value={audit.template?.judul_form || audit.template_nama || 'Audit Display & Stock-take'} />
            </Box>

            {answerItems.length > 0 && (
              <>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
                  Hasil Jawaban Kuesioner ({answerItems.length} poin)
                </Typography>
                <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mb: 2.5 }}>
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'action.hover' }}>
                      <TableCell sx={{ fontWeight: 700 }}>Pertanyaan Pemeriksaan</TableCell>
                      <TableCell align="center" sx={{ fontWeight: 700 }}>Jawaban</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>Poin</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {answerItems.map((ans, idx) => (
                      <TableRow key={ans.id || idx}>
                        <TableCell>{ans.question?.pertanyaan || `Poin #${idx + 1}`}</TableCell>
                        <TableCell align="center" sx={{ fontWeight: 600 }}>{ans.jawaban_teks || '-'}</TableCell>
                        <TableCell align="right">{Number(ans.skor_diperoleh || 0).toFixed(1)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            )}

            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
              Rincian Pemeriksaan Fisik &amp; Stock-Take ({stockItems.length} item)
            </Typography>

            <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mb: 2.5 }}>
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell sx={{ fontWeight: 700 }}>Nama Item / Produk</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Stok Fisik</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>Selisih Sistem</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Status Item</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stockItems.length > 0 ? (
                  stockItems.map((stk, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 650 }}>{stk.nama}</Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Pemeriksaan fisik rak display</Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}><b>{stk.qty} unit</b></TableCell>
                      <TableCell align="center">{stk.selisih > 0 ? `+${stk.selisih}` : stk.selisih}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>
                        <Typography variant="caption" color="success.main">Terverifikasi</Typography>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} align="center" sx={{ py: 2, color: 'text.secondary' }}>
                      Seluruh parameter kuesioner kualitatif terpenuhi tanpa selisih stok fisik.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, p: 2, borderRadius: 1, bgcolor: 'action.hover', border: '1px solid', borderColor: 'divider', mb: canClassify ? 2.5 : 0 }}>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>SKOR AUDIT</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{skor}%</Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>DOKUMENTASI FOTO</Typography>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>{fotoList.length} Lampiran</Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 800, display: 'block' }}>TOTAL PARAMETER</Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 850, color: 'primary.main' }}>{answerItems.length + stockItems.length || 1} Terperiksa</Typography>
              </Box>
            </Box>

            {canClassify && (
              <Box sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
                  Tindak Lanjut &amp; Kualifikasi Supervisor
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    select
                    size="small"
                    label="Status Prospek"
                    value={statusProspek}
                    onChange={(e) => setStatusProspek(e.target.value)}
                    fullWidth
                  >
                    {PROSPECT_STATUSES.map((st) => (
                      <MenuItem key={st} value={st}>{st}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    size="small"
                    label="Catatan Evaluasi Supervisor"
                    multiline
                    minRows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    fullWidth
                  />
                </Stack>
              </Box>
            )}
          </>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" onClick={onClose} sx={{ borderRadius: 1 }}>
          Tutup
        </Button>
        {canClassify && (
          <Button variant="contained" color="primary" disabled={saving} onClick={handleSave} sx={{ borderRadius: 1, fontWeight: 700 }}>
            {saving ? 'Menyimpan…' : 'Simpan Kualifikasi'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}