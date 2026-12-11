import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';

import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AssignmentRoundedIcon from '@mui/icons-material/AssignmentRounded';
import AutorenewRoundedIcon from '@mui/icons-material/AutorenewRounded';
import CancelRoundedIcon from '@mui/icons-material/CancelRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';

import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FilterToolbar from '../../components/ui/FilterToolbar';
import { FormSection, ModalHeader } from '../../components/ui/DetailGrid';

import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { TASK_TYPE_LABEL, todayISO } from '../../utils/helpers';
import { apiRequest, unwrapPaginated } from '../../utils/api';

function normalizeTask(t, areasList = [], outletsList = []) {
  const rawStatus = String(t.status_tugas || t.status || 'pending').toLowerCase();
  const statusMap = {
    pending: 'pending',
    'belum mulai': 'pending',
    in_progress: 'in_progress',
    berlangsung: 'in_progress',
    done: 'done',
    selesai: 'done',
    failed: 'failed',
    gagal: 'failed',
    cancelled: 'cancelled',
    dibatalkan: 'cancelled',
  };

  const outletObj =
    t.outlet ||
    outletsList.find((o) => String(o.id) === String(t.outlet_id)) ||
    null;

  const areaId =
    outletObj?.area_kerja_id ??
    outletObj?.area_id ??
    t.prospek?.area_kerja_id ??
    t.sales?.area_kerja_id ??
    null;

  const areaFromList = areasList.find((a) => String(a.id) === String(areaId));
  const areaNama =
    outletObj?.area_kerja?.nama_wilayah ||
    outletObj?.area_kerja?.nama ||
    t.prospek?.area_kerja?.nama_wilayah ||
    t.prospek?.area_kerja?.nama ||
    t.sales?.area_kerja?.nama_wilayah ||
    t.sales?.area_kerja?.nama ||
    areaFromList?.nama_wilayah ||
    areaFromList?.nama ||
    '-';

  return {
    ...t,
    tanggal: String(t.tanggal_tugas || t.tanggal || '').slice(0, 10),
    jenis_tugas_id: t.jenis_tugas_id ?? t.jenis_tugas?.id ?? '',
    jenis_tugas_kode: t.jenis_tugas?.tipe_aktivitas || t.tipe_aktivitas || 'order',
    jenis_tugas_nama: t.jenis_tugas?.nama_tugas || t.jenis_tugas?.nama || '-',
    status: statusMap[rawStatus] || rawStatus,
    catatan: t.catatan_tugas || t.catatan || '',
    sales_nama: t.sales?.nama || '-',
    outlet_nama: outletObj?.nama_outlet || outletObj?.nama || t.prospek?.nama_toko || '-',
    outlet_alamat: outletObj?.alamat || t.prospek?.alamat || '-',
    area_id: areaId,
    area_nama: areaNama,
  };
}

/* ============ Dialog: BUAT JADWAL TUGAS ============ */
function CreateScheduleDialog({ open, onClose, salesList, outletsList, areasList, jenisTugasList, onSuccess }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [salesId, setSalesId] = useState('');
  const [tanggal, setTanggal] = useState(todayISO());
  const [jenisTugasId, setJenisTugasId] = useState('');
  const [outletIds, setOutletIds] = useState([]);
  const [catatan, setCatatan] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const currentSupervisorId = user?.supervisor_id ?? user?.supervisor?.id ?? null;

  const activeSales = useMemo(() => {
    const allActive = salesList.filter((s) => (s.status || 'active') === 'active');
    if (!currentSupervisorId) return allActive;

    const myTeam = allActive.filter(
      (s) => Number(s.supervisor_id ?? s.supervisor?.id) === Number(currentSupervisorId)
    );
    return myTeam.length > 0 ? myTeam : allActive;
  }, [salesList, currentSupervisorId]);

  const activeJenis = useMemo(
    () => jenisTugasList.filter((j) => (j.status || 'active') === 'active'),
    [jenisTugasList]
  );

  useEffect(() => {
    if (open) {
      setSalesId(activeSales[0] ? String(activeSales[0].id) : '');
      setTanggal(todayISO());
      setJenisTugasId(activeJenis[0] ? String(activeJenis[0].id) : '');
      setOutletIds([]);
      setCatatan('');
      setErrors({});
    }
  }, [open, activeSales, activeJenis]);

  const selectedSales = activeSales.find((s) => Number(s.id) === Number(salesId));
  const areaOutlets = useMemo(() => {
    if (!selectedSales) return [];
    const salesAreaId = Number(selectedSales.area_kerja_id ?? selectedSales.area_id);
    const targetSalesId = Number(selectedSales.id);

    return outletsList.filter((o) => {
      if ((o.status || 'active') !== 'active') return false;
      const outletAreaId = Number(o.area_kerja_id ?? o.area_id);
      const outletSalesId = Number(o.sales_id ?? o.sales?.id);

      return (
        (targetSalesId > 0 && outletSalesId === targetSalesId) ||
        (salesAreaId > 0 && outletAreaId === salesAreaId)
      );
    });
  }, [outletsList, selectedSales]);

  const toggleOutlet = (id) => {
    setOutletIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setErrors((p) => ({ ...p, outlets: '' }));
  };

  const toggleAllOutlets = () => {
    if (outletIds.length === areaOutlets.length) {
      setOutletIds([]);
    } else {
      setOutletIds(areaOutlets.map((o) => o.id));
    }
    setErrors((p) => ({ ...p, outlets: '' }));
  };

  const submit = async () => {
    const errs = {};
    if (!salesId) errs.salesId = 'Pilih sales.';
    if (!jenisTugasId) errs.jenisTugasId = 'Pilih jenis tugas.';
    if (!tanggal) errs.tanggal = 'Tanggal wajib dipilih.';
    else if (tanggal < todayISO()) errs.tanggal = 'Tidak dapat menjadwalkan tugas untuk tanggal yang sudah lewat.';
    if (!outletIds.length) errs.outlets = 'Pilih minimal 1 outlet.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      await Promise.all(
        outletIds.map((outlet_id) =>
          apiRequest('/v1/tugas', {
            method: 'POST',
            body: JSON.stringify({
              sales_id: Number(salesId),
              outlet_id: Number(outlet_id),
              jenis_tugas_id: Number(jenisTugasId),
              tanggal_tugas: tanggal,
              catatan: catatan.trim() || null,
            }),
          })
        )
      );

      toast(`${outletIds.length} tugas berhasil didistribusikan ke Web Mobile sales.`, 'success');
      await onSuccess();
      onClose();
    } catch (err) {
      setErrors((p) => ({ ...p, _form: err?.message || 'Gagal mendistribusikan jadwal tugas.' }));
      toast(err?.message || 'Gagal mendistribusikan jadwal tugas.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.25 } }}>
      <ModalHeader
        title="Buat Jadwal Tugas"
        subtitle="Distribusi rute & aktivitas harian tim sales — otomatis ke Web Mobile."
        onClose={saving ? undefined : onClose}
      />
      <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
        {errors._form && <Alert severity="error" sx={{ mb: 2 }}>{errors._form}</Alert>}
        <Stack spacing={2.5}>
          <Box>
            <FormSection title="Penanggung Jawab & Tanggal" />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                select
                label="Sales (bawahan) *"
                value={salesId}
                onChange={(e) => {
                  setSalesId(e.target.value);
                  setOutletIds([]);
                  setErrors((p) => ({ ...p, salesId: '' }));
                }}
                error={Boolean(errors.salesId)}
                helperText={errors.salesId || 'Menampilkan Sales di bawah tim Supervisor Anda.'}
              >
                {activeSales.map((s) => {
                  const areaObj = areasList.find((a) => Number(a.id) === Number(s.area_kerja_id ?? s.area_id));
                  const areaLabel = s.area_kerja?.nama_wilayah || areaObj?.nama_wilayah || areaObj?.nama || '';
                  return (
                    <MenuItem key={s.id} value={String(s.id)}>
                      {s.nama}{areaLabel ? ` — ${areaLabel}` : ''}
                    </MenuItem>
                  );
                })}
              </TextField>
              <TextField
                type="date"
                label="Tanggal Tugas *"
                value={tanggal}
                InputLabelProps={{ shrink: true }}
                onChange={(e) => {
                  setTanggal(e.target.value);
                  setErrors((p) => ({ ...p, tanggal: '' }));
                }}
                inputProps={{ min: todayISO() }}
                error={Boolean(errors.tanggal)}
                helperText={errors.tanggal || 'Tidak boleh tanggal lampau (no backdating).'}
              />
            </Box>
          </Box>

          <Box>
            <FormSection title="Jenis & Outlet Tujuan" />
            <TextField
              select
              label="Jenis Tugas *"
              value={jenisTugasId}
              onChange={(e) => {
                setJenisTugasId(e.target.value);
                setErrors((p) => ({ ...p, jenisTugasId: '' }));
              }}
              error={Boolean(errors.jenisTugasId)}
              helperText={errors.jenisTugasId}
              fullWidth
            >
              {activeJenis.map((t) => (
                <MenuItem key={t.id} value={String(t.id)}>
                  {t.nama_tugas || t.nama}
                </MenuItem>
              ))}
            </TextField>
            <Box sx={{ mt: 1.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
                <Typography variant="caption" color="text.secondary">
                  Outlet Tujuan ({areaOutlets.length} outlet tersedia untuk sales ini) *
                </Typography>
                {areaOutlets.length > 1 && (
                  <Button size="small" onClick={toggleAllOutlets} sx={{ fontSize: 11, textTransform: 'none', py: 0 }}>
                    {outletIds.length === areaOutlets.length ? 'Batal Pilih Semua' : 'Pilih Semua'}
                  </Button>
                )}
              </Stack>
              <Box sx={{ maxHeight: 220, overflowY: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 1 }}>
                {areaOutlets.length ? (
                  areaOutlets.map((o) => {
                    const oArea = areasList.find((a) => Number(a.id) === Number(o.area_kerja_id ?? o.area_id));
                    const oAreaName = o.area_kerja?.nama_wilayah || oArea?.nama_wilayah || oArea?.nama;
                    return (
                      <FormControlLabel
                        key={o.id}
                        control={<Checkbox size="small" checked={outletIds.includes(o.id)} onChange={() => toggleOutlet(o.id)} />}
                        label={
                          <Typography variant="body2">
                            <b>{o.nama_outlet || o.nama}</b>
                            {oAreaName ? <span style={{ color: '#2563eb', fontSize: 12 }}> [{oAreaName}]</span> : ''}
                            {' '}<span style={{ color: '#64748b' }}>— {o.alamat}</span>
                          </Typography>
                        }
                        sx={{ display: 'flex', m: 0, py: 0.25, alignItems: 'flex-start' }}
                      />
                    );
                  })
                ) : (
                  <Typography variant="caption" color="text.secondary" sx={{ p: 1 }}>
                    Tidak ada outlet aktif yang terikat pada sales atau area kerja ini.
                  </Typography>
                )}
              </Box>
              {errors.outlets && <Typography variant="caption" color="error">{errors.outlets}</Typography>}
            </Box>
          </Box>

          <Box>
            <FormSection title="Catatan Tambahan" />
            <TextField
              label="Catatan Khusus (opsional, maks 255)"
              multiline
              minRows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              fullWidth
              inputProps={{ maxLength: 255 }}
            />
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: { xs: 2, sm: 2.5 }, justifyContent: 'flex-end', gap: 1.25 }}>
        <Button onClick={onClose} disabled={saving} variant="outlined" color="inherit" sx={{ borderRadius: 1, fontWeight: 600 }}>
          Batal
        </Button>
        <Button variant="contained" onClick={submit} disabled={saving} sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}>
          {saving ? 'Mendistribusikan…' : `Distribusikan Tugas${outletIds.length ? ` (${outletIds.length})` : ''}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ============ Dialog: UBAH JADWAL ============ */
function EditTaskDialog({ open, task, jenisTugasList, onClose, onSuccess }) {
  const { toast } = useToast();
  const [tanggal, setTanggal] = useState(todayISO());
  const [jenisTugasId, setJenisTugasId] = useState('');
  const [catatan, setCatatan] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && task) {
      setTanggal(task.tanggal || todayISO());
      setJenisTugasId(String(task.jenis_tugas_id || ''));
      setCatatan(task.catatan || '');
      setErr('');
    }
  }, [open, task]);

  const submit = async () => {
    if (!tanggal) return setErr('Tanggal wajib dipilih.');
    if (tanggal < todayISO()) return setErr('Tidak dapat menjadwalkan tugas untuk tanggal yang sudah lewat.');

    setSaving(true);
    try {
      await apiRequest(`/v1/tugas/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          tanggal_tugas: tanggal,
          jenis_tugas_id: jenisTugasId ? Number(jenisTugasId) : undefined,
          catatan: catatan.trim() || null,
        }),
      });
      toast('Jadwal tugas diperbarui.', 'success');
      await onSuccess();
      onClose();
    } catch (e) {
      setErr(e?.message || 'Gagal memperbarui jadwal tugas.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={Boolean(open && task)} onClose={() => !saving && onClose()} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ fontWeight: 800 }}>Ubah Jadwal Tugas</DialogTitle>
      <DialogContent dividers sx={{ overflowX: 'hidden' }}>
        <Stack spacing={2}>
          <TextField
            type="date"
            label="Tanggal Tugas *"
            value={tanggal}
            InputLabelProps={{ shrink: true }}
            onChange={(e) => { setTanggal(e.target.value); setErr(''); }}
            inputProps={{ min: todayISO() }}
          />
          <TextField select label="Jenis Tugas" value={jenisTugasId} onChange={(e) => setJenisTugasId(e.target.value)}>
            {jenisTugasList.filter((t) => (t.status || 'active') === 'active').map((t) => (
              <MenuItem key={t.id} value={String(t.id)}>
                {t.nama_tugas || t.nama}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Catatan (maks 255)"
            multiline
            minRows={2}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            inputProps={{ maxLength: 255 }}
          />
          {err && <Alert severity="error">{err}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button disabled={saving} onClick={onClose}>Batal</Button>
        <Button variant="contained" disabled={saving} onClick={submit}>
          {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ============ Dialog: DETAIL TUGAS ============ */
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

function TaskDetailDialog({ open, task, onClose, onEdit, isSupervisor }) {
  if (!task) return null;

  return (
    <Dialog open={Boolean(open && task)} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
      <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: { xs: 2, sm: 3 }, py: 2 }}>
        Detail Penugasan Harian — #TGS-{String(task.id).padStart(4, '0')}
      </DialogTitle>

      <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
        {(task.status === 'failed' || task.status === 'cancelled') && (
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 1.5 }}>
            Tugas ini berstatus <b>{task.status === 'failed' ? 'Kedaluwarsa / Gagal' : 'Dibatalkan'}</b> dan tidak dapat dilanjutkan.
          </Alert>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.5, mb: 3 }}>
          <KV label="ID Tugas" value={`#TGS-${String(task.id).padStart(4, '0')}`} />
          <KV label="Status Tugas" value={<StatusChip kind="task" status={task.status} />} />
          <KV label="Tanggal Tugas" value={task.tanggal || '-'} />
          <KV label="Jenis Aktivitas" value={task.jenis_tugas_nama || TASK_TYPE_LABEL[task.jenis_tugas_kode] || '-'} />
          <KV label="Sales Penanggung Jawab (PIC)" value={task.sales_nama} />
          <KV label="Outlet Tujuan" value={task.outlet_nama} />
          <KV label="Wilayah / Area Kerja" value={task.area_nama} />
          <KV label="Alamat Outlet" value={task.outlet_alamat} />
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5, p: 2, borderRadius: 1, bgcolor: 'action.hover', border: '1px solid', borderColor: 'divider' }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>TANGGAL JADWAL</Typography>
            <Typography variant="body1" sx={{ fontWeight: 700 }}>{task.tanggal || '-'}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, display: 'block' }}>WAKTU SELESAI</Typography>
            <Typography variant="body1" sx={{ fontWeight: 700 }}>{task.completed_at || 'Belum selesai'}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: 'primary.main', fontWeight: 800, display: 'block' }}>STATUS AKHIR</Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 850, color: 'primary.main' }}>
              {task.status === 'done' ? 'TERSELESAIKAN' : (task.status || 'PENDING').toUpperCase()}
            </Typography>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" onClick={onClose} sx={{ borderRadius: 1 }}>
          Tutup
        </Button>
        {isSupervisor && task.status === 'pending' && (
          <Button variant="contained" color="primary" onClick={() => { onClose(); onEdit(task); }} sx={{ borderRadius: 1, fontWeight: 700 }}>
            Ubah Jadwal
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

/* ============ HALAMAN UTAMA TASK DESKTOP ============ */
export default function TaskDesktop() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isSupervisor = String(user?.role || '').toLowerCase() === 'supervisor';

  const [tasks, setTasks] = useState([]);
  const [salesList, setSalesList] = useState([]);
  const [outletsList, setOutletsList] = useState([]);
  const [areasList, setAreasList] = useState([]);
  const [jenisTugasList, setJenisTugasList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState(todayISO());
  const [statusFilter, setStatusFilter] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [detailTask, setDetailTask] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFilter) params.set('tanggal_tugas', dateFilter);
      params.set('per_page', '100');

      const [tRes, sRes, oRes, aRes, jRes] = await Promise.all([
        apiRequest(`/v1/tugas?${params.toString()}`),
        apiRequest('/v1/sales?all=1').catch(() => apiRequest('/v1/sales?per_page=100').catch(() => [])),
        apiRequest('/v1/outlet?all=1').catch(() => apiRequest('/v1/outlet?per_page=100').catch(() => [])),
        apiRequest('/v1/area-kerja?all=1').catch(() => apiRequest('/v1/area-kerja?per_page=100').catch(() => [])),
        apiRequest('/v1/jenis-tugas?all=1').catch(() => apiRequest('/v1/jenis-tugas?per_page=100').catch(() => [])),
      ]);

      const salesItems = unwrapPaginated(sRes).items;
      const outletItems = unwrapPaginated(oRes).items;
      const areaItems = unwrapPaginated(aRes).items;
      const jenisItems = unwrapPaginated(jRes).items;

      setSalesList(salesItems);
      setOutletsList(outletItems);
      setAreasList(areaItems);
      setJenisTugasList(jenisItems);
      setTasks(
        unwrapPaginated(tRes).items.map((t) => normalizeTask(t, areaItems, outletItems))
      );
    } catch (err) {
      toast(err?.message || 'Gagal memuat jadwal tugas.', 'error');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const searchLower = search.trim().toLowerCase();

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!searchLower) return true;
      const tId = `#tgs-${String(t.id).padStart(4, '0')}`.toLowerCase();
      return (
        t.sales_nama.toLowerCase().includes(searchLower) ||
        t.outlet_nama.toLowerCase().includes(searchLower) ||
        t.outlet_alamat.toLowerCase().includes(searchLower) ||
        t.area_nama.toLowerCase().includes(searchLower) ||
        t.jenis_tugas_nama.toLowerCase().includes(searchLower) ||
        tId.includes(searchLower)
      );
    });
  }, [tasks, statusFilter, searchLower]);

  const cnt = (s) => tasks.filter((t) => t.status === s).length;

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await apiRequest(`/v1/tugas/${toDelete.id}`, { method: 'DELETE' });
      toast('Jadwal tugas dihapus.', 'success');
      await loadAll();
    } catch (err) {
      toast(err?.message || 'Gagal menghapus jadwal tugas.', 'error');
    } finally {
      setToDelete(null);
    }
  };

  return (
    <Box>
      <PageHeader
        title="Otomatisasi Tugas"
        subtitle="Penjadwalan rute & aktivitas harian tim sales — distribusi otomatis ke Web Mobile."
        action={
          isSupervisor && (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setCreateOpen(true)}>
              Buat Jadwal Tugas
            </Button>
          )
        }
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 1.5, mb: 2 }}>
        <StatCard icon={<AssignmentRoundedIcon />} value={tasks.length} label="Total Tugas" />
        <StatCard icon={<ScheduleRoundedIcon />} value={cnt('pending')} label="Pending" color="warning" />
        <StatCard icon={<AutorenewRoundedIcon />} value={cnt('in_progress')} label="Berlangsung" color="info" />
        <StatCard icon={<CancelRoundedIcon />} value={cnt('done')} label="Selesai" color="success" />
        <StatCard icon={<CancelRoundedIcon />} value={cnt('failed') + cnt('cancelled')} label="Gagal / Dibatalkan" color="error" />
      </Box>

      <FilterToolbar
        searchPlaceholder="Cari no. tugas, outlet, area, atau sales…"
        searchValue={search}
        onSearchChange={(v) => setSearch(v)}
        shownCount={filteredTasks.length}
        totalCount={tasks.length}
        unitLabel="tugas"
        hasActiveFilter={search !== '' || statusFilter !== 'all' || dateFilter !== todayISO()}
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          setDateFilter(todayISO());
        }}
      >
        <TextField
          type="date"
          label="Tanggal"
          value={dateFilter}
          InputLabelProps={{ shrink: true }}
          onChange={(e) => setDateFilter(e.target.value || todayISO())}
          sx={{ width: 165 }}
        />

        <TextField
          size="small"
          select
          label="Status Tugas"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          sx={{ width: 175 }}
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="pending">Belum Mulai</MenuItem>
          <MenuItem value="in_progress">Berlangsung</MenuItem>
          <MenuItem value="done">Selesai</MenuItem>
          <MenuItem value="failed">Gagal</MenuItem>
          <MenuItem value="cancelled">Dibatalkan</MenuItem>
        </TextField>
      </FilterToolbar>

      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflowX: 'auto', mt: 2 }}>
        {loading ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Tanggal</TableCell>
                <TableCell>Sales</TableCell>
                <TableCell>Outlet</TableCell>
                <TableCell>Area</TableCell>
                <TableCell>Jenis Tugas</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Catatan</TableCell>
                <TableCell align="right">Aksi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredTasks.length ? (
                filteredTasks.map((t) => (
                  <TableRow hover key={t.id} sx={{ cursor: 'pointer' }} onClick={() => setDetailTask(t)}>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{t.tanggal}</TableCell>
                    <TableCell>{t.sales_nama}</TableCell>
                    <TableCell>{t.outlet_nama}</TableCell>
                    <TableCell>{t.area_nama}</TableCell>
                    <TableCell>{t.jenis_tugas_nama}</TableCell>
                    <TableCell><StatusChip kind="task" status={t.status} /></TableCell>
                    <TableCell sx={{ maxWidth: 180 }}>
                      <Typography variant="caption" color="text.secondary" noWrap display="block">
                        {t.catatan || '-'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                        <Tooltip title="Detail">
                          <IconButton size="small" onClick={() => setDetailTask(t)}>
                            <VisibilityRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {isSupervisor && t.status === 'pending' && (
                          <>
                            <Tooltip title="Ubah">
                              <IconButton size="small" onClick={() => setEditTask(t)}>
                                <EditRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Hapus">
                              <IconButton size="small" color="error" onClick={() => setToDelete(t)}>
                                <DeleteRoundedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8}>
                    <EmptyState message="Belum ada jadwal pada tanggal/filter ini." />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </TableContainer>

      <Card sx={{ mt: 2 }}>
        <CardHeader title={`Progres per Sales (${dateFilter})`} titleTypographyProps={{ fontSize: 15, fontWeight: 700 }} />
        <CardContent>
          {salesList.filter((s) => (s.status || 'active') === 'active').map((s) => {
            const list = tasks.filter((t) => Number(t.sales_id) === Number(s.id));
            const done = list.filter((t) => t.status === 'done').length;
            const pct = list.length ? Math.round((done / list.length) * 100) : 0;
            return (
              <Box key={s.id} sx={{ mb: 1.75, '&:last-child': { mb: 0 } }}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
                  <Typography variant="body2" fontWeight={700}>{s.nama}</Typography>
                  <Typography variant="caption" color="text.secondary">{done}/{list.length} • {pct}%</Typography>
                </Stack>
                <LinearProgress variant="determinate" value={pct} sx={{ height: 8, borderRadius: 99 }} />
              </Box>
            );
          })}
        </CardContent>
      </Card>

      <Alert severity="info" sx={{ mt: 2 }}>
        Tugas yang masih <b>Pending / In-Progress</b> pada pukul 23:59 hari penugasan otomatis ditandai <b>Gagal</b> dan terkunci.
      </Alert>

      <TaskDetailDialog
        open={Boolean(detailTask)}
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onEdit={(task) => setEditTask(task)}
        isSupervisor={isSupervisor}
      />
      <CreateScheduleDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        salesList={salesList}
        outletsList={outletsList}
        areasList={areasList}
        jenisTugasList={jenisTugasList}
        onSuccess={loadAll}
      />
      <EditTaskDialog
        open={Boolean(editTask)}
        task={editTask}
        jenisTugasList={jenisTugasList}
        onClose={() => setEditTask(null)}
        onSuccess={loadAll}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Hapus Jadwal Tugas"
        message={toDelete ? `Hapus tugas "${toDelete.jenis_tugas_nama}" untuk ${toDelete.sales_nama} di ${toDelete.outlet_nama}?` : ''}
        confirmLabel="Ya, Hapus"
        confirmColor="error"
      />
    </Box>
  );
}