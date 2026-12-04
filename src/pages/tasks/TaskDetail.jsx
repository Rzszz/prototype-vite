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
  const { online, pendingItems, submitOrQueue } = useSync();
  const { toast } = useToast();
  const navigate = useNavigate();

  const salesId = user?.sales_id ?? user?.salesId;

  const [task, setTask] = useState(null);
  const [outlet, setOutlet] = useState(null);
  const [allTasks, setAllTasks] = useState([]);
  const [outletInvoices, setOutletInvoices] = useState([]);
  const [lastCk, setLastCk] = useState(null);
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
      const taskRes = await apiRequest(`/v1/tugas/${id}`).catch(() => null);
      const tData = taskRes?.data || taskRes;
      setTask(tData || null);

      if (tData) {
        const outId = tData.outlet_id ?? tData.outletId;
        const [outletList, invList, taskList, gpsList] = await Promise.all([
          fetchReferenceList('outlet').catch(() => []),
          fetchReferenceList('invoices', outId ? { outlet_id: outId } : {}).catch(() => []),
          fetchReferenceList('tugas', salesId ? { sales_id: salesId } : {}).catch(() => []),
          fetchReferenceList('gps-monitoring', salesId ? { sales_id: salesId } : {}).catch(() => []),
        ]);

        const foundOutlet =
          tData.outlet ||
          outletList.find((o) => String(o.id) === String(outId)) ||
          null;
        setOutlet(foundOutlet);

        const unpaid = invList.filter(
          (inv) =>
            String(inv.outlet_id ?? inv.outletId) === String(outId) &&
            (inv.status_pembayaran || inv.status) !== 'lunas'
        );
        setOutletInvoices(unpaid);
        setAllTasks(taskList);

        const today = todayISO();
        const ck = [...gpsList]
          .reverse()
          .find(
            (c) =>
              String(c.outlet_id ?? c.outletId) === String(outId) &&
              (c.tanggal || c.date || '').slice(0, 10) === today
          );
        setLastCk(ck || null);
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
  }, [id, loadData]);

  const selectedInvoice = useMemo(
    () => outletInvoices.find((inv) => String(inv.id) === String(selectedInvId)) || null,
    [outletInvoices, selectedInvId]
  );

  const calcPaid = (inv) => Number(inv?.total_dibayar ?? inv?.paid_amount ?? 0);
  const calcTotal = (inv) => Number(inv?.total_tagihan ?? inv?.grand_total ?? inv?.total ?? 0);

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
      setPayMethod(targetInv.metode_pembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai');
      if (targetInv.metode_pembayaran === 'cicilan' && Array.isArray(targetInv.installments)) {
        const nextInst = targetInv.installments.find((a) => a.status !== 'lunas');
        setSelectedInstKe(nextInst ? String(nextInst.ke) : '');
        setPayAmount(nextInst ? String(nextInst.nominal) : '0');
      } else {
        const sisa = Math.max(0, calcTotal(targetInv) - calcPaid(targetInv));
        setSelectedInstKe('');
        setPayAmount(String(sisa));
      }
      setPayErr('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletInvoices.length, selectedInvId]);

  if (loading) {
    return (
      <Stack spacing={2}>
        <PageHeaderBack title="Detail Tugas" caption="Memuat dari server..." onBack={() => navigate('/app/tasks')} />
        <EmptyState message="Mengambil detail tugas dari server..." />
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

  const taskType = task.jenis_tugas || task.tipe || task.type || 'order';
  const taskDate = (task.tanggal || task.date || todayISO()).slice(0, 10);
  const taskOutletId = task.outlet_id ?? task.outletId;
  const outletName = outlet?.nama_outlet || outlet?.nama || outlet?.name || 'Outlet tidak ditemukan';
  const outletAddr = outlet?.alamat || outlet?.address || '';
  const outletOwner = outlet?.nama_pemilik || outlet?.owner || '-';
  const outletPhone = outlet?.telepon || outlet?.phone || '';

  const meta = TYPE_META[taskType] || TYPE_META.order;
  const Icon = meta.icon;
  const today = todayISO();

  const queuedDisplay = (pendingItems || []).find(
    (q) => q.kind === 'display_photo' && String(q.payload?.task_id ?? q.payload?.taskId) === String(task.id)
  );
  const queuedBilling = (pendingItems || []).find(
    (q) => q.kind === 'billing_collection' && String(q.payload?.task_id ?? q.payload?.taskId) === String(task.id)
  );

  const nextTask = allTasks.find(
    (t) =>
      String(t.id) !== String(task.id) &&
      (t.tanggal || t.date || '').slice(0, 10) === today &&
      (t.status === 'pending' || t.status === 'in_progress') &&
      !(pendingItems || []).some((q) => String(q.payload?.task_id ?? q.payload?.taskId) === String(t.id))
  );

  const openActivity = (path) => navigate(path, { state: { outletId: taskOutletId, taskId: task.id } });

  const buildWatermarkedPhoto = (file, onSuccess) => {
    readFileAsDataURL(file, async (url, err) => {
      if (err || !url) {
        setCamErr(err || 'Gagal membaca berkas foto.');
        return;
      }
      setCamErr('');
      const capturedAt = nowStamp();
      const coords = lastCk?.latitude
        ? `${Number(lastCk.latitude).toFixed(5)}, ${Number(lastCk.longitude).toFixed(5)}`
        : `${outlet?.latitude ?? outlet?.lat ?? '-'}, ${outlet?.longitude ?? outlet?.lng ?? '-'}`;
      const marked = await addWatermark(url, [
        `Sales: ${user.name || user.nama}`,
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

    const payload = {
      task_id: task.id,
      sales_id: salesId,
      outlet_id: taskOutletId,
      status: 'done',
      completed_at: executedAt,
      photos,
    };

    try {
      const res = await submitOrQueue({
        kind: 'display_photo',
        endpoint: `/v1/tugas/${task.id}`,
        method: 'PUT',
        payload,
      });

      if (res?.queued) {
        toast(
          `Mode offline: ${photos.length} foto display disimpan ke antrean IndexedDB (${executedAt} WIB) dan akan tersinkron saat online.`,
          'warning',
          5500
        );
        setPhotos([]);
      } else {
        toast(`Tugas selesai — ${photos.length} foto display tersimpan (${executedAt} WIB).`, 'success');
        await loadData();
      }
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mengirim foto display ke server.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const submitBillingCollection = async () => {
    if (!selectedInvoice || submitting || queuedBilling) return;
    const isCicilan =
      selectedInvoice.metode_pembayaran === 'cicilan' && Array.isArray(selectedInvoice.installments);
    const sisaTagihan = Math.max(0, calcTotal(selectedInvoice) - calcPaid(selectedInvoice));

    let nominalBayar = Number(payAmount) || 0;
    if (isCicilan) {
      const inst = selectedInvoice.installments.find((a) => String(a.ke) === String(selectedInstKe));
      if (!inst || inst.status === 'lunas') {
        setPayErr('Pilih jadwal angsuran yang belum lunas.');
        return;
      }
      nominalBayar = Number(inst.nominal) || 0;
    } else {
      if (nominalBayar <= 0) {
        setPayErr('Nominal pembayaran yang diterima wajib lebih dari Rp 0.');
        return;
      }
      if (nominalBayar > sisaTagihan) {
        setPayErr(`Nominal tidak boleh melebihi sisa tagihan (${formatRupiah(sisaTagihan)}).`);
        return;
      }
    }

    setPayErr('');
    setSubmitting(true);
    const executedAt = nowStamp();
    const invNo = selectedInvoice.nomor_invoice || selectedInvoice.no || `INV-${selectedInvoice.id}`;

    const payload = {
      task_id: task.id,
      invoice_id: selectedInvoice.id,
      sales_id: salesId,
      outlet_id: taskOutletId,
      tanggal_bayar: today,
      metode_pembayaran: payMethod === 'Transfer Bank' ? 'transfer' : 'tunai',
      jumlah_bayar: nominalBayar,
      catatan: payNote.trim(),
      bukti_pembayaran: payProof || null,
    };

    try {
      const res = await submitOrQueue({
        kind: 'billing_collection',
        endpoint: '/v1/pembayaran-invoice',
        method: 'POST',
        payload,
      });

      if (res?.queued) {
        toast(
          `Mode Offline: Transaksi penagihan ${invNo} (${formatRupiah(nominalBayar)}) disimpan ke IndexedDB (${executedAt} WIB).`,
          'warning',
          5500
        );
      } else {
        await apiRequest(`/v1/tugas/${task.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: 'done', completed_at: executedAt }),
        }).catch(() => {});

        toast(
          `Pembayaran ${invNo} sebesar ${formatRupiah(nominalBayar)} tercatat — tugas penagihan Selesai.`,
          'success'
        );
        await loadData();
      }
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mencatat pembayaran tagihan.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack spacing={2}>
      <PageHeaderBack
        title={outletName}
        caption={`${TASK_TYPE_LABEL[taskType] || 'Tugas'} • ${dateID(taskDate)}`}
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
            <StatusChip kind="task" status={task.status} />
          )
        }
      />

      {!online && (
        <Alert severity="warning" icon={<WifiOffRoundedIcon fontSize="small" />}>
          Mode Offline aktif — hasil pengerjaan tugas akan disimpan ke IndexedDB beserta waktu pengerjaan asli dan dikirim otomatis saat sinyal kembali.
        </Alert>
      )}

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

      {(task.catatan || task.note) && <Alert severity="info">Catatan tugas: {task.catatan || task.note}</Alert>}

      {!outlet && (task.status === 'pending' || task.status === 'in_progress') && (
        <Alert severity="error">
          Outlet tugas ini tidak ditemukan — check-in dan aktivitas tidak dapat dimulai.
        </Alert>
      )}

      {task.status === 'pending' && outlet && (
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

      {task.status === 'in_progress' && outlet && (
        <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'primary.main' }}>
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
              <CheckCircleRoundedIcon color="info" fontSize="small" />
              <Typography fontWeight={700} fontSize={14}>Kunjungan Berlangsung</Typography>
            </Stack>
            {lastCk && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Check-in tercatat {lastCk.waktu_checkin || lastCk.ts || '-'} WIB
              </Typography>
            )}

            {taskType === 'order' && (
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

            {taskType === 'audit' && (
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

            {taskType === 'display' && (
              queuedDisplay ? (
                <Alert severity="warning" icon={<CloudSyncRoundedIcon fontSize="small" />}>
                  <b>Tersimpan di Antrean Offline!</b> Foto display telah dikunci di IndexedDB dan akan terkirim otomatis saat perangkat kembali Online.
                </Alert>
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
                    {online ? 'Selesai & Kirim Foto Display' : 'Simpan Foto Display ke Antrean Offline'}
                  </Button>
                </>
              )
            )}

            {taskType === 'billing' && (
              queuedBilling ? (
                <Alert severity="warning" icon={<CloudSyncRoundedIcon fontSize="small" />}>
                  <b>Transaksi Penagihan di Antrean Offline!</b> Pembayaran telah disimpan di IndexedDB dan akan menyelesaikan tugas secara otomatis begitu koneksi pulih.
                </Alert>
              ) : outletInvoices.length === 0 ? (
                <Alert severity="warning">
                  Tidak ditemukan invoice berstatus <b>Belum Lunas</b> pada outlet ini. Tugas Penagihan hanya dapat selesai melalui pencatatan transaksi pembayaran tagihan aktif.
                </Alert>
              ) : (
                <Stack spacing={1.5}>
                  <Typography variant="body2" color="text.secondary">
                    Catat penerimaan pembayaran tagihan outlet di bawah ini — status tugas otomatis berubah menjadi <b>Selesai</b> saat transaksi tersimpan.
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
                      const sisa = Math.max(0, calcTotal(inv) - calcPaid(inv));
                      return (
                        <MenuItem key={inv.id} value={String(inv.id)}>
                          {inv.nomor_invoice || inv.no || `INV-${inv.id}`} — Sisa {formatRupiah(sisa)}
                        </MenuItem>
                      );
                    })}
                  </TextField>

                  {selectedInvoice && (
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
                        <Typography variant="caption" fontWeight={700}>{formatRupiah(calcTotal(selectedInvoice))}</Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="caption" color="text.secondary">Sudah Dibayar</Typography>
                        <Typography variant="caption" fontWeight={700} color="success.main">
                          {formatRupiah(calcPaid(selectedInvoice))}
                        </Typography>
                      </Stack>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="caption" color="text.secondary">Sisa Tagihan</Typography>
                        <Typography variant="caption" fontWeight={800} color="error.main">
                          {formatRupiah(Math.max(0, calcTotal(selectedInvoice) - calcPaid(selectedInvoice)))}
                        </Typography>
                      </Stack>
                    </Box>
                  )}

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
                    {online ? 'Simpan Pembayaran & Selesaikan Tugas' : 'Simpan Penagihan ke Antrean Offline'}
                  </Button>
                </Stack>
              )
            )}
          </CardContent>
        </Card>
      )}

      {task.status === 'done' && (
        <Card elevation={0} sx={{ borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
            <Stack alignItems="center" spacing={0.75} sx={{ py: 1 }}>
              <Avatar sx={{ bgcolor: 'success.main', width: 56, height: 56, mb: 0.5 }}>
                <CheckCircleRoundedIcon sx={{ fontSize: 30, color: 'common.white' }} />
              </Avatar>
              <Typography variant="h6" fontWeight={800}>Tugas Selesai</Typography>
              <Typography variant="caption" color="text.secondary">
                Diselesaikan {task.completed_at || task.completedAt || '-'} WIB
              </Typography>
            </Stack>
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

      {(task.status === 'failed' || task.status === 'cancelled') && (
        <Alert severity={task.status === 'failed' ? 'error' : 'warning'}>
          {task.status === 'failed'
            ? 'Tugas ini tidak selesai di hari penugasan dan otomatis ditandai Gagal.'
            : 'Tugas ini telah dibatalkan — tidak dapat dikerjakan lagi.'}
        </Alert>
      )}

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