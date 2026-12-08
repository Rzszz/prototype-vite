import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';

import { useToast } from '../ui/ToastProvider';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';
import {
  formatChecklistAnswer,
  getOutletStockHealth,
  formatStockMovement,
  PROSPECT_STATUSES,
  normalizeProspectStatus,
} from '../../utils/auditUtils';
import StatusChip from './StatusChipMobile';

const KV = ({ label, value }) => (
  <Box sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
    <Typography
      variant="caption"
      sx={{
        fontWeight: 700,
        color: 'text.secondary',
        fontSize: '0.675rem',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
        display: 'block',
        mb: 0.25,
      }}
    >
      {label}
    </Typography>
    <Typography
      variant="body2"
      component="div"
      sx={{
        fontWeight: 600,
        fontSize: '0.825rem',
        color: 'text.primary',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {value}
    </Typography>
  </Box>
);

export default function AuditDetailDialog({ open, auditId, onClose, canClassify = false, onSaved }) {
  const { toast } = useToast();

  const [audit, setAudit] = useState(null);
  const [outlets, setOutlets] = useState([]);
  const [salesList, setSalesList] = useState([]);
  const [areas, setAreas] = useState([]);
  const [products, setProducts] = useState([]);
  const [prospectCategories, setProspectCategories] = useState([]);
  const [linkedProspect, setLinkedProspect] = useState(null);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(null);
  const [catId, setCatId] = useState('');
  const [status, setStatus] = useState('Prospek');

  const loadDetail = useCallback(async () => {
    if (!open || !auditId) return;
    setLoading(true);
    setPhotoIdx(null);
    try {
      const [auditRes, outList, slsList, areaList, prodList, catList, prospList] = await Promise.all([
        apiRequest(`/v1/audit-surveys/${auditId}`).catch(() => null),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('area-kerja').catch(() => []),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('kategori-prospek').catch(() => []),
        fetchReferenceList('prospek').catch(() => []),
      ]);

      const aData = auditRes?.data || auditRes;
      setAudit(aData || null);
      setOutlets(outList);
      setSalesList(slsList);
      setAreas(areaList);
      setProducts(prodList);
      setProspectCategories(catList);

      if (aData) {
        const outObj = aData.outlet || outList.find((o) => String(o.id) === String(aData.outlet_id));
        const outName = (outObj?.nama_outlet || outObj?.nama || '').toLowerCase();
        const foundProspect = prospList.find(
          (p) => outName && String(p.nama_toko || p.nama || '').toLowerCase() === outName
        ) || null;
        setLinkedProspect(foundProspect);

        const effectiveCatId = foundProspect?.kategori_prospek_id ?? foundProspect?.kategori_id ?? aData.kategori_id;
        const effectiveStatus = foundProspect?.status || aData.status_prospek || 'Prospek';
        setCatId(effectiveCatId ? String(effectiveCatId) : '');
        setStatus(normalizeProspectStatus(effectiveStatus));
      }
    } finally {
      setLoading(false);
    }
  }, [open, auditId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!open) return null;

  if (loading || !audit) {
    return (
      <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Laporan Audit</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            {loading ? 'Memuat detail laporan audit dari server...' : 'Data audit tidak ditemukan.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Tutup</Button>
        </DialogActions>
      </Dialog>
    );
  }

  const outlet = audit.outlet || outlets.find((o) => String(o.id) === String(audit.outlet_id)) || {};
  const outletName = outlet.nama_outlet || outlet.nama || outlet.name || '-';
  const salesObj = audit.sales || salesList.find((s) => String(s.id) === String(audit.sales_id)) || {};
  const salesName = salesObj.nama_sales || salesObj.nama || salesObj.name || '-';
  const areaObj = areas.find((a) => String(a.id) === String(outlet.area_kerja_id ?? outlet.area_id)) || {};
  const areaName = areaObj.nama_wilayah || areaObj.nama_area || areaObj.nama || '-';

  const produkName = (id) => {
    const p = products.find((item) => String(item.id) === String(id));
    return p?.nama_produk || p?.nama || `Produk #${id}`;
  };

  const effectiveCatId = linkedProspect?.kategori_prospek_id ?? linkedProspect?.kategori_id ?? audit.kategori_id;
  const effCat = prospectCategories.find((c) => String(c.id) === String(effectiveCatId));

  const skor = Math.round(Number(audit.total_skor ?? audit.skor_kepatuhan ?? audit.skor) || 0);
  const rawFoto = audit.foto_bukti ?? audit.foto;
  const photos = Array.isArray(rawFoto) ? rawFoto : rawFoto ? [rawFoto] : [];

  const relAnswers = Array.isArray(audit.answers) ? audit.answers : [];
  const checklistItems = relAnswers.length
    ? relAnswers.map((ans) => {
        const q = ans.question || {};
        const t = q.tipe_jawaban || ans.tipe_jawaban || 'scale_3';
        const weight = Math.max(1, Number(q.bobot_nilai ?? ans.bobot ?? 1));
        const maxPerUnit = t === 'scale_5' ? 5 : 3;
        return {
          questionId: ans.question_id ?? ans.id,
          item: q.pertanyaan || ans.pertanyaan_teks || '-',
          type: t,
          answer: ans.jawaban_teks ?? ans.jawaban,
          jawaban_teks: ans.jawaban_teks ?? ans.jawaban,
          score: Number(ans.skor_diperoleh ?? ans.skor_poin ?? 0),
          maxScore: maxPerUnit * weight,
          weight,
        };
      })
    : (audit.checklist || []);

  const relStocks = Array.isArray(audit.stock_takes) ? audit.stock_takes : [];
  const stockItems = relStocks.length
    ? relStocks.map((st) => ({
        productId: st.produk_id,
        name: st.produk?.nama_produk || produkName(st.produk_id),
        systemStock: st.stok_sistem ?? null,
        actualStock: st.stok_fisik ?? st.stok_aktual ?? 0,
        stockStatus: st.keterangan || st.status_stok,
      }))
    : (audit.stocks || []).map((x) => ({
        productId: x.produk_id ?? x.productId,
        name: x.nama_produk || x.name || '-',
        systemStock: x.stok_sistem ?? x.systemStock,
        actualStock: x.stok_fisik ?? x.stok_aktual ?? x.actualStock ?? 0,
        stockStatus: x.status_stok ?? x.stockStatus,
      }));

  const saveClassification = async () => {
    if (saving) return;
    if (!catId) {
      toast('Kategori prospek wajib dipilih.', 'warning');
      return;
    }
    setSaving(true);
    const cid = Number(catId);
    const normalizedStatus = normalizeProspectStatus(status);

    try {
      if (linkedProspect) {
        await apiRequest(`/v1/prospek/${linkedProspect.id}`, {
          method: 'PUT',
          body: JSON.stringify({ kategori_prospek_id: cid, status: normalizedStatus }),
        });
      } else {
        await apiRequest('/v1/prospek', {
          method: 'POST',
          body: JSON.stringify({
            nama_toko: outletName,
            nama_pemilik: outlet.nama_pemilik || outlet.pemilik || null,
            kontak: outlet.kontak || outlet.telepon || null,
            alamat: outlet.alamat || '-',
            area_kerja_id: Number(outlet.area_kerja_id ?? outlet.area_id),
            penanggung_jawab_sales_id: Number(audit.sales_id),
            kategori_prospek_id: cid,
            status: normalizedStatus,
            catatan: audit.catatan || null,
          }),
        });
      }

      toast('Klasifikasi tersimpan & terintegrasi dengan data Prospek.', 'success');
      await loadDetail();
      if (onSaved) onSaved();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan klasifikasi prospek.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            m: { xs: 0, sm: 2 },
            width: { xs: '100%', sm: 'auto' },
            maxWidth: { xs: '100%', sm: 'md' },
            borderRadius: { xs: 0, sm: 1 },
            borderTop: '1px solid',
            borderBottom: '1px solid',
            borderLeft: { xs: 'none', sm: '1px solid' },
            borderRight: { xs: 'none', sm: '1px solid' },
            borderColor: 'divider',
            boxShadow: { xs: 'none', sm: '0 12px 40px rgba(15,23,42,0.1)' },
          },
        }}
      >
        <DialogTitle
          sx={{
            fontWeight: 800,
            pr: 6,
            position: 'relative',
            pb: 1,
            px: { xs: 2, sm: 3 },
          }}
        >
          Laporan Audit
          <IconButton
            onClick={onClose}
            size="small"
            aria-label="Tutup"
            sx={{ position: 'absolute', right: 12, top: 12, bgcolor: 'action.hover' }}
          >
            <CloseRoundedIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent
          dividers
          sx={{ overflowX: 'hidden', px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3 } }}
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: 3,
              rowGap: 0.5,
              mb: 3,
            }}
          >
            <KV label="Outlet" value={outletName} />
            <KV label="Area Kerja" value={areaName} />
            <KV label="Sales Penanggung Jawab" value={salesName} />
            <KV label="Tanggal Audit" value={String(audit.waktu_audit || audit.tanggal_audit || audit.tanggal || '-').slice(0, 16)} />
            {effCat && (
              <KV label="Klasifikasi Prospek" value={effCat.nama_kategori || effCat.nama} />
            )}
            <KV
              label="Skor Kondisi Toko"
              value={
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" fontWeight={600}>{skor}/100</Typography>
                  <StatusChip
                    kind="active"
                    status={skor >= 75 ? 'active' : 'inactive'}
                    label={skor >= 75 ? 'Baik' : 'Perlu Evaluasi'}
                  />
                </Stack>
              }
            />
            <LinearProgress
              variant="determinate"
              value={skor}
              color={skor >= 75 ? 'success' : skor >= 50 ? 'warning' : 'error'}
              sx={{ height: 6, borderRadius: 1, mb: 0 }}
            />
          </Box>

          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25, fontSize: '0.85rem' }}>
            Jawaban Kuesioner Audit
          </Typography>
          <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden', mb: 2.5 }}>
            {checklistItems.map((c, idx) => {
              const type = c.type || 'scale_3';
              const maxS = Number(c.maxScore) || 3;
              const ratio = maxS > 0 ? (Number(c.score) || 0) / maxS : 1;
              return (
                <Stack
                  key={c.questionId || `${c.item}_${idx}`}
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={0.75}
                  sx={{
                    px: 1.5,
                    py: 1,
                    borderBottom: idx === checklistItems.length - 1 ? 'none' : '1px solid',
                    borderColor: 'divider',
                    bgcolor: idx % 2 === 0 ? 'transparent' : 'action.hover',
                  }}
                >
                  <Box sx={{ pr: 1 }}>
                    <Typography variant="body2" fontSize={13} fontWeight={500}>{c.item}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      Bobot: {c.weight}x {type !== 'text' ? `• Poin: ${c.score}/${maxS}` : ''}
                    </Typography>
                  </Box>
                  {type === 'text' ? (
                    <Typography variant="caption" fontWeight={600} sx={{ bgcolor: 'background.paper', px: 1, py: 0.4, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                      {formatChecklistAnswer(c)}
                    </Typography>
                  ) : (
                    <StatusChip
                      kind={ratio >= 0.8 ? 'active' : 'task'}
                      status={ratio >= 0.8 ? 'active' : ratio >= 0.5 ? 'pending' : 'failed'}
                      label={formatChecklistAnswer(c)}
                    />
                  )}
                </Stack>
              );
            })}
          </Box>

          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25, fontSize: '0.85rem' }}>
            Hasil Stock-Take Produk di Outlet
          </Typography>
          <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden', mb: 2.5 }}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell sx={{ fontWeight: 700, fontSize: 12 }}>Produk</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: 12 }}>Riwayat Toko</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontSize: 12 }}>Aktual Toko</TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700, fontSize: 12 }}>Status &amp; Pergerakan</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stockItems.map((x) => {
                  const actual = Number(x.actualStock ?? 0);
                  const health = getOutletStockHealth(actual);
                  const movement = formatStockMovement({ systemStock: x.systemStock, actualStock: actual });
                  return (
                    <TableRow key={x.productId}>
                      <TableCell sx={{ fontSize: 13 }}>{x.name}</TableCell>
                      <TableCell align="right" sx={{ fontSize: 13 }}>{x.systemStock != null ? `${x.systemStock} pcs` : '-'}</TableCell>
                      <TableCell align="right" sx={{ fontSize: 13 }}>{actual} pcs</TableCell>
                      <TableCell align="center" sx={{ fontSize: 12 }}>
                        <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="center">
                          <Chip size="small" color={health.color} variant={health.key === 'ok' ? 'outlined' : 'filled'} label={health.label} sx={{ borderRadius: 1 }} />
                          <Typography variant="caption" color="text.secondary" fontSize={10.5} sx={{ whiteSpace: 'nowrap' }}>
                            {movement}
                          </Typography>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>

          <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1.25, fontSize: '0.85rem' }}>
            Foto Bukti Dokumentasi
          </Typography>
          {photos.length ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              {photos.map((ph, i) => (
                <Box
                  key={i}
                  onClick={() => setPhotoIdx(i)}
                  sx={{
                    cursor: 'zoom-in',
                    aspectRatio: '1',
                    borderRadius: 1,
                    overflow: 'hidden',
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Box component="img" src={ph} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </Box>
              ))}
            </Box>
          ) : (
            <Typography variant="caption" color="text.secondary" display="block">
              Tidak ada foto bukti pada audit ini.
            </Typography>
          )}

          {audit.catatan && (
            <Alert severity="info" sx={{ mt: 1.5, borderRadius: 1 }}>
              {audit.catatan}
            </Alert>
          )}

          {canClassify && (
            <Card elevation={0} sx={{ mt: 2.5, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                  Klasifikasi Prospek Outlet
                </Typography>
                <Stack spacing={2}>
                  <TextField
                    select
                    size="small"
                    label="Kategori Prospek *"
                    value={catId}
                    onChange={(e) => setCatId(e.target.value)}
                  >
                    <MenuItem value="">Pilih Kategori...</MenuItem>
                    {prospectCategories
                      .filter((c) => (c.status || 'active') === 'active' || String(c.id) === String(catId))
                      .map((c) => (
                        <MenuItem key={c.id} value={String(c.id)}>{c.nama_kategori || c.nama}</MenuItem>
                      ))}
                  </TextField>
                  <TextField
                    select
                    size="small"
                    label="Status Prospek"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {PROSPECT_STATUSES.map((s) => (
                      <MenuItem key={s} value={s}>{s}</MenuItem>
                    ))}
                  </TextField>
                  <Button
                    variant="outlined"
                    color="primary"
                    disabled={saving}
                    onClick={saveClassification}
                    sx={{ borderRadius: 1, fontWeight: 650, textTransform: 'none' }}
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Klasifikasi'}
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          )}
        </DialogContent>

        <DialogActions
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            p: 2,
            px: { xs: 1.5, sm: 3 },
          }}
        >
          <Button variant="outlined" color="inherit" onClick={onClose} fullWidth>
            Tutup
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={photoIdx !== null} onClose={() => setPhotoIdx(null)} maxWidth="sm" fullWidth>
        <DialogContent sx={{ p: 0 }}>
          {photoIdx !== null && (
            <Box component="img" src={photos[photoIdx]} sx={{ width: '100%', display: 'block' }} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}