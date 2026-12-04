import { useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import LockOpenRoundedIcon from '@mui/icons-material/LockOpenRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import WarehouseRoundedIcon from '@mui/icons-material/WarehouseRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import PageHeader from '../../components/ui/PageHeader';
import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import FilterToolbar from '../../components/ui/FilterToolbar';
import DetailGrid, { FormSection, ModalHeader } from '../../components/ui/DetailGrid';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { formatRupiah } from '../../utils/helpers';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { fetchReferenceList, useApiResource } from '../../hooks/useApiResource';

const ALNUM = /^[A-Za-z0-9-]+$/;
const CELL = { maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

export default function Produk() {
  const { user } = useAuth();
  const readOnly = user?.role === 'finance';
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [gudangFilter, setGudangFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [formOpen, setFormOpen] = useState(false);

  // Referensi dropdown khusus halaman Produk (di-fetch langsung ke BE tanpa DbContext)
  const [gudangs, setGudangs] = useState([]);
  const [kategoriList, setKategoriList] = useState([]);
  const [satuanList, setSatuanList] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchReferenceList('gudang').catch(() => []),
      fetchReferenceList('kategori_produk').catch(() => []),
      fetchReferenceList('satuan_produk').catch(() => []),
    ]).then(([gList, kList, sList]) => {
      if (!active) return;
      setGudangs(gList);
      setKategoriList(kList);
      setSatuanList(sList);
    });
    return () => {
      active = false;
    };
  }, []);

  const apiFilters = useMemo(() => {
    const f = {};
    if (statusFilter !== 'all') f.status = statusFilter;
    if (gudangFilter !== 'all') f.gudang_id = gudangFilter;
    return f;
  }, [statusFilter, gudangFilter]);

  const {
    items: products,
    meta,
    loading,
    refetch,
  } = useApiResource('produk', {
    page: page + 1,
    perPage: rowsPerPage,
    search,
    filters: apiFilters,
  });

  const scrollPosRef = useRef(null);
  const closingSnapshotRef = useRef(null);

  const captureScrollPos = () => {
    closingSnapshotRef.current = null;
    const mainEl = document.querySelector('main');
    scrollPosRef.current = {
      x: window.scrollX || document.documentElement.scrollLeft || document.body.scrollLeft || 0,
      y: window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0,
      mainX: mainEl ? mainEl.scrollLeft : 0,
      mainY: mainEl ? mainEl.scrollTop : 0,
    };
  };

  const handleCloseForm = () => {
    if (scrollPosRef.current) {
      closingSnapshotRef.current = scrollPosRef.current;
      scrollPosRef.current = null;
    }
    setFormOpen(false);
  };

  const handleUserDismiss = () => {
    if (saving) return;
    handleCloseForm();
  };

  const handleFormExited = () => {
    if (formOpen) return;
    const toRestore = closingSnapshotRef.current;
    closingSnapshotRef.current = null;
    if (!toRestore) return;

    window.scrollTo(toRestore.x, toRestore.y);
    if (document.documentElement) {
      document.documentElement.scrollLeft = toRestore.x;
      document.documentElement.scrollTop = toRestore.y;
    }
    if (document.body) {
      document.body.scrollLeft = toRestore.x;
      document.body.scrollTop = toRestore.y;
    }
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollLeft = toRestore.mainX;
      mainEl.scrollTop = toRestore.mainY;
    }
  };

  const [editing, setEditing] = useState(null);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [skuExists, setSkuExists] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState(null);
  const [detailRow, setDetailRow] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const getKategoriNama = (p) => {
    if (p.kategori?.nama_kategori) return p.kategori.nama_kategori;
    if (p.kategori_id != null && p.kategori_id !== '') {
      return kategoriList.find((k) => String(k.id) === String(p.kategori_id))?.nama || '-';
    }
    return p.kategori || '-';
  };

  const getSatuanKode = (p) => {
    if (p.satuan_dasar?.kode_satuan) return String(p.satuan_dasar.kode_satuan).toLowerCase();
    if (p.satuan_id != null && p.satuan_id !== '') {
      const s = satuanList.find((x) => String(x.id) === String(p.satuan_id));
      return (s?.kode || s?.nama || 'pcs').toLowerCase();
    }
    return String(p.satuan || 'pcs').toLowerCase();
  };

  const rows = useMemo(() => {
    const list = [];
    products.forEach((p) => {
      const katNama = getKategoriNama(p);
      const satKode = getSatuanKode(p);
      const gList = Array.isArray(p.stok_gudang) ? p.stok_gudang : [];
      const filteredGList =
        gudangFilter !== 'all' && gudangFilter !== 'none'
          ? gList.filter((sg) => String(sg.gudang_id) === String(gudangFilter))
          : gList;

      if (filteredGList.length) {
        filteredGList.forEach((pl) => {
          const w = gudangs.find((x) => String(x.id) === String(pl.gudang_id));
          list.push({
            key: `${p.id}-${pl.gudang_id}`,
            produk_id: p.id,
            gudang_id: pl.gudang_id,
            sku: p.sku,
            nama: p.nama,
            kategori_id: p.kategori_id ?? '',
            kategori_nama: katNama,
            satuan_id: p.satuan_id ?? '',
            satuan_kode: satKode,
            harga_jual: Number(p.harga_jual ?? 0),
            harga_beli: Number(p.harga_beli ?? 0),
            isi_per_box: Number(p.isi_per_box ?? 1),
            deskripsi: p.deskripsi,
            status: p.status || 'active',
            gudang_nama: w?.nama || pl.gudang?.nama_gudang || '-',
            gudang_kode: w?.kode || pl.gudang?.kode_gudang || `#${pl.gudang_id}`,
            gudang_status: w?.status || 'active',
            stok: Number(pl.stok ?? pl.stok_tercatat ?? 0),
            stok_gudang_all: gList,
            placed: true,
          });
        });
      } else {
        list.push({
          key: `${p.id}-none`,
          produk_id: p.id,
          gudang_id: null,
          sku: p.sku,
          nama: p.nama,
          kategori_id: p.kategori_id ?? '',
          kategori_nama: katNama,
          satuan_id: p.satuan_id ?? '',
          satuan_kode: satKode,
          harga_jual: Number(p.harga_jual ?? 0),
          harga_beli: Number(p.harga_beli ?? 0),
          isi_per_box: Number(p.isi_per_box ?? 1),
          deskripsi: p.deskripsi,
          status: p.status || 'active',
          gudang_nama: '-',
          gudang_kode: '-',
          gudang_status: 'none',
          stok: 0,
          stok_gudang_all: gList,
          placed: false,
        });
      }
    });
    return list;
  }, [products, gudangs, kategoriList, satuanList, gudangFilter]);

  const totalStokPage = rows.reduce((s, r) => s + (Number(r.stok) || 0), 0);
  const unplacedPage = products.filter((p) => !Array.isArray(p.stok_gudang) || p.stok_gudang.length === 0).length;

  const setVal = (k, v) => {
    setValues((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined, _form: undefined }));
  };

  const defaultPcsId = satuanList.find((s) => String(s.kode).toLowerCase() === 'pcs')?.id ?? '';

  const resetCreateState = () => {
    setValues({
      sku: '',
      nama: '',
      kategori_id: '',
      satuan_id: String(defaultPcsId),
      harga_jual: '',
      harga_beli: '',
      isi_per_box: '1',
      gudang_id: '',
      stok: '',
      deskripsi: '',
    });
    setErrors({});
    setSkuExists(false);
    setEditing(null);
  };

  const openCreate = () => {
    captureScrollPos();
    resetCreateState();
    setFormOpen(true);
  };

  const openEditRow = (r) => {
    captureScrollPos();
    setValues({
      sku: r.sku,
      nama: r.nama,
      kategori_id: r.kategori_id !== '' ? String(r.kategori_id) : '',
      satuan_id: r.satuan_id !== '' ? String(r.satuan_id) : String(defaultPcsId),
      harga_jual: String(r.harga_jual ?? ''),
      harga_beli: String(r.harga_beli ?? ''),
      isi_per_box: String(r.isi_per_box ?? 1),
      gudang_id: r.placed ? String(r.gudang_id) : '',
      stok: r.placed ? String(r.stok) : '',
      deskripsi: r.deskripsi || '',
    });
    setErrors({});
    setSkuExists(true);
    setEditing(r.placed ? { produk_id: r.produk_id, gudang_id: r.gudang_id } : { produk_id: r.produk_id });
    setFormOpen(true);
  };

  const onSkuChange = (val) => {
    setVal('sku', val);
    if (editing) return;
    const hit = products.find((p) => p.sku.toLowerCase() === val.trim().toLowerCase());
    if (hit) {
      setSkuExists(true);
      setValues((p) => ({
        ...p,
        nama: hit.nama,
        kategori_id: hit.kategori_id != null ? String(hit.kategori_id) : '',
        satuan_id: hit.satuan_id != null ? String(hit.satuan_id) : String(defaultPcsId),
        harga_jual: String(hit.harga_jual ?? ''),
        harga_beli: String(hit.harga_beli ?? ''),
        isi_per_box: String(hit.isi_per_box ?? 1),
        deskripsi: hit.deskripsi || '',
      }));
    } else {
      setSkuExists(false);
    }
  };

  const selectedSatuan = satuanList.find((s) => String(s.id) === String(values.satuan_id));
  const isBoxSelected = String(selectedSatuan?.kode || '').toLowerCase() === 'box';

  const validate = () => {
    const v = values;
    const errs = {};
    if (!v.sku || !v.sku.trim()) errs.sku = 'Kode SKU wajib diisi.';
    else if (!ALNUM.test(v.sku.trim())) errs.sku = 'Kode SKU harus alfanumerik tanpa spasi.';
    else if (v.sku.trim().length > 30) errs.sku = 'Kode SKU maksimal 30 karakter.';

    if (!v.nama || !v.nama.trim()) errs.nama = 'Nama Produk wajib diisi.';
    else if (v.nama.trim().length > 100) errs.nama = 'Nama Produk maksimal 100 karakter.';

    if (!v.kategori_id) errs.kategori_id = 'Kategori wajib dipilih.';
    if (!v.satuan_id) errs.satuan_id = 'Satuan Jual wajib dipilih.';

    if (isBoxSelected) {
      const ppu = v.isi_per_box === '' ? '' : Number(v.isi_per_box);
      if (ppu === '' || Number.isNaN(ppu) || ppu < 1) errs.isi_per_box = 'Isi per Box harus berupa angka minimal 1.';
    }

    const hb = v.harga_beli === '' ? 0 : Number(v.harga_beli);
    if (v.harga_beli !== '' && (Number.isNaN(hb) || hb < 0)) errs.harga_beli = 'Harga Beli tidak boleh kurang dari 0.';

    const hj = v.harga_jual === '' ? '' : Number(v.harga_jual);
    if (hj === '' || hj == null) errs.harga_jual = 'Harga Jual wajib diisi.';
    else if (Number.isNaN(hj) || hj < 1) errs.harga_jual = 'Harga Jual harus berupa angka bulat minimal 1.';

    if (v.gudang_id !== '') {
      const st = v.stok === '' ? 0 : Number(v.stok);
      if (Number.isNaN(st) || st < 0) errs.stok = 'Stok di gudang harus berupa angka minimal 0.';
    }

    if (v.deskripsi && v.deskripsi.length > 200) errs.deskripsi = 'Deskripsi maksimal 200 karakter.';
    return errs;
  };

  const submit = async (andAgain = false) => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast('Periksa kembali isian formulir.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const isiBox = isBoxSelected ? Number(values.isi_per_box) || 1 : 1;
      const hargaJualNum = Number(values.harga_jual) || 0;
      const gid = values.gudang_id === '' ? null : Number(values.gudang_id);
      const stok = values.stok === '' ? 0 : Math.max(0, Math.floor(Number(values.stok) || 0));

      const apiPayload = {
        kode_produk: values.sku.trim(),
        nama_produk: values.nama.trim(),
        kategori_id: Number(values.kategori_id),
        satuan_dasar_id: Number(values.satuan_id),
        harga_jual: hargaJualNum,
        harga_beli: values.harga_beli === '' ? 0 : Number(values.harga_beli) || 0,
        isi_per_box: isiBox,
        deskripsi: (values.deskripsi || '').trim(),
        ...(gid != null ? { gudang_id: gid, stok } : {}),
        ...(editing?.gudang_id != null && gid !== editing.gudang_id
          ? { old_gudang_id: editing.gudang_id }
          : {}),
      };

      const existing = !editing
        ? products.find((p) => p.sku.toLowerCase() === apiPayload.kode_produk.toLowerCase())
        : null;

      let res;
      if (editing) {
        res = await apiRequest(`/v1/produk/${editing.produk_id}`, {
          method: 'PUT',
          body: JSON.stringify(apiPayload),
        });
      } else if (existing) {
        res = await apiRequest(`/v1/produk/${existing.id}`, {
          method: 'PUT',
          body: JSON.stringify(apiPayload),
        });
      } else {
        res = await apiRequest('/v1/produk', {
          method: 'POST',
          body: JSON.stringify({ ...apiPayload, status: 'active' }),
        });
      }

      await refetch();
      toast(
        res?.message || (editing ? 'Data produk berhasil diperbarui.' : 'Produk baru berhasil disimpan.'),
        'success'
      );

      if (andAgain) {
        resetCreateState();
      } else {
        handleCloseForm();
      }
    } catch (err) {
      if (err?.errors && typeof err.errors === 'object') {
        const mapped = {};
        Object.entries(err.errors).forEach(([k, msgs]) => {
          const uiKey =
            k === 'kode_produk' ? 'sku' :
            k === 'nama_produk' ? 'nama' :
            k === 'satuan_dasar_id' ? 'satuan_id' : k;
          mapped[uiKey] = Array.isArray(msgs) ? msgs[0] : msgs;
        });
        setErrors((prev) => ({ ...prev, ...mapped, _form: getServerErrorMessage(err) }));
      } else {
        setErrors((prev) => ({ ...prev, _form: getServerErrorMessage(err) }));
      }
      toast(getServerErrorMessage(err, 'Gagal menyimpan data produk.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const delRow = confirmDelete;

  const executeDelete = async () => {
    const r = confirmDelete;
    if (!r) return;
    try {
      if (r.placed && r.gudang_id != null) {
        const res = await apiRequest(`/v1/produk/${r.produk_id}`, {
          method: 'PUT',
          body: JSON.stringify({
            kode_produk: r.sku,
            nama_produk: r.nama,
            kategori_id: Number(r.kategori_id),
            satuan_dasar_id: Number(r.satuan_id),
            harga_jual: r.harga_jual,
            harga_beli: r.harga_beli,
            gudang_id: r.gudang_id,
            stok: 0,
            remove_placement: true,
          }),
        });
        await refetch();
        toast(
          res?.message || `Penempatan ${r.sku} di ${r.gudang_kode} berhasil dikeluarkan.`,
          'success'
        );
      } else {
        const res = await apiRequest(`/v1/produk/${r.produk_id}`, {
          method: 'DELETE',
        });
        await refetch();
        toast(res?.message || `"${r.nama}" berhasil dihapus.`, 'success');
      }
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal menghapus produk.'), 'error');
    } finally {
      setConfirmDelete(null);
    }
  };

  const doToggle = async () => {
    const r = confirmToggle;
    if (!r) return;
    const to = (r.status || 'active') === 'active' ? 'inactive' : 'active';
    try {
      const res = await apiRequest(`/v1/produk/${r.produk_id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: to }),
      });
      await refetch();
      toast(
        res?.message ||
          (to === 'active'
            ? `Produk "${r.nama}" diaktifkan kembali.`
            : `Produk "${r.nama}" dinonaktifkan.`),
        to === 'active' ? 'success' : 'info'
      );
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal mengubah status produk.'), 'error');
    } finally {
      setConfirmToggle(null);
    }
  };

  const detailPlacementList = detailRow?.stok_gudang_all || [];
  const detailTotalStok = detailPlacementList.reduce(
    (sum, item) => sum + (Number(item.stok ?? item.stok_tercatat) || 0),
    0
  );

  const renderAlokasiGudangDetail = () => {
    if (!detailPlacementList.length) {
      return (
        <Typography variant="caption" color="text.secondary" sx={{ fontStyle: 'italic' }}>
          Belum ditempatkan di gudang mana pun
        </Typography>
      );
    }
    return (
      <Box sx={{ width: '100%', mt: 0.5, border: '1px solid', borderColor: 'divider', borderRadius: 1.25, overflow: 'hidden' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell sx={{ fontSize: 11, fontWeight: 700, py: 0.75, px: 1.5, color: 'text.secondary' }}>Gudang</TableCell>
              <TableCell sx={{ fontSize: 11, fontWeight: 700, py: 0.75, px: 1.5, color: 'text.secondary' }}>Kode</TableCell>
              <TableCell align="right" sx={{ fontSize: 11, fontWeight: 700, py: 0.75, px: 1.5, color: 'text.secondary' }}>Stok Fisik</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {detailPlacementList.map((pl) => {
              const w = gudangs.find((x) => String(x.id) === String(pl.gudang_id));
              return (
                <TableRow key={pl.id || pl.gudang_id}>
                  <TableCell sx={{ fontSize: 12.5, py: 0.75, px: 1.5, fontWeight: 600 }}>
                    {w?.nama || pl.gudang?.nama_gudang || '-'}
                    {w?.status === 'inactive' ? ' (Nonaktif)' : ''}
                  </TableCell>
                  <TableCell sx={{ fontSize: 12, py: 0.75, px: 1.5, color: 'text.secondary', fontFamily: 'monospace' }}>
                    {w?.kode || pl.gudang?.kode_gudang || `#${pl.gudang_id}`}
                  </TableCell>
                  <TableCell align="right" sx={{ fontSize: 12.5, py: 0.75, px: 1.5 }}>
                    <Box
                      component="span"
                      sx={{
                        display: 'inline-block',
                        px: 1,
                        py: 0.25,
                        borderRadius: '4px',
                        bgcolor: 'action.hover',
                        border: '1px solid',
                        borderColor: 'divider',
                        fontWeight: 700,
                        fontSize: 12,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {pl.stok ?? pl.stok_tercatat ?? 0} pcs
                    </Box>
                  </TableCell>
                </TableRow>
              );
            })}
            <TableRow sx={{ bgcolor: 'action.hover' }}>
              <TableCell colSpan={2} sx={{ fontSize: 12, fontWeight: 750, py: 0.75, px: 1.5 }}>
                Total Akumulasi Stok
              </TableCell>
              <TableCell align="right" sx={{ fontSize: 12.5, fontWeight: 800, py: 0.75, px: 1.5, color: 'primary.main', fontVariantNumeric: 'tabular-nums' }}>
                {detailTotalStok} pcs
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </Box>
    );
  };

  const detailFields = detailRow
    ? [
        { label: 'Kode SKU', value: detailRow.sku, mono: true },
        { label: 'Nama Produk', value: detailRow.nama },
        { label: 'Kategori', value: detailRow.kategori_nama || '-' },
        {
          label: 'Satuan Jual',
          value: detailRow.satuan_kode === 'box' ? 'Box' : detailRow.satuan_kode === 'pcs' ? 'Pcs' : (detailRow.satuan_kode || '-'),
        },
        ...((detailRow.satuan_kode === 'box' || (detailRow.isi_per_box ?? 1) > 1)
          ? [{ label: 'Konversi Satuan', value: `1 ${detailRow.satuan_kode} = ${detailRow.isi_per_box ?? 1} pcs` }]
          : []),
        { label: 'Harga Beli (Modal)', value: formatRupiah(detailRow.harga_beli), tabular: true },
        { label: 'Harga Jual', value: formatRupiah(detailRow.harga_jual), tabular: true },
        { label: 'Alokasi Stok Gudang', isLong: true, customNode: renderAlokasiGudangDetail() },
        { label: 'Deskripsi', value: detailRow.deskripsi || '-', isLong: true },
      ]
    : [];

  const gudangOpts = useMemo(() => {
    return gudangs.filter((w) => (w.status || 'active') === 'active' || String(w.id) === String(values.gudang_id));
  }, [gudangs, values.gudang_id]);

  const gudangValue = gudangOpts.find((w) => String(w.id) === String(values.gudang_id)) || null;

  return (
    <Box>
      <PageHeader
        title="Master Data — Produk"
        subtitle="Daftar produk, penempatan stok per gudang, dan sinkronisasi harga."
        action={
          !readOnly && (
            <Button variant="contained" startIcon={<AddRoundedIcon />} onClick={openCreate} sx={{ borderRadius: 1.25 }}>
              Tambah Produk
            </Button>
          )
        }
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 1.5, mb: 2 }}>
        <StatCard icon={<Inventory2RoundedIcon />} value={meta.total ?? products.length} label="Total produk" />
        <StatCard icon={<WarehouseRoundedIcon />} value={totalStokPage} label="Total stok halaman ini (pcs)" color="success" />
        <StatCard icon={<WarningAmberRoundedIcon />} value={unplacedPage} label="Belum ditempatkan (halaman ini)" color="warning" />
      </Box>

      <FilterToolbar
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(0); }}
        searchPlaceholder="Cari nama, SKU, atau gudang…"
        shownCount={rows.length}
        totalCount={meta.total ?? rows.length}
        unitLabel="produk"
        hasActiveFilter={search !== '' || gudangFilter !== 'all' || statusFilter !== 'all'}
        onReset={() => { setSearch(''); setGudangFilter('all'); setStatusFilter('all'); setPage(0); }}
      >
        <TextField
          size="small"
          select
          label="Gudang"
          value={gudangFilter}
          onChange={(e) => { setGudangFilter(e.target.value); setPage(0); }}
          sx={{ width: 190 }}
        >
          <MenuItem value="all">Semua Gudang</MenuItem>
          <MenuItem value="none">Belum Ditempatkan</MenuItem>
          {gudangs
            .filter((w) => (w.status || 'active') === 'active')
            .map((w) => (
              <MenuItem key={w.id} value={String(w.id)}>
                {w.kode} — {w.nama}
              </MenuItem>
            ))}
        </TextField>

        <TextField
          size="small"
          select
          label="Status"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          sx={{ width: 145 }}
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="active">Aktif</MenuItem>
          <MenuItem value="inactive">Nonaktif</MenuItem>
        </TextField>
      </FilterToolbar>

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1.25,
          overflowX: 'auto',
          bgcolor: 'background.paper',
        }}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>SKU</TableCell>
              <TableCell>Nama Produk</TableCell>
              <TableCell>Kategori</TableCell>
              <TableCell>Satuan</TableCell>
              <TableCell align="right">Harga Beli</TableCell>
              <TableCell align="right">Harga Jual</TableCell>
              <TableCell>Gudang</TableCell>
              <TableCell align="right">Stok</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Aksi</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} align="center" sx={{ py: 5 }}>
                  <CircularProgress size={26} />
                </TableCell>
              </TableRow>
            ) : rows.length ? (
              rows.map((r) => (
                <TableRow
                  key={r.key}
                  hover
                  sx={{
                    opacity: r.status === 'inactive' ? 0.6 : 1,
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  <TableCell>
                    <Box title={r.sku} sx={{ ...CELL, fontFamily: 'monospace', fontSize: 13, fontWeight: 650 }}>
                      {r.sku}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box title={r.nama} sx={CELL}>
                      <Typography variant="body2" fontWeight={650}>
                        {r.nama}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box title={r.kategori_nama} sx={CELL}>
                      {r.kategori_nama || '-'}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ textTransform: 'uppercase', fontSize: 12 }}>{r.satuan_kode}</TableCell>
                  <TableCell align="right" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
                    {formatRupiah(r.harga_beli)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                    {formatRupiah(r.harga_jual)}
                  </TableCell>
                  <TableCell>
                    {r.placed ? (
                      <Box title={`${r.gudang_kode} — ${r.gudang_nama}`} sx={CELL}>
                        {r.gudang_kode} — {r.gudang_nama}
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        — Belum ditempatkan
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {r.placed ? (
                      <Typography variant="body2" fontWeight={750}>
                        {r.stok}
                      </Typography>
                    ) : (
                      <Typography variant="caption" color="text.secondary">
                        —
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusChip kind="active" status={r.status || 'active'} />
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      <Tooltip title="Detail Data">
                        <IconButton
                          size="small"
                          onClick={() => setDetailRow(r)}
                          sx={{ '&:hover': { color: 'primary.main' } }}
                        >
                          <VisibilityRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      {!readOnly && (
                        <>
                          <Tooltip title="Ubah Data">
                            <IconButton size="small" onClick={() => openEditRow(r)} sx={{ '&:hover': { color: 'primary.main' } }}>
                              <EditRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={(r.status || 'active') === 'active' ? 'Nonaktifkan Produk' : 'Aktifkan Kembali Produk'}>
                            <IconButton
                              size="small"
                              color={(r.status || 'active') === 'active' ? 'warning' : 'success'}
                              onClick={() => setConfirmToggle({ produk_id: r.produk_id, nama: r.nama, status: r.status })}
                            >
                              {(r.status || 'active') === 'active' ? <LockRoundedIcon fontSize="small" /> : <LockOpenRoundedIcon fontSize="small" />}
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={r.placed ? 'Hapus Penempatan di Gudang Ini' : 'Hapus Produk'}>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => setConfirmDelete(r)}
                            >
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
                <TableCell colSpan={10}>
                  <EmptyState message="Tidak ada produk yang sesuai dengan filter." />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={meta.total ?? rows.length}
          page={page}
          onPageChange={(e, v) => setPage(v)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[10, 25, 50]}
          labelRowsPerPage="Baris per halaman"
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} dari ${count}`}
          sx={{ borderTop: '1px solid', borderColor: 'divider' }}
        />
      </TableContainer>

      <Dialog
        open={formOpen}
        onClose={handleUserDismiss}
        TransitionProps={{ onExited: handleFormExited }}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 1.25,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 16px 48px rgba(15,23,42,0.12)',
          },
        }}
      >
        <ModalHeader
          title={editing ? `Ubah Produk — ${values.sku || 'Data'}` : 'Tambah Produk Baru'}
          subtitle="Isi spesifikasi produk, harga resmi, dan alokasi gudang awal"
          onClose={saving ? undefined : handleUserDismiss}
        />
        <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
          {errors._form && (
            <Alert severity="error" sx={{ mb: 2.5 }}>
              {errors._form}
            </Alert>
          )}
          {skuExists && (
            <Alert severity="info" sx={{ mb: 2.5 }}>
              SKU <b>sudah terdaftar</b> — data produk akan diperbarui. Pilih gudang untuk menambah penempatan baru; jika gudang sudah ada, nilai stok akan diperbarui.
            </Alert>
          )}

          <Stack spacing={2.5}>
            <Box>
              <FormSection title="Identitas Produk" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  label="Kode SKU *"
                  value={values.sku}
                  onChange={(e) => onSkuChange(e.target.value)}
                  error={Boolean(errors.sku)}
                  helperText={errors.sku || 'Alfanumerik tanpa spasi (maks 30)'}
                  inputProps={{ maxLength: 30 }}
                  disabled={Boolean(editing)}
                />
                <TextField
                  label="Nama Produk *"
                  value={values.nama}
                  onChange={(e) => setVal('nama', e.target.value)}
                  error={Boolean(errors.nama)}
                  helperText={errors.nama}
                  inputProps={{ maxLength: 100 }}
                />
              </Box>
            </Box>

            <Box>
              <FormSection title="Klasifikasi &amp; Satuan" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: isBoxSelected ? '1fr 1fr 1fr' : '1fr 1fr' }, gap: 2 }}>
                <TextField
                  select
                  label="Kategori *"
                  value={values.kategori_id}
                  onChange={(e) => setVal('kategori_id', e.target.value)}
                  error={Boolean(errors.kategori_id)}
                  helperText={errors.kategori_id}
                >
                  {kategoriList.map((k) => (
                    <MenuItem key={k.id} value={String(k.id)}>
                      {k.nama}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="Satuan Jual *"
                  value={values.satuan_id}
                  onChange={(e) => setVal('satuan_id', e.target.value)}
                  error={Boolean(errors.satuan_id)}
                  helperText={errors.satuan_id}
                >
                  {satuanList.map((s) => (
                    <MenuItem key={s.id} value={String(s.id)}>
                      {s.nama} ({s.kode})
                    </MenuItem>
                  ))}
                </TextField>
                {isBoxSelected && (
                  <TextField
                    type="number"
                    label="Isi per Box (pcs) *"
                    value={values.isi_per_box}
                    onChange={(e) => setVal('isi_per_box', e.target.value)}
                    error={Boolean(errors.isi_per_box)}
                    helperText={errors.isi_per_box || '1 box = ... pcs'}
                    inputProps={{ min: 1 }}
                  />
                )}
              </Box>
            </Box>

            <Box>
              <FormSection title="Struktur Harga" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  type="number"
                  label="Harga Beli (Modal) (Rp)"
                  value={values.harga_beli}
                  onChange={(e) => setVal('harga_beli', e.target.value)}
                  error={Boolean(errors.harga_beli)}
                  helperText={errors.harga_beli || 'Harga dari pemasok (opsional)'}
                  inputProps={{ min: 0 }}
                />
                <TextField
                  type="number"
                  label="Harga Jual *"
                  value={values.harga_jual}
                  onChange={(e) => setVal('harga_jual', e.target.value)}
                  error={Boolean(errors.harga_jual)}
                  helperText={errors.harga_jual || 'Harga dasar transaksi order & penawaran'}
                  inputProps={{ min: 1 }}
                />
              </Box>
            </Box>

            <Box>
              <FormSection title="Penempatan Stok Awal" />
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.2fr 1fr' }, gap: 2 }}>
                <Autocomplete
                  options={gudangOpts}
                  getOptionLabel={(w) => `${w.kode} — ${w.nama}`}
                  isOptionEqualToValue={(w, v) => w.id === v.id}
                  value={gudangValue}
                  onChange={(e, v) => setVal('gudang_id', v ? String(v.id) : '')}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Gudang Penempatan"
                      placeholder="Pilih lokasi gudang…"
                      helperText="Kosongkan jika produk belum ditempatkan"
                    />
                  )}
                />
                <TextField
                  type="number"
                  label="Stok Fisik (pcs)"
                  value={values.stok}
                  onChange={(e) => setVal('stok', e.target.value)}
                  disabled={values.gudang_id === ''}
                  error={Boolean(errors.stok)}
                  helperText={errors.stok || (values.gudang_id === '' ? 'Pilih gudang terlebih dahulu' : 'Jumlah stok awal')}
                  inputProps={{ min: 0 }}
                />
              </Box>
            </Box>

            <Box>
              <FormSection title="Keterangan Tambahan" />
              <TextField
                multiline
                minRows={2.5}
                label="Deskripsi Produk"
                value={values.deskripsi}
                onChange={(e) => setVal('deskripsi', e.target.value)}
                error={Boolean(errors.deskripsi)}
                helperText={errors.deskripsi}
                inputProps={{ maxLength: 200 }}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: { xs: 2, sm: 2.5 }, justifyContent: 'flex-end', gap: 1.25 }}>
          <Button onClick={handleUserDismiss} disabled={saving} variant="outlined" color="inherit" sx={{ borderRadius: 1, fontWeight: 600 }}>
            Batal
          </Button>
          {!editing && (
            <Button
              onClick={() => submit(true)}
              disabled={saving}
              variant="outlined"
              color="primary"
              sx={{ borderRadius: 1, fontWeight: 600 }}
            >
              Simpan &amp; Tambah Lagi
            </Button>
          )}
          <Button
            variant="contained"
            onClick={() => submit(false)}
            disabled={saving}
            sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}
          >
            {saving ? 'Menyimpan…' : editing ? 'Simpan Perubahan' : 'Simpan'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 1.25,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 16px 48px rgba(15,23,42,0.12)',
          },
        }}
      >
        <ModalHeader
          title={`Detail Produk — ${detailRow ? detailRow.nama : ''}`}
          subtitle="Informasi spesifikasi barang dan rincian alokasi stok per gudang"
          onClose={() => setDetailRow(null)}
        />
        <DialogContent dividers sx={{ overflowX: 'hidden', p: { xs: 2, sm: 3 } }}>
          {detailRow && (
            <Stack spacing={2.5}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ flexWrap: 'wrap', gap: 1 }}>
                <StatusChip kind="active" status={detailRow.status || 'active'} />
                <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  ID Produk: #{detailRow.produk_id}
                </Typography>
              </Stack>

              <DetailGrid items={detailFields} columns={2} />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ p: { xs: 2, sm: 2.5 }, justifyContent: 'flex-end', gap: 1.25 }}>
          <Button variant="outlined" color="inherit" onClick={() => setDetailRow(null)} sx={{ borderRadius: 1, fontWeight: 600 }}>
            Tutup
          </Button>
          {detailRow && !readOnly && (
            <Button
              variant="contained"
              color="primary"
              startIcon={<EditRoundedIcon fontSize="small" />}
              onClick={() => {
                const rec = detailRow;
                setDetailRow(null);
                openEditRow(rec);
              }}
              sx={{ borderRadius: 1, fontWeight: 650, px: 2.5 }}
            >
              Ubah Data
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmToggle)}
        onClose={() => setConfirmToggle(null)}
        onConfirm={doToggle}
        title={confirmToggle?.status === 'active' ? 'Nonaktifkan Produk' : 'Aktifkan Kembali Produk'}
        message={
          confirmToggle?.status === 'active'
            ? `Nonaktifkan produk "${confirmToggle?.nama}"? Tindakan ini berlaku untuk seluruh baris penempatannya di gudang.`
            : `Aktifkan kembali produk "${confirmToggle?.nama}"?`
        }
        confirmLabel={confirmToggle?.status === 'active' ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        confirmColor={confirmToggle?.status === 'active' ? 'warning' : 'primary'}
      />

      <Dialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 1.25 } }}
      >
        <ModalHeader
          title={delRow?.placed ? 'Hapus Penempatan Gudang' : 'Hapus Produk'}
          subtitle={`Konfirmasi penghapusan ${delRow?.nama || ''}`}
          onClose={() => setConfirmDelete(null)}
        />
        <DialogContent dividers sx={{ overflowX: 'hidden', py: 2.5 }}>
          {delRow?.placed ? (
            <Alert severity="warning">
              Keluarkan produk <b>{delRow.sku}</b> dari gudang <b>{delRow.gudang_kode}</b>? Stok tercatat ({delRow.stok} pcs) akan dinolkan. Produk induk tetap tersimpan.
            </Alert>
          ) : (
            <Alert severity="error">
              Produk <b>{delRow?.nama}</b> akan dihapus dari server. Jika sudah tercatat pada transaksi, server akan menonaktifkannya secara otomatis agar riwayat tetap aman.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5, gap: 1 }}>
          <Button onClick={() => setConfirmDelete(null)} variant="outlined" color="inherit" sx={{ borderRadius: 1 }}>
            Batal
          </Button>
          <Button
            variant="contained"
            color={delRow?.placed ? 'warning' : 'error'}
            onClick={executeDelete}
            sx={{ borderRadius: 1 }}
          >
            {delRow?.placed ? 'Keluarkan dari Gudang' : 'Hapus Data'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}