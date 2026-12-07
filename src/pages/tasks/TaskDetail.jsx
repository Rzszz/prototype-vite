import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CloudSyncRoundedIcon from '@mui/icons-material/CloudSyncRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PhotoCameraRoundedIcon from '@mui/icons-material/PhotoCameraRounded';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import WifiOffRoundedIcon from '@mui/icons-material/WifiOffRounded';

import CheckInDialog from '../../components/gps/CheckInDialog';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import StatusChip from '../../components/mobile/StatusChipMobile';
import { useAuth } from '../../store/AuthContext';
import { useSync } from '../../store/SyncContext';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList } from '../../hooks/useApiResource';
import {
  TASK_TYPE_LABEL,
  dateID,
  todayISO,
  nowStamp,
  formatRupiah,
  GEOFENCE_RADIUS_M,
} from '../../utils/helpers';
import { readFileAsDataURL } from '../../utils/files';
import { addWatermark } from '../../utils/watermark';

const TYPE_META = {
  order:   { icon: ShoppingCartRoundedIcon, color: 'primary' },
  audit:   { icon: FactCheckRoundedIcon,    color: 'success' },
  display: { icon: PhotoCameraRoundedIcon,  color: 'warning' },
  billing: { icon: PaymentsRoundedIcon,     color: 'info' },
};

function resolveTaskType(t) {
  if (!t) return { key: 'order', label: 'Tugas' };
  if (typeof t.jenis_tugas === 'object' && t.jenis_tugas !== null) {
    const key = t.jenis_tugas.tipe_aktivitas || 'order';
    const label = t.jenis_tugas.nama_tugas || t.jenis_tugas.nama || TASK_TYPE_LABEL[key] || key;
    return { key, label };
  }
  const key = t.jenis_tugas || t.tipe || t.type || 'order';
  return { key, label: TASK_TYPE_LABEL[key] || key };
}

function normTaskStatus(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (['in_progress', 'berlangsung', 'ongoing', 'proses'].includes(s)) return 'in_progress';
  if (['pending', 'belum_mulai', 'belum mulai', 'baru', 'open'].includes(s)) return 'pending';
  if (['done', 'selesai', 'completed'].includes(s)) return 'done';
  if (['failed', 'gagal', 'cancelled', 'batal', 'dibatalkan'].includes(s)) return 'failed';
  return s || 'pending';
}

function calcPaid(inv) {
  if (inv.total_terbayar != null) return Number(inv.total_terbayar) || 0;
  if (Array.isArray(inv.pembayaran)) {
    return inv.pembayaran.reduce((acc, p) => acc + (Number(p.nominal_bayar ?? p.nominal) || 0), 0);
  }
  return 0;
}

function PageHeaderBack({ title, caption, onBack, right }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <IconButton onClick={onBack} aria-label="Kembali" sx={{ bgcolor: 'action.hover' }}>
        <ArrowBackRoundedIcon />
      </IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="h6" fontWeight={800} noWrap>{title}</Typography>
        {caption && <Typography variant="caption" color="text.secondary" noWrap display="block">{caption}</Typography>}
      </Box>
      {right}
    </Stack>
  );
}

export default function TaskDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { online, enqueue, pendingItems } = useSync();
  const { toast } = useToast();
  const navigate = useNavigate();

  const today = todayISO();
  const salesId = user?.sales_id ?? user?.salesId;

  const [task, setTask] = useState(null);
  const [outlet, setOutlet] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [checkInOpen, setCheckInOpen] = useState(false);

  /* State tugas Foto Display */
  const [photos, setPhotos] = useState([]);
  const [camErr, setCamErr] = useState('');

  /* State tugas Transaksi Penagihan */
  const [selectedInvId, setSelectedInvId] = useState('');
  const [payMethod, setPayMethod] = useState('Tunai');
  const [payAmount, setPayAmount] = useState('');
  const [selectedInstKe, setSelectedInstKe] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payProof, setPayProof] = useState('');
  const [payErr, setPayErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRes, taskList, outletList, ckList, invList] = await Promise.all([
        apiRequest(`/v1/tugas/${id}`).catch(() => null),
        fetchReferenceList('tugas', salesId ? { sales_id: salesId } : {}).catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('gps-monitoring', salesId ? { sales_id: salesId } : {}).catch(() => []),
        fetchReferenceList('invoices').catch(() => []),
      ]);

      const rawTask = taskRes?.data || taskRes || taskList.find((t) => String(t.id) === String(id)) || null;
      setTask(rawTask);
      setAllTasks(taskList);
      setCheckins(ckList);
      setInvoices(invList);

      if (rawTask) {
        const outId = rawTask.outlet_id ?? rawTask.outletId;
        const foundOut = rawTask.outlet || outletList.find((o) => String(o.id) === String(outId)) || null;
        setOutlet(foundOut);
      } else {
        setOutlet(null);
      }
    } finally {
      setLoading(false);
    }
  }, [id, salesId]);

  useEffect(() => {
    setPhotos([]);
    setCamErr('');
    setSelectedInvId('');
    setPayMethod('Tunai');
    setPayAmount('');
    setSelectedInstKe('');
    setPayNote('');
    setPayProof('');
    setPayErr('');
    setSubmitting(false);
    loadData();
  }, [loadData]);

  const outletInvoices = useMemo(() => {
    if (!task) return [];
    const outId = task.outlet_id ?? task.outletId;
    return invoices.filter((inv) => {
      const invOut = inv.outlet_id ?? inv.outletId;
      const st = String(inv.status_pembayaran || inv.status || '').toLowerCase();
      return String(invOut) === String(outId) && ['belum_lunas', 'sebagian', 'unpaid', 'partial'].includes(st);
    });
  }, [invoices, task]);

  const selectedInvoice = useMemo(
    () => outletInvoices.find((inv) => String(inv.id) === String(selectedInvId)) || null,
    [outletInvoices, selectedInvId]
  );

  useEffect(() => {
    if (!outletInvoices.length) {
      setSelectedInvId('');
      return;
    }
    const currentValid = outletInvoices.some((inv) => String(inv.id) === String(selectedInvId));
    const targetInv = currentValid
      ? outletInvoices.find((inv) => String(inv.id) === String(selectedInvId))
      : outletInvoices[0];

    if (!currentValid && targetInv) {
      setSelectedInvId(String(targetInv.id));
    }

    if (targetInv) {
      const m = String(targetInv.metode_pembayaran || targetInv.metodePembayaran || '').toLowerCase();
      setPayMethod(m === 'transfer' ? 'Transfer Bank' : 'Tunai');
      const totalInv = Number(targetInv.grand_total ?? targetInv.total_tagihan ?? targetInv.total) || 0;
      const sisa = Math.max(0, totalInv - calcPaid(targetInv));
      setSelectedInstKe('');
      setPayAmount(String(sisa));
      setPayErr('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletInvoices.length, selectedInvId]);

  if (loading && !task) {
    return (
      <Stack spacing={2}>
        <PageHeaderBack title="Detail Tugas" caption="Memuat data tugas..." onBack={() => navigate('/app/tasks')} />
        <EmptyState message="Mengambil detail kunjungan dari server..." />
      </Stack>
    );
  }

  if (!task) {
    return (
      <Stack spacing={2}>
        <PageHeaderBack title="Detail Tugas" caption="Tugas tidak ditemukan" onBack={() => navigate('/app/tasks')} />
        <EmptyState message="Tugas tidak ditemukan — mungkin sudah dihapus dari sistem." />
      </Stack>
    );
  }

  const { key: taskTypeKey, label: taskTypeLabel } = resolveTaskType(task);
  const statusNorm = normTaskStatus(task.status_tugas ?? task.status);
  const meta = TYPE_META[taskTypeKey] || TYPE_META.order;
  const Icon = meta.icon;

  const outId = task.outlet_id ?? task.outletId;
  const taskDate = (task.tanggal_tugas || task.tanggal || task.date || today).slice(0, 10);
  const outletName = outlet?.nama_outlet || outlet?.nama || outlet?.name || 'Outlet tidak ditemukan';
  const outletAddr = outlet?.alamat || outlet?.address || '';
  const outletOwner = outlet?.nama_pemilik || outlet?.pemilik || outlet?.owner || '-';
  const outletPhone = outlet?.telepon || outlet?.phone || '';

  const lastCk = [...checkins]
    .reverse()
    .find((c) => {
      const cSales = c.sales_id ?? c.salesId;
      const cOut = c.outlet_id ?? c.outletId;
      const cDate = (c.recorded_at || c.waktu_rekam || c.tanggal || c.date || '').slice(0, 10);
      return (!salesId || String(cSales) === String(salesId)) && String(cOut) === String(outId) && cDate === today;
    });

  const queuedDisplay = (pendingItems || []).find(
    (q) => q.kind === 'display_photo' && String(q.payload?.task_id ?? q.payload?.taskId) === String(task.id)
  );
  const queuedBilling = (pendingItems || []).find(
    (q) => q.kind === 'billing_collection' && String(q.payload?.task_id ?? q.payload?.taskId) === String(task.id)
  );

  const nextTask = allTasks.find(
    (t) =>
      String(t.id) !== String(task.id) &&
      (!salesId || String(t.sales_id ?? t.salesId) === String(salesId)) &&
      (t.tanggal_tugas || t.tanggal || t.date || '').slice(0, 10) === today &&
      ['pending', 'in_progress'].includes(normTaskStatus(t.status_tugas ?? t.status)) &&
      !(pendingItems || []).some((q) => String(q.payload?.task_id ?? q.payload?.taskId) === String(t.id))
  );

  const openActivity = (path) => navigate(path, { state: { outletId: outId, taskId: task.id } });

  const buildWatermarkedPhoto = (file, onSuccess) => {
    readFileAsDataURL(file, async (url, err) => {
      if (err || !url) {
        setCamErr(err || 'Gagal membaca berkas foto.');
        return;
      }
      setCamErr('');
      const capturedAt = nowStamp();
      const lat = lastCk?.latitude ?? lastCk?.lat ?? outlet?.latitude ?? outlet?.lat ?? 0;
      const lng = lastCk?.longitude ?? lastCk?.lng ?? outlet?.longitude ?? outlet?.lng ?? 0;
      const coords = `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
      const marked = await addWatermark(url, [
        `Sales: ${user?.name || user?.nama || '-'}`,
        `Outlet: ${outletName}`,
        `Waktu: ${capturedAt} WIB`,
        `GPS: ${coords}`,
      ]);
      onSuccess(marked);
    });
  };

  const handleDisplayPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    buildWatermarkedPhoto(file, (marked) => {
      setPhotos((p) => [...p, marked].slice(0, 3));
    });
    e.target.value = '';
  };

  const handleBillingProof = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    buildWatermarkedPhoto(file, (marked) => {
      setPayProof(marked);
    });
    e.target.value = '';
  };

  const finishDisplay = async () => {
    if (!photos.length || submitting || queuedDisplay) return;
    setSubmitting(true);
    const executedAt = nowStamp();

    if (!online) {
      enqueue('display_photo', {
        task_id: task.id,
        sales_id: salesId,
        outlet_id: outId,
        tanggal: taskDate,
        photos,
        completedAt: executedAt,
      });
      toast(
        `Mode Offline: ${photos.length} foto display disimpan ke antrean perangkat (${executedAt} WIB) dan akan otomatis tersinkron saat online.`,
        'warning',
        5500
      );
      setPhotos([]);
      setSubmitting(false);
      return;
    }

    try {
      await apiRequest(`/v1/tugas/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status_tugas: 'done',
          catatan: `${task.catatan ? `${task.catatan} • ` : ''}Selesai display (${photos.length} foto) pada ${executedAt} WIB`,
        }),
      });
      toast(`Tugas selesai — ${photos.length} foto display tersimpan (${executedAt} WIB).`, 'success');
      await loadData();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyelesaikan tugas display.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const submitBillingCollection = async () => {
    if (!selectedInvoice || submitting || queuedBilling) return;
    const totalInv = Number(selectedInvoice.grand_total ?? selectedInvoice.total_tagihan ?? selectedInvoice.total) || 0;
    const sisaTagihan = Math.max(0, totalInv - calcPaid(selectedInvoice));
    const nominalBayar = Number(payAmount) || 0;

    if (nominalBayar <= 0) {
      setPayErr('Nominal pembayaran yang diterima wajib lebih dari Rp 0.');
      return;
    }
    if (nominalBayar > sisaTagihan) {
      setPayErr(`Nominal tidak boleh melebihi sisa tagihan (${formatRupiah(sisaTagihan)}).`);
      return;
    }

    setPayErr('');
    setSubmitting(true);
    const executedAt = nowStamp();
    const invNo = selectedInvoice.nomor_invoice || selectedInvoice.no || `INV-${selectedInvoice.id}`;

    if (!online) {
      enqueue('billing_collection', {
        task_id: task.id,
        invoice_id: selectedInvoice.id,
        invoiceNo: invNo,
        sales_id: salesId,
        outlet_id: outId,
        tanggal: taskDate,
        metode_pembayaran: payMethod,
        nominal_bayar: nominalBayar,
        catatan: payNote.trim(),
        proofPhoto: payProof,
        completedAt: executedAt,
      });
      toast(
        `Mode Offline: Transaksi penagihan ${invNo} (${formatRupiah(nominalBayar)}) disimpan ke antrean lokal (${executedAt} WIB).`,
        'warning',
        5500
      );
      setSubmitting(false);
      return;
    }

    try {
      await apiRequest('/v1/pembayaran-invoice', {
        method: 'POST',
        body: JSON.stringify({
          invoice_id: selectedInvoice.id,
          sales_id: salesId,
          tanggal_bayar: today,
          nominal_bayar: nominalBayar,
          metode_pembayaran: payMethod.toLowerCase().includes('transfer') ? 'transfer' : 'tunai',
          catatan: payNote.trim() || `Penagihan lapangan oleh ${user?.name || 'Sales'}`,
          ...(payProof ? { bukti_pembayaran: payProof } : {}),
        }),
      });

      await apiRequest(`/v1/tugas/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          status_tugas: 'done',
        }),
      });

      toast(
        `Pembayaran ${invNo} sebesar ${formatRupiah(nominalBayar)} tercatat — tugas penagihan otomatis Selesai.`,
        'success'
      );
      await loadData();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mencatat pembayaran tagihan.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const taskNote = task.catatan || task.note || '';
  const taskPhotos = Array.isArray(task.foto_bukti) ? task.foto_bukti : Array.isArray(task.photos) ? task.photos : [];

  return (
    <Stack spacing={2}>
      <PageHeaderBack
        title={outletName}
        caption={`${taskTypeLabel} • ${dateID(taskDate)}`}
        onBack={() => navigate('/app/tasks')}
        right={
          queuedDisplay || queuedBilling ? (
            <Chip
              size="small"
              color="warning"
              icon={<CloudSyncRoundedIcon />}
              label="Antrean Offline"
              sx={{ fontWeight: 700 }}
            />
          ) : (
            <StatusChip kind="task" status={statusNorm} />
          )
        }
      />

      {!online && (
        <Alert severity="warning" icon={<WifiOffRoundedIcon fontSize="small" />}>
          Mode Offline aktif — hasil pengerjaan tugas akan disimpan ke antrean lokal beserta waktu pengerjaan asli dan dikirim otomatis saat sinyal kembali.
        </Alert>
      )}

      {/* ===== Kartu outlet ===== */}
      <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.75, '&:last-child': { pb: 1.75 } }}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Avatar
              variant="rounded"
              sx={{
                bgcolor: `${meta.color}.main`,
                color: 'common.white',
                width: 42,
                height: 42,
                borderRadius: 2,
                flexShrink: 0,
              }}
            >
              <Icon fontSize="small" />
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography fontWeight={700} fontSize={15} noWrap>
                {outletName}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap display="block">
                {outlet ? `${outletAddr} • ${outletOwner}` : 'Outlet sudah dihapus dari Master Data'}
              </Typography>
            </Box>
          </Stack>
          {outletPhone && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Telepon outlet: {outletPhone}
            </Typography>
          )}
        </CardContent>
      </Card>

      {taskNote && <Alert severity="info">Catatan tugas: {taskNote}</Alert>}

      {!outlet && (statusNorm === 'pending' || statusNorm === 'in_progress') && (
        <Alert severity="error">
          Outlet tugas ini tidak ditemukan — check-in dan aktivitas tidak dapat dimulai.
        </Alert>
      )}

      {/* ===== PENDING: mulai kunjungan ===== */}
      {statusNorm === 'pending' && outlet && (
        <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Typography fontWeight={700} fontSize={14} sx={{ mb: 0.5 }}>Kunjungan Belum Dimulai</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              Lakukan check-in GPS di lokasi outlet untuk memulai — wajib berada dalam
              radius {GEOFENCE_RADIUS_M} m dari outlet.
            </Typography>
            <Button
              fullWidth
              size="large"
              variant="contained"
              startIcon={<StorefrontRoundedIcon />}
              onClick={() => setCheckInOpen(true)}
              sx={{ borderRadius: 2 }}
            >
              Mulai Kunjungan (Check-In GPS)
            </Button>
          </CardContent>
        </Card>
      )}

      {/* ===== BERLANGSUNG: aktivitas sesuai jenis tugas ===== */}
      {statusNorm === 'in_progress' && outlet && (
        <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'primary.main' }}>
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
              <CheckCircleRoundedIcon color="info" fontSize="small" />
              <Typography fontWeight={700} fontSize={14}>Kunjungan Berlangsung</Typography>
            </Stack>
            {lastCk && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Check-in tercatat {lastCk.recorded_at || lastCk.waktu_rekam || lastCk.ts || '-'} WIB — jarak {Math.round(Number(lastCk.jarak_meter ?? lastCk.distM ?? 0))} m dari outlet.
              </Typography>
            )}

            {/* 1. ENTRY ORDER */}
            {taskTypeKey === 'order' && (
              <>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Catat pesanan produk untuk outlet ini — tugas otomatis selesai saat order tersimpan.
                </Typography>
                <Button
                  fullWidth
                  size="large"
                  variant="contained"
                  startIcon={<ShoppingCartRoundedIcon />}
                  onClick={() => openActivity('/app/order')}
                  sx={{ borderRadius: 2 }}
                >
                  Entry Order untuk Outlet Ini
                </Button>
              </>
            )}

            {/* 2. AUDIT */}
            {taskTypeKey === 'audit' && (
              <>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  Audit kondisi toko, stock-take, dan foto bukti — tugas otomatis selesai saat audit terkirim.
                </Typography>
                <Button
                  fullWidth
                  size="large"
                  variant="contained"
                  startIcon={<FactCheckRoundedIcon />}
                  onClick={() => openActivity('/app/audit')}
                  sx={{ borderRadius: 2 }}
                >
                  Audit &amp; Survey Outlet Ini
                </Button>
              </>
            )}

            {/* 3. FOTO DISPLAY */}
            {taskTypeKey === 'display' && (
              queuedDisplay ? (
                <Stack spacing={1.5}>
                  <Alert severity="warning" icon={<CloudSyncRoundedIcon fontSize="small" />}>
                    <b>Tersimpan di Antrean Offline!</b> {queuedDisplay.payload?.photos?.length || 0} foto display telah dikunci dengan timestamp asli pengerjaan <b>{queuedDisplay.payload?.completedAt} WIB</b> dan akan terkirim otomatis saat perangkat kembali Online.
                  </Alert>
                </Stack>
              ) : (
                <>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    Dokumentasi pajangan produk — kamera langsung, watermark waktu &amp; GPS otomatis. Maksimal 3 foto.
                  </Typography>
                  <input
                    hidden
                    id="display-cam"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleDisplayPhoto}
                  />
                  <label htmlFor="display-cam">
                    <Button
                      component="span"
                      fullWidth
                      variant="outlined"
                      startIcon={<PhotoCameraRoundedIcon />}
                      disabled={photos.length >= 3}
                      sx={{ borderRadius: 2 }}
                    >
                      Ambil Foto ({photos.length}/3)
                    </Button>
                  </label>
                  {camErr && (
                    <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                      {camErr}
                    </Typography>
                  )}
                  {photos.length > 0 && (
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mt: 1.5 }}>
                      {photos.map((ph, i) => (
                        <Box
                          key={i}
                          sx={{
                            position: 'relative',
                            aspectRatio: '1',
                            borderRadius: 2,
                            overflow: 'hidden',
                            border: '1px solid',
                            borderColor: 'divider',
                          }}
                        >
                          <Box component="img" src={ph} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <IconButton
                            size="small"
                            onClick={() => setPhotos((p) => p.filter((_, x) => x !== i))}
                            sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'rgba(15,23,42,0.6)', color: '#fff' }}
                          >
                            <CloseRoundedIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Box>
                      ))}
                    </Box>
                  )}
                  <Button
                    fullWidth
                    size="large"
                    variant="contained"
                    color={online ? 'success' : 'warning'}
                    sx={{ mt: 1.5, borderRadius: 2 }}
                    disabled={!photos.length || submitting}
                    onClick={finishDisplay}
                  >
                    {submitting ? 'Menyimpan...' : online ? 'Selesai & Kirim Foto Display' : 'Simpan Foto Display ke Antrean Offline'}
                  </Button>
                </>
              )
            )}

            {/* 4. PENAGIHAN / BILLING */}
            {taskTypeKey === 'billing' && (
              queuedBilling ? (
                <Alert severity="warning" icon={<CloudSyncRoundedIcon fontSize="small" />}>
                  <b>Transaksi Penagihan di Antrean Offline!</b> Pembayaran <b>{queuedBilling.payload?.invoiceNo}</b> sebesar <b>{formatRupiah(queuedBilling.payload?.nominal_bayar || 0)}</b> telah dicatat pada <b>{queuedBilling.payload?.completedAt} WIB</b>.
                </Alert>
              ) : outletInvoices.length === 0 ? (
                <Alert severity="warning">
                  Tidak ditemukan invoice berstatus <b>Belum Lunas</b> pada outlet ini. Tugas Penagihan hanya dapat selesai melalui pencatatan transaksi pembayaran tagihan aktif.
                </Alert>
              ) : (
                <Stack spacing={1.5}>
                  <Typography variant="body2" color="text.secondary">
                    Catat penerimaan pembayaran tagihan outlet di bawah ini — status tugas otomatis berubah menjadi <b>Selesai</b> saat transaksi penagihan tersimpan.
                  </Typography>

                  <TextField
                    select
                    size="small"
                    label="Pilih Invoice Belum Lunas *"
                    value={selectedInvId}
                    onChange={(e) => setSelectedInvId(e.target.value)}
                    fullWidth
                  >
                    {outletInvoices.map((inv) => {
                      const tot = Number(inv.grand_total ?? inv.total_tagihan ?? inv.total) || 0;
                      const sisa = Math.max(0, tot - calcPaid(inv));
                      return (
                        <MenuItem key={inv.id} value={String(inv.id)}>
                          {inv.nomor_invoice || inv.no || `INV-${inv.id}`} — Sisa {formatRupiah(sisa)}
                        </MenuItem>
                      );
                    })}
                  </TextField>

                  {selectedInvoice && (() => {
                    const tot = Number(selectedInvoice.grand_total ?? selectedInvoice.total_tagihan ?? selectedInvoice.total) || 0;
                    const paid = calcPaid(selectedInvoice);
                    const sisa = Math.max(0, tot - paid);
                    return (
                      <Box
                        sx={{
                          p: 1.25,
                          borderRadius: 1.5,
                          bgcolor: 'action.hover',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary">Total Invoice</Typography>
                          <Typography variant="caption" fontWeight={700}>{formatRupiah(tot)}</Typography>
                        </Stack>
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary">Sudah Dibayar</Typography>
                          <Typography variant="caption" fontWeight={700} color="success.main">
                            {formatRupiah(paid)}
                          </Typography>
                        </Stack>
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary">Sisa Tagihan</Typography>
                          <Typography variant="caption" fontWeight={800} color="error.main">
                            {formatRupiah(sisa)}
                          </Typography>
                        </Stack>
                      </Box>
                    );
                  })()}

                  <TextField
                    size="small"
                    type="number"
                    label="Nominal Diterima (Rp) *"
                    value={payAmount}
                    onChange={(e) => {
                      setPayAmount(e.target.value);
                      setPayErr('');
                    }}
                    error={Boolean(payErr)}
                    helperText={payErr || 'Dapat berupa pelunasan penuh atau pembayaran sebagian (parsial).'}
                    inputProps={{ min: 1 }}
                    fullWidth
                  />

                  <TextField
                    select
                    size="small"
                    label="Metode Penerimaan *"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    fullWidth
                  >
                    <MenuItem value="Tunai">Tunai</MenuItem>
                    <MenuItem value="Transfer Bank">Transfer Bank</MenuItem>
                  </TextField>

                  <TextField
                    size="small"
                    label="Catatan Penagihan (opsional)"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    inputProps={{ maxLength: 150 }}
                    fullWidth
                  />

                  <Box>
                    <input
                      hidden
                      id="billing-proof-cam"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleBillingProof}
                    />
                    <label htmlFor="billing-proof-cam">
                      <Button
                        component="span"
                        size="small"
                        variant="outlined"
                        startIcon={<PhotoCameraRoundedIcon />}
                        sx={{ borderRadius: 2 }}
                      >
                        {payProof ? 'Ganti Foto Bukti Pembayaran' : 'Foto Bukti Setor / Transfer (Opsional)'}
                      </Button>
                    </label>
                    {camErr && (
                      <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                        {camErr}
                      </Typography>
                    )}
                    {payProof && (
                      <Box
                        sx={{
                          position: 'relative',
                          width: 96,
                          height: 96,
                          mt: 1,
                          borderRadius: 2,
                          overflow: 'hidden',
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Box component="img" src={payProof} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <IconButton
                          size="small"
                          onClick={() => setPayProof('')}
                          sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'rgba(15,23,42,0.6)', color: '#fff' }}
                        >
                          <CloseRoundedIcon sx={{ fontSize: 14 }} />
                        </IconButton>
                      </Box>
                    )}
                  </Box>

                  <Button
                    fullWidth
                    size="large"
                    variant="contained"
                    color={online ? 'success' : 'warning'}
                    startIcon={<PaymentsRoundedIcon />}
                    disabled={submitting || !selectedInvoice}
                    onClick={submitBillingCollection}
                    sx={{ borderRadius: 2 }}
                  >
                    {submitting ? 'Menyimpan...' : online ? 'Simpan Pembayaran & Selesaikan Tugas' : 'Simpan Penagihan ke Antrean Offline'}
                  </Button>
                </Stack>
              )
            )}
          </CardContent>
        </Card>
      )}

      {/* ===== SELESAI ===== */}
      {statusNorm === 'done' && (
        <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Stack alignItems="center" spacing={0.75} sx={{ py: 1 }}>
              <Avatar sx={{ bgcolor: 'success.main', width: 56, height: 56, mb: 0.5 }}>
                <CheckCircleRoundedIcon sx={{ fontSize: 30, color: 'common.white' }} />
              </Avatar>
              <Typography variant="h6" fontWeight={800}>Tugas Selesai</Typography>
              <Typography variant="caption" color="text.secondary">
                Diselesaikan {task.waktu_selesai || task.updated_at || task.completedAt || '-'} WIB
              </Typography>
            </Stack>
            {taskPhotos.length > 0 && (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mt: 1.5 }}>
                {taskPhotos.map((ph, i) => (
                  <Box
                    key={i}
                    sx={{
                      aspectRatio: '1',
                      borderRadius: 2,
                      overflow: 'hidden',
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Box component="img" src={ph} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </Box>
                ))}
              </Box>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button fullWidth variant="outlined" onClick={() => navigate('/app/tasks')} sx={{ borderRadius: 2 }}>
                Daftar Tugas
              </Button>
              {nextTask && (
                <Button
                  fullWidth
                  variant="contained"
                  endIcon={<ArrowForwardRoundedIcon />}
                  onClick={() => navigate(`/app/tasks/${nextTask.id}`)}
                  sx={{ borderRadius: 2 }}
                >
                  Tugas Berikutnya
                </Button>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* ===== GAGAL / DIBATALKAN ===== */}
      {(statusNorm === 'failed' || statusNorm === 'cancelled') && (
        <Alert severity={statusNorm === 'failed' ? 'error' : 'warning'}>
          {statusNorm === 'failed'
            ? 'Tugas ini tidak selesai di hari penugasan dan otomatis ditandai Gagal — tidak dapat dikerjakan lagi.'
            : 'Tugas ini telah dibatalkan — tidak dapat dikerjakan lagi.'}
        </Alert>
      )}

      {/* Dialog Check-In — membawa task: status otomatis menjadi Berlangsung */}
      <CheckInDialog
        open={checkInOpen}
        onClose={() => {
          setCheckInOpen(false);
          loadData();
        }}
        outlet={outlet}
        task={task}
      />
    </Stack>
  );
}