import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded';

import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DetailGrid, { ModalHeader } from '../../components/ui/DetailGrid';
import StatusChip from '../../components/ui/StatusChip';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, getServerErrorMessage, unwrapPaginated } from '../../utils/api';

const STATUS_LIST = ['Prospek', 'Follow Up', 'Negosiasi', 'Disetujui', 'Closing', 'Ditolak'];

export default function Prospek() {
  const { user } = useAuth();
  const { toast } = useToast();

  const role = String(user?.role || '').toLowerCase();
  const isFinance = role === 'finance';
  const readOnly = isFinance;
  const canView = ['admin', 'supervisor', 'finance'].includes(role);

  const [activeTab, setActiveTab] = useState('prospek');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [prospects, setProspects] = useState([]);
  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([]);
  const [salesList, setSalesList] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, cRes, aRes, sRes] = await Promise.all([
        apiRequest('/v1/prospek'),
        apiRequest('/v1/kategori-prospek').catch(() => []),
        apiRequest('/v1/area-kerja').catch(() => []),
        apiRequest('/v1/sales').catch(() => []),
      ]);

      const areaItems = unwrapPaginated(aRes).items.map((a) => ({
        ...a,
        nama: a.nama_wilayah || a.nama || '-',
      }));

      const salesItems = unwrapPaginated(sRes).items.map((s) => ({
        ...s,
        nama: s.nama || s.nama_sales || '-',
      }));

      const catItems = unwrapPaginated(cRes).items.map((c) => ({
        ...c,
        nama: c.nama_kategori || c.nama || '-',
        prioritas: c.prioritas || 'Sedang',
        deskripsi: c.deskripsi || '',
        status: c.status || 'active',
      }));

      setAreas(areaItems);
      setSalesList(salesItems);
      setCategories(catItems);

      setProspects(
        unwrapPaginated(pRes).items.map((p) => {
          const areaId = p.area_kerja_id ?? p.area_id;
          const catId = p.kategori_prospek_id ?? p.kategori_id;
          const salesId = p.penanggung_jawab_sales_id ?? p.sales_id;

          const areaObj = p.area_kerja || areaItems.find((a) => Number(a.id) === Number(areaId));
          const catObj = p.kategori_prospek || catItems.find((c) => Number(c.id) === Number(catId));
          const salesObj = p.sales || salesItems.find((s) => Number(s.id) === Number(salesId));

          return {
            ...p,
            nama: p.nama_toko || p.nama_prospek || p.nama || '-',
            pemilik: p.nama_pemilik || p.pemilik || '',
            telepon: p.kontak || p.telepon || '',
            alamat: p.alamat || '',
            area_id: areaId,
            area_nama: areaObj?.nama_wilayah || areaObj?.nama || '-',
            kategori_id: catId,
            kategori_nama: catObj?.nama_kategori || catObj?.nama || '-',
            sales_id: salesId || null,
            sales_nama: salesObj?.nama || salesObj?.nama_sales || '',
            status: p.status || p.status_prospek || 'Prospek',
            catatan: p.catatan || '',
            tanggal: String(p.created_at || p.tanggal || '').slice(0, 10),
          };
        })
      );
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat data prospek & kategori.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* ============================================================
     TAB 1 — DATA PROSPEK
     ============================================================ */
  const [searchP, setSearchP] = useState('');
  const [statusFilterP, setStatusFilterP] = useState('all');
  const [catFilterP, setCatFilterP] = useState('all');
  const [pageP, setPageP] = useState(0);
  const [rowsPerPageP, setRowsPerPageP] = useState(10);

  const [prospectFormOpen, setProspectFormOpen] = useState(false);
  const [prospectEditing, setProspectEditing] = useState(null);
  const [prospectValues, setProspectValues] = useState({
    nama: '',
    pemilik: '',
    telepon: '',
    alamat: '',
    area_id: '',
    sales_id: '',
    kategori_id: '',
    status: 'Prospek',
    catatan: '',
  });
  const [prospectDetail, setProspectDetail] = useState(null);
  const [confirmDelProspect, setConfirmDelProspect] = useState(null);

  const filteredProspects = useMemo(() => {
    return prospects.filter(
      (p) =>
        (catFilterP === 'all' || String(p.kategori_id) === catFilterP) &&
        (statusFilterP === 'all' || p.status === statusFilterP) &&
        (!searchP.trim() ||
          p.nama.toLowerCase().includes(searchP.trim().toLowerCase()) ||
          (p.alamat || '').toLowerCase().includes(searchP.trim().toLowerCase()))
    );
  }, [prospects, searchP, catFilterP, statusFilterP]);

  const pageCountP = Math.max(1, Math.ceil(filteredProspects.length / rowsPerPageP));
  const curPageP = Math.min(pageP, pageCountP - 1);
  const paginatedP = filteredProspects.slice(curPageP * rowsPerPageP, curPageP * rowsPerPageP + rowsPerPageP);

  const resetProspectForm = () => {
    setProspectValues({
      nama: '',
      pemilik: '',
      telepon: '',
      alamat: '',
      area_id: '',
      sales_id: '',
      kategori_id: '',
      status: 'Prospek',
      catatan: '',
    });
    setProspectEditing(null);
  };

  const openProspectCreate = () => {
    resetProspectForm();
    setProspectFormOpen(true);
  };

  const openProspectEdit = (rec) => {
    setProspectValues({
      nama: rec.nama === '-' ? '' : rec.nama,
      pemilik: rec.pemilik || '',
      telepon: rec.telepon || '',
      alamat: rec.alamat || '',
      area_id: rec.area_id ? String(rec.area_id) : '',
      sales_id: rec.sales_id ? String(rec.sales_id) : '',
      kategori_id: rec.kategori_id ? String(rec.kategori_id) : '',
      status: rec.status || 'Prospek',
      catatan: rec.catatan || '',
    });
    setProspectEditing(rec);
    setProspectFormOpen(true);
  };

  const handleProspectSubmit = async (keepOpen = false) => {
    if (!prospectValues.nama.trim()) {
      toast('Nama prospek wajib diisi.', 'warning');
      return;
    }
    if (!prospectValues.area_id) {
      toast('Area kerja wajib dipilih.', 'warning');
      return;
    }
    if (!prospectValues.kategori_id) {
      toast('Kategori prospek wajib dipilih.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nama_toko: prospectValues.nama.trim(),
        nama_pemilik: prospectValues.pemilik.trim() || null,
        kontak: prospectValues.telepon.trim() || null,
        alamat: prospectValues.alamat.trim() || '-',
        area_kerja_id: Number(prospectValues.area_id),
        penanggung_jawab_sales_id: prospectValues.sales_id ? Number(prospectValues.sales_id) : null,
        kategori_prospek_id: Number(prospectValues.kategori_id),
        status: prospectValues.status,
        catatan: prospectValues.catatan.trim() || null,
      };

      if (prospectEditing) {
        await apiRequest(`/v1/prospek/${prospectEditing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Data prospek berhasil diperbarui.', 'success');
      } else {
        await apiRequest('/v1/prospek', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('Prospek baru ditambahkan.', 'success');
      }

      await loadData();
      if (keepOpen && !prospectEditing) {
        resetProspectForm();
      } else {
        setProspectFormOpen(false);
        resetProspectForm();
      }
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan data prospek.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const executeDeleteProspect = async () => {
    if (!confirmDelProspect) return;
    setSaving(true);
    try {
      await apiRequest(`/v1/prospek/${confirmDelProspect.id}`, { method: 'DELETE' });
      toast('Prospek berhasil dihapus.', 'success');
      await loadData();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menghapus prospek.'), 'error');
    } finally {
      setSaving(false);
      setConfirmDelProspect(null);
    }
  };

  const toggleProspectStatus = async (rec) => {
    const isInactive = rec.status === 'Ditolak' || rec.status === 'inactive';
    const nextStatus = isInactive ? 'Prospek' : 'Ditolak';
    try {
      await apiRequest(`/v1/prospek/${rec.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast(`"${rec.nama}" ${nextStatus === 'Prospek' ? 'diaktifkan kembali.' : 'dinonaktifkan.'}`, 'info');
      await loadData();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mengubah status prospek.'), 'error');
    }
  };

  /* ============================================================
     TAB 2 — KATEGORI PROSPEK
     ============================================================ */
  const [searchC, setSearchC] = useState('');
  const [statusFilterC, setStatusFilterC] = useState('all');
  const [pageC, setPageC] = useState(0);
  const [rowsPerPageC, setRowsPerPageC] = useState(10);

  const [catFormOpen, setCatFormOpen] = useState(false);
  const [catEditing, setCatEditing] = useState(null);
  const [catValues, setCatValues] = useState({
    nama: '',
    prioritas: 'Sedang',
    deskripsi: '',
    status: 'active',
  });
  const [catDetail, setCatDetail] = useState(null);
  const [confirmDelCat, setConfirmDelCat] = useState(null);

  const filteredCategories = useMemo(() => {
    return categories.filter(
      (c) =>
        (!searchC.trim() || c.nama.toLowerCase().includes(searchC.trim().toLowerCase())) &&
        (statusFilterC === 'all' || (c.status || 'active') === statusFilterC)
    );
  }, [categories, searchC, statusFilterC]);

  const pageCountC = Math.max(1, Math.ceil(filteredCategories.length / rowsPerPageC));
  const curPageC = Math.min(pageC, pageCountC - 1);
  const paginatedC = filteredCategories.slice(curPageC * rowsPerPageC, curPageC * rowsPerPageC + rowsPerPageC);

  const resetCatForm = () => {
    setCatValues({ nama: '', prioritas: 'Sedang', deskripsi: '', status: 'active' });
    setCatEditing(null);
  };

  const openCatCreate = () => {
    resetCatForm();
    setCatFormOpen(true);
  };

  const openCatEdit = (rec) => {
    setCatValues({
      nama: rec.nama === '-' ? '' : rec.nama,
      prioritas: rec.prioritas || 'Sedang',
      deskripsi: rec.deskripsi || '',
      status: rec.status || 'active',
    });
    setCatEditing(rec);
    setCatFormOpen(true);
  };

  const handleCatSubmit = async (keepOpen = false) => {
    if (!catValues.nama.trim()) {
      toast('Nama kategori wajib diisi.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nama_kategori: catValues.nama.trim(),
        prioritas: catValues.prioritas,
        deskripsi: catValues.deskripsi.trim() || null,
        status: catValues.status,
      };

      if (catEditing) {
        await apiRequest(`/v1/kategori-prospek/${catEditing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast('Kategori prospek berhasil diperbarui.', 'success');
      } else {
        await apiRequest('/v1/kategori-prospek', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('Kategori prospek baru ditambahkan.', 'success');
      }

      await loadData();
      if (keepOpen && !catEditing) {
        resetCatForm();
      } else {
        setCatFormOpen(false);
        resetCatForm();
      }
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menyimpan kategori prospek.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const executeDeleteCat = async () => {
    if (!confirmDelCat) return;
    setSaving(true);
    try {
      const res = await apiRequest(`/v1/kategori-prospek/${confirmDelCat.id}`, { method: 'DELETE' });
      toast(res?.message || 'Kategori prospek berhasil dihapus.', res?.soft_deleted ? 'info' : 'success');
      await loadData();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menghapus kategori prospek.'), 'error');
    } finally {
      setSaving(false);
      setConfirmDelCat(null);
    }
  };

  const toggleCatStatus = async (rec) => {
    const next = rec.status === 'active' ? 'inactive' : 'active';
    try {
      await apiRequest(`/v1/kategori-prospek/${rec.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      toast(`"${rec.nama}" ${next === 'active' ? 'diaktifkan kembali.' : 'dinonaktifkan.'}`, next === 'active' ? 'success' : 'info');
      await loadData();
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mengubah status kategori.'), 'error');
    }
  };

  if (!canView) {
    return <Alert severity="error">Akses ditolak — Anda tidak memiliki izin membuka halaman ini.</Alert>;
  }

  const tabBtn = (key, label) => (
    <Button
      size="small"
      variant={activeTab === key ? 'contained' : 'outlined'}
      color={activeTab === key ? 'primary' : 'inherit'}
      onClick={() => setActiveTab(key)}
      sx={{ borderRadius: 1, fontWeight: 700, textTransform: 'none', border: '1px solid', borderColor: 'divider' }}
    >
      {label}
    </Button>
  );

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="Master Prospek dan Kategori Prospek"
        subtitle="Kelola data calon mitra toko (prospek) sebagai master utama, dengan klasifikasi kategori prospek sebagai sub-master."
        action={
          !readOnly && (
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={activeTab === 'prospek' ? openProspectCreate : openCatCreate}
              sx={{ borderRadius: 1.25 }}
            >
              Tambah {activeTab === 'prospek' ? 'Prospek' : 'Kategori'}
            </Button>
          )
        }
      />

      <Box sx={{ display: 'flex', gap: 1, mb: 2.5, borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}>
        {tabBtn('prospek', 'Data Prospek')}
        {tabBtn('kategori', 'Kategori Prospek')}
      </Box>

      {/* ============ TAB 1: DATA PROSPEK ============ */}
      {activeTab === 'prospek' && (
        <>
          <FilterToolbar
            searchValue={searchP}
            onSearchChange={(v) => { setSearchP(v); setPageP(0); }}
            searchPlaceholder="Cari nama prospek atau alamat…"
            shownCount={filteredProspects.length}
            totalCount={prospects.length}
            unitLabel="prospek"
            hasActiveFilter={searchP !== '' || catFilterP !== 'all' || statusFilterP !== 'all'}
            onReset={() => { setSearchP(''); setCatFilterP('all'); setStatusFilterP('all'); setPageP(0); }}
          >
            <TextField size="small" select label="Kategori" value={catFilterP} onChange={(e) => { setCatFilterP(e.target.value); setPageP(0); }} sx={{ width: 165 }}>
              <MenuItem value="all">Semua Kategori</MenuItem>
              {categories.map((c) => (
                <MenuItem key={c.id} value={String(c.id)}>{c.nama}</MenuItem>
              ))}
            </TextField>
            <TextField size="small" select label="Status Prospek" value={statusFilterP} onChange={(e) => { setStatusFilterP(e.target.value); setPageP(0); }} sx={{ width: 175 }}>
              <MenuItem value="all">Semua Status</MenuItem>
              {STATUS_LIST.map((s) => (
                <MenuItem key={s} value={s}>{s}</MenuItem>
              ))}
            </TextField>
          </FilterToolbar>

          <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.25, overflowX: 'auto', bgcolor: 'background.paper' }}>
            {loading ? (
              <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={28} /></Box>
            ) : (
              <>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Nama Prospek / Toko</TableCell>
                      <TableCell>Pemilik</TableCell>
                      <TableCell>Kontak</TableCell>
                      <TableCell>Area</TableCell>
                      <TableCell>PIC Sales</TableCell>
                      <TableCell>Kategori</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Aksi</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paginatedP.length ? (
                      paginatedP.map((p) => (
                        <TableRow key={p.id} hover sx={{ opacity: p.status === 'Ditolak' || p.status === 'inactive' ? 0.6 : 1, transition: 'background-color 0.15s ease' }}>
                          <TableCell>
                            <Box title={p.nama} sx={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <Typography variant="body2" fontWeight={700}>{p.nama}</Typography>
                            </Box>
                            <Box title={p.alamat || '-'} sx={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              <Typography variant="caption" color="text.secondary">{p.alamat || '-'}</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>{p.pemilik || '-'}</TableCell>
                          <TableCell sx={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{p.telepon || '-'}</TableCell>
                          <TableCell>{p.area_nama}</TableCell>
                          <TableCell>{p.sales_nama || <Typography variant="caption" color="text.secondary">belum ada</Typography>}</TableCell>
                          <TableCell>
                            <Box sx={{ display: 'inline-block', px: 0.75, py: 0.2, borderRadius: '4px', bgcolor: '#f8fafc', border: '1px solid', borderColor: '#cbd5e1', color: '#475569', fontSize: '0.725rem', fontWeight: 650, whiteSpace: 'nowrap' }}>
                              {p.kategori_nama || '-'}
                            </Box>
                          </TableCell>
                          <TableCell><StatusChip kind="prospect" status={p.status} size="small" /></TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                              <Tooltip title="Detail Data">
                                <IconButton size="small" onClick={() => setProspectDetail(p)} sx={{ '&:hover': { color: 'primary.main' } }}>
                                  <VisibilityRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              {!readOnly && (
                                <>
                                  <Tooltip title="Ubah Data">
                                    <IconButton size="small" onClick={() => openProspectEdit(p)} sx={{ '&:hover': { color: 'primary.main' } }}>
                                      <EditRoundedIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title={p.status === 'Ditolak' ? 'Aktifkan Kembali' : 'Nonaktifkan'}>
                                    <IconButton size="small" color={p.status === 'Ditolak' ? 'success' : 'warning'} onClick={() => toggleProspectStatus(p)}>
                                      {p.status === 'Ditolak' ? <LockOpenRoundedIcon fontSize="small" /> : <LockRoundedIcon fontSize="small" />}
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Hapus">
                                    <IconButton size="small" color="error" onClick={() => setConfirmDelProspect(p)}>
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
                        <TableCell colSpan={8}><EmptyState message="Belum ada data prospek." /></TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                <TablePagination
                  component="div"
                  count={filteredProspects.length}
                  page={curPageP}
                  onPageChange={(e, v) => setPageP(v)}
                  rowsPerPage={rowsPerPageP}
                  onRowsPerPageChange={(e) => { setRowsPerPageP(parseInt(e.target.value, 10)); setPageP(0); }}
                  rowsPerPageOptions={[10, 25, 50]}
                  labelRowsPerPage="Baris per halaman"
                  labelDisplayedRows={({ from, to, count }) => `${from}–${to} dari ${count}`}
                  sx={{ borderTop: '1px solid', borderColor: 'divider' }}
                />
              </>
            )}
          </TableContainer>

          {prospectDetail && (
            <Dialog open={true} onClose={() => setProspectDetail(null)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.25 } }}>
              <ModalHeader title={`Detail Prospek — ${prospectDetail.nama}`} subtitle="Informasi lengkap data calon mitra toko" onClose={() => setProspectDetail(null)} />
              <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
                <Stack spacing={2.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <StatusChip kind="prospect" status={prospectDetail.status} size="small" />
                    <Typography variant="caption" color="text.secondary">ID Data: #{prospectDetail.id}</Typography>
                  </Stack>
                  <DetailGrid
                    items={[
                      { key: 'name', label: 'Nama Toko Prospek', value: prospectDetail.nama },
                      { key: 'category', label: 'Kategori Prioritas', value: prospectDetail.kategori_nama || '-' },
                      { key: 'owner', label: 'Nama Pemilik', value: prospectDetail.pemilik || '-' },
                      { key: 'phone', label: 'No. Telepon / WhatsApp', value: prospectDetail.telepon || '-' },
                      { key: 'area', label: 'Wilayah / Area Kerja', value: prospectDetail.area_nama },
                      { key: 'sales', label: 'PIC Sales Penanggung Jawab', value: prospectDetail.sales_nama || 'Belum Ditugaskan' },
                      { key: 'createdAt', label: 'Tanggal Registrasi', value: prospectDetail.tanggal || '-' },
                      { key: 'address', label: 'Alamat Lengkap', value: prospectDetail.alamat || '-', isLong: true },
                      { key: 'note', label: 'Catatan Tambahan', value: prospectDetail.catatan || '-', isLong: true },
                    ]}
                    columns={2}
                  />
                </Stack>
              </DialogContent>
              <DialogActions sx={{ p: 2, justifyContent: 'flex-end', gap: 1.25 }}>
                <Button variant="outlined" color="inherit" onClick={() => setProspectDetail(null)} sx={{ borderRadius: 1, fontWeight: 600 }}>Tutup</Button>
                {!readOnly && (
                  <Button variant="contained" startIcon={<EditRoundedIcon fontSize="small" />} onClick={() => { openProspectEdit(prospectDetail); setProspectDetail(null); }} sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}>
                    Ubah Data
                  </Button>
                )}
              </DialogActions>
            </Dialog>
          )}

          <Dialog open={prospectFormOpen} onClose={() => !saving && setProspectFormOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.25 } }}>
            <Box sx={{ px: 3, py: 2.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h6" fontWeight={800}>{prospectEditing ? 'Ubah Data Prospek' : 'Tambah Prospek Baru'}</Typography>
              <Typography variant="caption" color="text.secondary">Isi data calon mitra toko, kontak, dan klasifikasi awal.</Typography>
            </Box>
            <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
              <Stack spacing={2.5}>
                <Box>
                  <Box sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.675rem', textTransform: 'uppercase', mb: 1 }}>Identitas Toko</Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                    <TextField label="Nama Prospek / Toko *" value={prospectValues.nama} onChange={(e) => setProspectValues((f) => ({ ...f, nama: e.target.value }))} inputProps={{ maxLength: 100 }} fullWidth />
                    <TextField label="Nama Pemilik" value={prospectValues.pemilik} onChange={(e) => setProspectValues((f) => ({ ...f, pemilik: e.target.value }))} inputProps={{ maxLength: 100 }} fullWidth />
                  </Box>
                </Box>
                <Box>
                  <Box sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.675rem', textTransform: 'uppercase', mb: 1 }}>Kontak & Lokasi</Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                    <TextField label="No. Telepon" value={prospectValues.telepon} onChange={(e) => setProspectValues((f) => ({ ...f, telepon: e.target.value }))} inputProps={{ maxLength: 15 }} fullWidth />
                    <TextField label="Alamat" value={prospectValues.alamat} onChange={(e) => setProspectValues((f) => ({ ...f, alamat: e.target.value }))} inputProps={{ maxLength: 200 }} fullWidth />
                  </Box>
                </Box>
                <Box>
                  <Box sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.675rem', textTransform: 'uppercase', mb: 1 }}>Klasifikasi & Penanggung Jawab</Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                    <TextField select label="Area Kerja *" value={prospectValues.area_id} onChange={(e) => setProspectValues((f) => ({ ...f, area_id: e.target.value }))} fullWidth>
                      {areas.filter((a) => (a.status || 'active') === 'active').map((a) => (
                        <MenuItem key={a.id} value={String(a.id)}>{a.nama}</MenuItem>
                      ))}
                    </TextField>
                    <TextField select label="PIC Sales" value={prospectValues.sales_id} onChange={(e) => setProspectValues((f) => ({ ...f, sales_id: e.target.value }))} fullWidth>
                      <MenuItem value="">— Belum ditentukan —</MenuItem>
                      {salesList.filter((s) => (s.status || 'active') === 'active').map((s) => (
                        <MenuItem key={s.id} value={String(s.id)}>{s.nama}</MenuItem>
                      ))}
                    </TextField>
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1.5 }}>
                    <TextField select label="Kategori Prospek *" value={prospectValues.kategori_id} onChange={(e) => setProspectValues((f) => ({ ...f, kategori_id: e.target.value }))} fullWidth>
                      <MenuItem value="">— Pilih Kategori —</MenuItem>
                      {categories.map((c) => (
                        <MenuItem key={c.id} value={String(c.id)}>{c.nama}</MenuItem>
                      ))}
                    </TextField>
                    <TextField select label="Status" value={prospectValues.status} onChange={(e) => setProspectValues((f) => ({ ...f, status: e.target.value }))} fullWidth>
                      {STATUS_LIST.map((s) => (
                        <MenuItem key={s} value={s}>{s}</MenuItem>
                      ))}
                    </TextField>
                  </Box>
                </Box>
                <Box>
                  <Box sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.675rem', textTransform: 'uppercase', mb: 1 }}>Catatan Tambahan</Box>
                  <TextField label="Catatan" multiline minRows={2} value={prospectValues.catatan} onChange={(e) => setProspectValues((f) => ({ ...f, catatan: e.target.value }))} inputProps={{ maxLength: 255 }} fullWidth />
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, justifyContent: 'flex-end', gap: 1.25 }}>
              <Button onClick={() => setProspectFormOpen(false)} disabled={saving} variant="outlined" color="inherit" sx={{ borderRadius: 1, fontWeight: 600 }}>Batal</Button>
              {!prospectEditing && (
                <Button onClick={() => handleProspectSubmit(true)} disabled={saving} variant="outlined" color="primary" sx={{ borderRadius: 1, fontWeight: 600 }}>
                  Simpan &amp; Tambah Lagi
                </Button>
              )}
              <Button variant="contained" disabled={saving} onClick={() => handleProspectSubmit(false)} sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}>
                {saving ? 'Menyimpan…' : prospectEditing ? 'Simpan Perubahan' : 'Simpan Prospek'}
              </Button>
            </DialogActions>
          </Dialog>

          <ConfirmDialog
            open={!!confirmDelProspect}
            onClose={() => setConfirmDelProspect(null)}
            onConfirm={executeDeleteProspect}
            title="Hapus Prospek"
            message={`Data "${confirmDelProspect?.nama}" akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan.`}
            confirmLabel="Hapus Permanen"
            confirmColor="error"
          />
        </>
      )}

      {/* ============ TAB 2: KATEGORI PROSPEK ============ */}
      {activeTab === 'kategori' && (
        <>
          <FilterToolbar
            searchValue={searchC}
            onSearchChange={(v) => { setSearchC(v); setPageC(0); }}
            searchPlaceholder="Cari nama kategori…"
            shownCount={filteredCategories.length}
            totalCount={categories.length}
            unitLabel="kategori"
            hasActiveFilter={searchC !== '' || statusFilterC !== 'all'}
            onReset={() => { setSearchC(''); setStatusFilterC('all'); setPageC(0); }}
          >
            <TextField size="small" select label="Status" value={statusFilterC} onChange={(e) => { setStatusFilterC(e.target.value); setPageC(0); }} sx={{ width: 175 }}>
              <MenuItem value="all">Semua Status</MenuItem>
              <MenuItem value="active">Aktif</MenuItem>
              <MenuItem value="inactive">Nonaktif</MenuItem>
            </TextField>
          </FilterToolbar>

          <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.25, overflowX: 'auto', bgcolor: 'background.paper' }}>
            {loading ? (
              <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress size={28} /></Box>
            ) : (
              <>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Nama Kategori</TableCell>
                      <TableCell>Prioritas</TableCell>
                      <TableCell>Deskripsi</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Aksi</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {paginatedC.length ? (
                      paginatedC.map((c) => (
                        <TableRow key={c.id} hover sx={{ opacity: (c.status || 'active') === 'inactive' ? 0.6 : 1, transition: 'background-color 0.15s ease' }}>
                          <TableCell><Typography variant="body2" fontWeight={600}>{c.nama}</Typography></TableCell>
                          <TableCell><Chip size="small" label={c.prioritas} sx={{ fontSize: '0.725rem', fontWeight: 700 }} /></TableCell>
                          <TableCell sx={{ fontSize: 12.5 }}>{c.deskripsi || '-'}</TableCell>
                          <TableCell><StatusChip kind="active" status={c.status} size="small" /></TableCell>
                          <TableCell align="right">
                            <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                              <Tooltip title="Detail Data">
                                <IconButton size="small" onClick={() => setCatDetail(c)} sx={{ '&:hover': { color: 'primary.main' } }}>
                                  <VisibilityRoundedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              {!readOnly && (
                                <>
                                  <Tooltip title="Ubah Data">
                                    <IconButton size="small" onClick={() => openCatEdit(c)} sx={{ '&:hover': { color: 'primary.main' } }}>
                                      <EditRoundedIcon fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title={c.status === 'active' ? 'Nonaktifkan' : 'Aktifkan Kembali'}>
                                    <IconButton size="small" color={c.status === 'active' ? 'warning' : 'success'} onClick={() => toggleCatStatus(c)}>
                                      {c.status === 'active' ? <LockRoundedIcon fontSize="small" /> : <LockOpenRoundedIcon fontSize="small" />}
                                    </IconButton>
                                  </Tooltip>
                                  <Tooltip title="Hapus">
                                    <IconButton size="small" color="error" onClick={() => setConfirmDelCat(c)}>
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
                        <TableCell colSpan={5}><EmptyState message="Belum ada kategori prospek." /></TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
                <TablePagination
                  component="div"
                  count={filteredCategories.length}
                  page={curPageC}
                  onPageChange={(e, v) => setPageC(v)}
                  rowsPerPage={rowsPerPageC}
                  onRowsPerPageChange={(e) => { setRowsPerPageC(parseInt(e.target.value, 10)); setPageC(0); }}
                  rowsPerPageOptions={[10, 25, 50]}
                  labelRowsPerPage="Baris per halaman"
                  labelDisplayedRows={({ from, to, count }) => `${from}–${to} dari ${count}`}
                  sx={{ borderTop: '1px solid', borderColor: 'divider' }}
                />
              </>
            )}
          </TableContainer>

          {catDetail && (
            <Dialog open={true} onClose={() => setCatDetail(null)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.25 } }}>
              <ModalHeader title={`Detail Kategori — ${catDetail.nama}`} subtitle="Informasi lengkap klasifikasi prioritas prospek" onClose={() => setCatDetail(null)} />
              <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
                <Stack spacing={2.5}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <StatusChip kind="active" status={catDetail.status} size="small" />
                    <Typography variant="caption" color="text.secondary">ID Data: #{catDetail.id}</Typography>
                  </Stack>
                  <DetailGrid
                    items={[
                      { key: 'name', label: 'Nama Kategori', value: catDetail.nama },
                      { key: 'priority', label: 'Prioritas', value: catDetail.prioritas },
                      { key: 'desc', label: 'Deskripsi / Syarat Kelayakan', value: catDetail.deskripsi || '-', isLong: true },
                    ]}
                    columns={2}
                  />
                  <Box sx={{ pt: 1 }}>
                    <Typography variant="caption" fontWeight={750} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: '0.04em', display: 'block', mb: 1 }}>
                      Relasi Data
                    </Typography>
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
                      <Box sx={{ px: 1.25, py: 0.4, borderRadius: '6px', bgcolor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontSize: '0.75rem', fontWeight: 650 }}>
                        {prospects.filter((p) => Number(p.kategori_id) === Number(catDetail.id)).length} prospek terkait
                      </Box>
                      <Box sx={{ px: 1.25, py: 0.4, borderRadius: '6px', bgcolor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', fontSize: '0.75rem', fontWeight: 650 }}>
                        Kategori dapat digunakan pada audit toko
                      </Box>
                    </Stack>
                  </Box>
                </Stack>
              </DialogContent>
              <DialogActions sx={{ p: 2, justifyContent: 'flex-end', gap: 1.25 }}>
                <Button variant="outlined" color="inherit" onClick={() => setCatDetail(null)} sx={{ borderRadius: 1, fontWeight: 600 }}>Tutup</Button>
                {!readOnly && (
                  <Button variant="contained" startIcon={<EditRoundedIcon fontSize="small" />} onClick={() => { openCatEdit(catDetail); setCatDetail(null); }} sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}>
                    Ubah Data
                  </Button>
                )}
              </DialogActions>
            </Dialog>
          )}

          <Dialog open={catFormOpen} onClose={() => !saving && setCatFormOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.25 } }}>
            <Box sx={{ px: 3, py: 2.5, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h6" fontWeight={800}>{catEditing ? 'Ubah Kategori Prospek' : 'Tambah Kategori Prospek'}</Typography>
              <Typography variant="caption" color="text.secondary">Klasifikasi tingkatan potensi calon pelanggan (Hot/Warm/Cold Lead).</Typography>
            </Box>
            <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField label="Nama Kategori *" value={catValues.nama} onChange={(e) => setCatValues((f) => ({ ...f, nama: e.target.value }))} fullWidth inputProps={{ maxLength: 50 }} />
                <TextField select label="Prioritas" value={catValues.prioritas} onChange={(e) => setCatValues((f) => ({ ...f, prioritas: e.target.value }))} fullWidth>
                  <MenuItem value="Tinggi">Tinggi</MenuItem>
                  <MenuItem value="Sedang">Sedang</MenuItem>
                  <MenuItem value="Rendah">Rendah</MenuItem>
                </TextField>
                <TextField label="Deskripsi / Syarat Kelayakan" multiline minRows={2} value={catValues.deskripsi} onChange={(e) => setCatValues((f) => ({ ...f, deskripsi: e.target.value }))} fullWidth inputProps={{ maxLength: 200 }} sx={{ gridColumn: '1 / -1' }} />
                <TextField select label="Status" value={catValues.status} onChange={(e) => setCatValues((f) => ({ ...f, status: e.target.value }))} fullWidth>
                  <MenuItem value="active">Aktif</MenuItem>
                  <MenuItem value="inactive">Nonaktif</MenuItem>
                </TextField>
              </Box>
            </DialogContent>
            <DialogActions sx={{ p: 2, justifyContent: 'flex-end', gap: 1.25 }}>
              <Button onClick={() => setCatFormOpen(false)} disabled={saving} variant="outlined" color="inherit" sx={{ borderRadius: 1, fontWeight: 600 }}>Batal</Button>
              {!catEditing && (
                <Button onClick={() => handleCatSubmit(true)} disabled={saving} variant="outlined" color="primary" sx={{ borderRadius: 1, fontWeight: 600 }}>
                  Simpan &amp; Tambah Lagi
                </Button>
              )}
              <Button variant="contained" disabled={saving} onClick={() => handleCatSubmit(false)} sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}>
                {saving ? 'Menyimpan…' : catEditing ? 'Simpan Perubahan' : 'Simpan Kategori'}
              </Button>
            </DialogActions>
          </Dialog>

          <ConfirmDialog
            open={!!confirmDelCat}
            onClose={() => setConfirmDelCat(null)}
            onConfirm={executeDeleteCat}
            title="Hapus Kategori Prospek"
            message={`Data "${confirmDelCat?.nama}" akan dihapus permanen dari database. Tindakan ini tidak dapat dibatalkan.`}
            confirmLabel="Hapus Permanen"
            confirmColor="error"
          />
        </>
      )}
    </Box>
  );
}