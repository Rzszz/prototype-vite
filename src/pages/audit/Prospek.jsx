import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import AddRoundedIcon from '@mui/icons-material/AddRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';

import StatCard from '../../components/ui/StatCard';
import PageHeader from '../../components/ui/PageHeader';
import EmptyState from '../../components/ui/EmptyState';
import FilterToolbar from '../../components/ui/FilterToolbar';
import { FormSection, ModalHeader } from '../../components/ui/DetailGrid';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, unwrapPaginated } from '../../utils/api';

const CAT_STYLES = {
  'Hot Lead': { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  'Warm Lead': { bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  'Cold Lead': { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
};

const STATUS_STYLES = {
  Prospek: { bg: '#f8fafc', color: '#475569', border: '#cbd5e1' },
  'Follow Up': { bg: '#faf5ff', color: '#7e22ce', border: '#e9d5ff' },
  Negosiasi: { bg: '#eff6ff', color: '#1d4ed8', border: '#fecaca' },
  Disetujui: { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  Closing: { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  Ditolak: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
};

const STATUS_LIST = ['Prospek', 'Follow Up', 'Negosiasi', 'Disetujui', 'Ditolak'];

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

function ProspectDetailDialog({ open, prospect, onClose, onPic, isSupervisor }) {
  if (!prospect) return null;

  return (
    <Dialog open={Boolean(open && prospect)} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
      <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: { xs: 2, sm: 3 }, py: 2 }}>
        Detail Calon Mitra Toko — {prospect.nama}
      </DialogTitle>

      <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
        <Alert severity={prospect.status === 'Disetujui' ? 'success' : prospect.status === 'Ditolak' ? 'error' : 'info'} sx={{ mb: 2.5, borderRadius: 1.5 }}>
          Status Akuisisi: <b>{prospect.status}</b> — Kategori Klasifikasi: <b>{prospect.kategori_nama}</b>
        </Alert>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3, rowGap: 0.5 }}>
          <KV label="Nama Toko Prospek" value={prospect.nama} />
          <KV label="Kategori Prioritas" value={prospect.kategori_nama} />
          <KV label="Nama Pemilik" value={prospect.pemilik || '-'} />
          <KV label="No. Telepon / WhatsApp" value={prospect.telepon || '-'} />
          <KV label="Wilayah / Area Kerja" value={prospect.area_nama} />
          <KV label="PIC Sales Penanggung Jawab" value={prospect.sales_nama || 'Belum Ditugaskan'} />
          <KV label="Tanggal Registrasi" value={prospect.tanggal || '-'} />
          <KV label="Alamat Lengkap" value={prospect.alamat || '-'} />
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
        <Button variant="outlined" color="inherit" onClick={onClose} sx={{ borderRadius: 1 }}>
          Tutup
        </Button>
        {isSupervisor && (
          <Button variant="contained" color="primary" onClick={() => { onClose(); onPic(prospect); }} sx={{ borderRadius: 1, fontWeight: 700 }}>
            Atur PIC Sales
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default function Prospek() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [prospects, setProspects] = useState([]);
  const [areas, setAreas] = useState([]);
  const [salesList, setSalesList] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [q, setQ] = useState('');
  const [picId, setPicId] = useState(null);
  const [picSales, setPicSales] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [detailProspect, setDetailProspect] = useState(null);
  const [form, setForm] = useState({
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
  const [formErr, setFormErr] = useState({});

  const isSupervisor = user?.role === 'supervisor';
  const canView = isSupervisor || user?.role === 'admin';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, aRes, sRes, cRes] = await Promise.all([
        apiRequest('/v1/prospek'),
        apiRequest('/v1/area-kerja').catch(() => []),
        apiRequest('/v1/sales').catch(() => []),
        apiRequest('/v1/kategori-prospek').catch(() => []),
      ]);

      const areaItems = unwrapPaginated(aRes).items;
      const salesItems = unwrapPaginated(sRes).items;
      const catItems = unwrapPaginated(cRes).items;

      setAreas(areaItems);
      setSalesList(salesItems);
      setCategories(catItems);

      setProspects(
        unwrapPaginated(pRes).items.map((p) => {
          const areaId = p.area_kerja_id ?? p.area_id;
          const catId = p.kategori_prospek_id ?? p.kategori_id;
          const areaObj = p.area_kerja || areaItems.find((a) => Number(a.id) === Number(areaId));
          const catObj = p.kategori_prospek || catItems.find((c) => Number(c.id) === Number(catId));
          const salesObj = p.sales || salesItems.find((s) => Number(s.id) === Number(p.sales_id));
          return {
            ...p,
            nama: p.nama_prospek || p.nama || '-',
            pemilik: p.nama_pemilik || p.pemilik || '',
            telepon: p.kontak || p.telepon || '',
            area_id: areaId,
            area_nama: areaObj?.nama_wilayah || areaObj?.nama || '-',
            kategori_id: catId,
            kategori_nama: catObj?.nama_kategori || catObj?.nama || 'Cold Lead',
            sales_nama: salesObj?.nama || '',
            status: p.status_prospek || p.status || 'Prospek',
            tanggal: String(p.created_at || p.tanggal || '').slice(0, 10),
          };
        })
      );
    } catch (err) {
      toast(err?.message || 'Gagal memuat daftar prospek.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!canView) {
    return <Alert severity="error">Akses ditolak — halaman Prospek &amp; Klasifikasi hanya untuk <b>Supervisor &amp; Admin</b>.</Alert>;
  }

  const filtered = prospects.filter(
    (p) =>
      (catFilter === 'all' || String(p.kategori_id) === catFilter) &&
      (statusFilter === 'all' || p.status === statusFilter) &&
      (!q.trim() || p.nama.toLowerCase().includes(q.trim().toLowerCase()) || (p.alamat || '').toLowerCase().includes(q.trim().toLowerCase()))
  );

  const catChip = (nama) => {
    const style = CAT_STYLES[nama] || { bg: '#f8fafc', color: '#475569', border: '#cbd5e1' };
    return (
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          px: 1,
          py: 0.35,
          borderRadius: '4px',
          bgcolor: style.bg,
          color: style.color,
          border: '1px solid',
          borderColor: style.border,
          fontSize: '0.725rem',
          fontWeight: 650,
          whiteSpace: 'nowrap',
        }}
      >
        {nama || '-'}
      </Box>
    );
  };

  const statusChip = (s) => {
    const style = STATUS_STYLES[s] || { bg: '#f8fafc', color: '#475569', border: '#cbd5e1' };
    return (
      <Box
        component="span"
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          px: 1,
          py: 0.35,
          borderRadius: '4px',
          bgcolor: style.bg,
          color: style.color,
          border: '1px solid',
          borderColor: style.border,
          fontSize: '0.725rem',
          fontWeight: 650,
          whiteSpace: 'nowrap',
        }}
      >
        {s || '-'}
      </Box>
    );
  };

  const savePic = async () => {
    if (!picSales || !picId) return;
    setSaving(true);
    try {
      await apiRequest(`/v1/prospek/${picId}`, {
        method: 'PUT',
        body: JSON.stringify({ sales_id: Number(picSales) }),
      });
      toast('PIC prospek berhasil diperbarui.', 'success');
      await loadData();
      setPicId(null);
    } catch (err) {
      toast(err?.message || 'Gagal memperbarui PIC prospek.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitAdd = async () => {
    const errs = {};
    if (!form.nama.trim()) errs.nama = 'Nama prospek wajib diisi.';
    if (!form.area_id) errs.area_id = 'Area kerja wajib dipilih.';
    setFormErr(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      await apiRequest('/v1/prospek', {
        method: 'POST',
        body: JSON.stringify({
          nama_prospek: form.nama.trim(),
          nama_pemilik: form.pemilik.trim() || null,
          kontak: form.telepon.trim() || null,
          alamat: form.alamat.trim() || '-',
          area_kerja_id: Number(form.area_id),
          sales_id: form.sales_id ? Number(form.sales_id) : null,
          kategori_prospek_id: form.kategori_id ? Number(form.kategori_id) : null,
          status_prospek: form.status,
          catatan: form.catatan.trim() || null,
        }),
      });
      toast('Prospek baru ditambahkan.', 'success');
      await loadData();
      setAddOpen(false);
      setForm({ nama: '', pemilik: '', telepon: '', alamat: '', area_id: '', sales_id: '', kategori_id: '', status: 'Prospek', catatan: '' });
    } catch (err) {
      toast(err?.message || 'Gagal menyimpan prospek baru.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const countCat = (nama) => prospects.filter((p) => p.kategori_nama === nama).length;

  return (
    <Box>
      <PageHeader
        title="Prospek & Klasifikasi"
        subtitle={`Hasil pemetaan calon pelanggan dari audit lapangan${isSupervisor ? '' : ' (Mode Pemantauan Admin)'}.`}
        action={
          isSupervisor && (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={() => setAddOpen(true)}>
              Tambah Prospek
            </Button>
          )
        }
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 1.5, mb: 2 }}>
        <StatCard icon={<TrackChangesRoundedIcon />} value={prospects.length} label="Total prospek" />
        <StatCard icon={<TrackChangesRoundedIcon />} value={countCat('Hot Lead')} label="Hot Lead" color="error" />
        <StatCard icon={<TrackChangesRoundedIcon />} value={countCat('Warm Lead')} label="Warm Lead" color="warning" />
        <StatCard icon={<TrackChangesRoundedIcon />} value={countCat('Cold Lead')} label="Cold Lead" color="info" />
      </Box>

      <FilterToolbar
        searchValue={q}
        onSearchChange={(v) => setQ(v)}
        searchPlaceholder="Cari nama prospek atau alamat…"
        shownCount={filtered.length}
        totalCount={prospects.length}
        unitLabel="prospek"
        hasActiveFilter={q !== '' || catFilter !== 'all' || statusFilter !== 'all'}
        onReset={() => { setQ(''); setCatFilter('all'); setStatusFilter('all'); }}
      >
        <TextField size="small" select label="Kategori" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} sx={{ width: 165 }}>
          <MenuItem value="all">Semua Kategori</MenuItem>
          {categories.map((c) => (
            <MenuItem key={c.id} value={String(c.id)}>
              {c.nama_kategori || c.nama}
            </MenuItem>
          ))}
        </TextField>

        <TextField size="small" select label="Status Prospek" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ width: 175 }}>
          <MenuItem value="all">Semua Status</MenuItem>
          {STATUS_LIST.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
      </FilterToolbar>

      <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflowX: 'auto' }}>
        {loading ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Nama Prospek / Outlet</TableCell>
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
              {filtered.length ? (
                filtered.map((p) => (
                  <TableRow hover key={p.id} sx={{ cursor: 'pointer' }} onClick={() => setDetailProspect(p)}>
                    <TableCell>
                      <Typography variant="body2" fontWeight={700}>{p.nama}</Typography>
                      <Typography variant="caption" color="text.secondary">{p.alamat || '-'}</Typography>
                    </TableCell>
                    <TableCell>{p.pemilik || '-'}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 12.5 }}>{p.telepon || '-'}</TableCell>
                    <TableCell>{p.area_nama}</TableCell>
                    <TableCell>{p.sales_nama || <Typography variant="caption" color="text.secondary">belum ada</Typography>}</TableCell>
                    <TableCell>{catChip(p.kategori_nama)}</TableCell>
                    <TableCell>{statusChip(p.status)}</TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Detail">
                          <IconButton size="small" onClick={() => setDetailProspect(p)}>
                            <VisibilityRoundedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {isSupervisor && (
                          <Tooltip title="PIC">
                            <IconButton size="small" onClick={() => { setPicId(p.id); setPicSales(p.sales_id ? String(p.sales_id) : ''); }}>
                              <ManageAccountsRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8}>
                    <EmptyState message="Belum ada prospek — klasifikasikan dari hasil audit." />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </TableContainer>

      <Dialog open={Boolean(picId)} onClose={() => !saving && setPicId(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Atur PIC Sales</DialogTitle>
        <DialogContent dividers>
          <TextField select label="Sales Penanggung Jawab" value={picSales} onChange={(e) => setPicSales(e.target.value)} fullWidth>
            <MenuItem value="">— Pilih Sales —</MenuItem>
            {salesList.filter((s) => (s.status || 'active') === 'active').map((s) => (
              <MenuItem key={s.id} value={String(s.id)}>{s.nama}</MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button disabled={saving} onClick={() => setPicId(null)}>Batal</Button>
          <Button variant="contained" onClick={savePic} disabled={!picSales || saving}>
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={addOpen} onClose={() => !saving && setAddOpen(false)} maxWidth="md" fullWidth>
        <ModalHeader title="Tambah Prospek Baru" subtitle="Isi data calon mitra toko, kontak, dan klasifikasi awal." onClose={saving ? undefined : () => setAddOpen(false)} />
        <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={2.5}>
            <Box>
              <FormSection title="Identitas Toko" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField label="Nama Prospek / Toko *" value={form.nama} onChange={(e) => { setForm((f) => ({ ...f, nama: e.target.value })); setFormErr((p) => ({ ...p, nama: '' })); }} error={Boolean(formErr.nama)} helperText={formErr.nama} />
                <TextField label="Nama Pemilik" value={form.pemilik} onChange={(e) => setForm((f) => ({ ...f, pemilik: e.target.value }))} />
              </Box>
            </Box>

            <Box>
              <FormSection title="Kontak & Lokasi" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField label="No. Telepon" value={form.telepon} onChange={(e) => setForm((f) => ({ ...f, telepon: e.target.value }))} />
                <TextField label="Alamat" value={form.alamat} onChange={(e) => setForm((f) => ({ ...f, alamat: e.target.value }))} />
              </Box>
            </Box>

            <Box>
              <FormSection title="Klasifikasi & Penanggung Jawab" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField select label="Area Kerja *" value={form.area_id} onChange={(e) => { setForm((f) => ({ ...f, area_id: e.target.value })); setFormErr((p) => ({ ...p, area_id: '' })); }} error={Boolean(formErr.area_id)} helperText={formErr.area_id}>
                  {areas.filter((a) => (a.status || 'active') === 'active').map((a) => (
                    <MenuItem key={a.id} value={String(a.id)}>{a.nama_wilayah || a.nama}</MenuItem>
                  ))}
                </TextField>
                <TextField select label="PIC Sales" value={form.sales_id} onChange={(e) => setForm((f) => ({ ...f, sales_id: e.target.value }))}>
                  <MenuItem value="">— Belum ditentukan —</MenuItem>
                  {salesList.filter((s) => (s.status || 'active') === 'active').map((s) => (
                    <MenuItem key={s.id} value={String(s.id)}>{s.nama}</MenuItem>
                  ))}
                </TextField>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mt: 1.5 }}>
                <TextField select label="Kategori Prospek" value={form.kategori_id} onChange={(e) => setForm((f) => ({ ...f, kategori_id: e.target.value }))}>
                  <MenuItem value="">— Belum diklasifikasi —</MenuItem>
                  {categories.map((c) => (
                    <MenuItem key={c.id} value={String(c.id)}>{c.nama_kategori || c.nama}</MenuItem>
                  ))}
                </TextField>
                <TextField select label="Status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  {STATUS_LIST.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </TextField>
              </Box>
            </Box>

            <Box>
              <FormSection title="Catatan Tambahan" />
              <TextField label="Catatan" multiline minRows={2} value={form.catatan} onChange={(e) => setForm((f) => ({ ...f, catatan: e.target.value }))} fullWidth />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setAddOpen(false)} disabled={saving} variant="outlined" color="inherit">Batal</Button>
          <Button variant="contained" disabled={saving} onClick={submitAdd}>
            {saving ? 'Menyimpan…' : 'Simpan Prospek'}
          </Button>
        </DialogActions>
      </Dialog>

      <ProspectDetailDialog
        open={Boolean(detailProspect)}
        prospect={detailProspect}
        onClose={() => setDetailProspect(null)}
        onPic={(prospect) => { setPicId(prospect.id); setPicSales(prospect.sales_id ? String(prospect.sales_id) : ''); }}
        isSupervisor={isSupervisor}
      />
    </Box>
  );
}