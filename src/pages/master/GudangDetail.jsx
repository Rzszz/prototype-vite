import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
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
import Typography from '@mui/material/Typography';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';

import EmptyState from '../../components/ui/EmptyState';
import StatCard from '../../components/ui/StatCard';
import StatusChip from '../../components/ui/StatusChip';
import FilterToolbar from '../../components/ui/FilterToolbar';
import DetailGrid, { CardSectionHeader } from '../../components/ui/DetailGrid';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, getServerErrorMessage } from '../../utils/api';
import { normalizeRecord } from '../../utils/normalizers';
import { fetchReferenceList } from '../../hooks/useApiResource';

const STOK_COLOR = { Tersedia: 'success', Menipis: 'warning', Habis: 'error' };

export default function GudangDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [warehouse, setWarehouse] = useState(null);
  const [produkList, setProdukList] = useState([]);
  const [stokRows, setStokRows] = useState([]);
  const [reservedMap, setReservedMap] = useState({});
  const [supervisorList, setSupervisorList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [statusFilter, setStatusFilter] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const [gudangRes, products, supervisors, orders] = await Promise.all([
        apiRequest(`/v1/gudang/${id}`),
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('supervisor').catch(() => []),
        fetchReferenceList('pesanan').catch(() => []),
      ]);

      const rawWarehouse = gudangRes?.data ?? gudangRes;
      if (!rawWarehouse || !rawWarehouse.id) {
        setNotFound(true);
        return;
      }

      const normGudang = normalizeRecord('gudang', rawWarehouse);
      setWarehouse(normGudang);
      setProdukList(products);
      setSupervisorList(supervisors);

      // Hitung stok reserved dari pesanan aktif yang menunggu pengiriman
      const rsv = {};
      (orders || []).forEach((ord) => {
        if (!['submitted', 'approved', 'processing'].includes(ord.status)) return;
        (ord.items || []).forEach((it) => {
          const pid = it.produk_id ?? it.productId;
          const gid = it.gudang_id ?? normGudang.id;
          const qty = Number(it.base_qty ?? it.qty ?? 0);
          if (pid) {
            const key = `${gid}-${pid}`;
            rsv[key] = (rsv[key] || 0) + qty;
          }
        });
      });
      setReservedMap(rsv);

      // Kumpulkan baris penempatan produk di gudang ini dari relasi produk.stok_gudang atau gudang.stok_produk
      const rawPlacements = Array.isArray(rawWarehouse.stok_gudang)
        ? rawWarehouse.stok_gudang
        : Array.isArray(rawWarehouse.stok_produk)
          ? rawWarehouse.stok_produk
          : null;

      if (rawPlacements) {
        setStokRows(rawPlacements);
      } else {
        const extracted = [];
        products.forEach((p) => {
          const sgList = Array.isArray(p.stok_gudang) ? p.stok_gudang : [];
          sgList.forEach((sg) => {
            if (String(sg.gudang_id) === String(normGudang.id)) {
              extracted.push({
                ...sg,
                produk_id: p.id,
              });
            }
          });
        });
        setStokRows(extracted);
      }
    } catch (err) {
      if (err?.status === 404) {
        setNotFound(true);
      } else {
        toast(getServerErrorMessage(err, 'Gagal memuat detail gudang dari server.'), 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    if (['admin', 'supervisor'].includes(user?.role)) {
      loadDetail();
    }
  }, [loadDetail, user?.role]);

  const list = useMemo(() => {
    if (!warehouse) return [];
    return stokRows
      .map((r) => {
        const p = produkList.find((x) => String(x.id) === String(r.produk_id));
        if (!p) return null;
        const tercatat = Number(r.stok_aktual ?? r.stok_tercatat ?? r.stok ?? 0);
        const minimum = Number(r.stok_minimum ?? p.stok_minimum ?? 0);
        const rsv = reservedMap[`${warehouse.id}-${p.id}`] || 0;
        const tersedia = Math.max(0, tercatat - rsv);
        const status = tersedia === 0 ? 'Habis' : tersedia <= minimum ? 'Menipis' : 'Tersedia';
        return {
          id: p.id,
          nama: p.nama,
          sku: p.sku,
          tercatat,
          reserved: rsv,
          tersedia,
          minimum,
          status,
          sumber: r.sumber_stok || 'Manual SFA',
          sync: r.status_sync || 'Tidak Digunakan',
          lastUpdate: r.updated_at || r.created_at || '-',
        };
      })
      .filter(Boolean);
  }, [warehouse, stokRows, produkList, reservedMap]);

  if (!['admin', 'supervisor'].includes(user?.role)) {
    return (
      <Alert severity="error">
        Akses ditolak — modul <b>Gudang</b> hanya dapat diakses oleh <b>Admin &amp; Supervisor</b>.
      </Alert>
    );
  }

  if (loading) {
    return (
      <Box sx={{ py: 8, textAlign: 'center' }}>
        <CircularProgress size={30} />
      </Box>
    );
  }

  if (notFound || !warehouse) {
    return (
      <Stack spacing={2}>
        <Button
          variant="outlined"
          color="inherit"
          startIcon={<ArrowBackRoundedIcon />}
          onClick={() => navigate('/dashboard/master/gudang')}
          sx={{ alignSelf: 'flex-start', borderRadius: 1 }}
        >
          Kembali ke Master Gudang
        </Button>
        <EmptyState message="Data gudang tidak ditemukan." />
      </Stack>
    );
  }

  const filtered = list.filter(
    (r) =>
      (statusFilter === 'all' || r.status === statusFilter) &&
      (!q.trim() || r.nama.toLowerCase().includes(q.trim().toLowerCase()) || r.sku.toLowerCase().includes(q.trim().toLowerCase()))
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const curPage = Math.min(page, pageCount - 1);
  const paginated = filtered.slice(curPage * rowsPerPage, curPage * rowsPerPage + rowsPerPage);

  const cnt = (s) => list.filter((r) => r.status === s).length;
  const unplaced = produkList.filter(
    (p) => (p.status || 'active') === 'active' && (!Array.isArray(p.stok_gudang) || p.stok_gudang.length === 0)
  ).length;

  const spvPic =
    warehouse.pic?.nama ||
    supervisorList.find((s) => String(s.id) === String(warehouse.pic_id))?.nama ||
    '-';

  const warehouseInfoItems = [
    { label: 'Kode Gudang', value: warehouse.kode, mono: true },
    { label: 'Nama Lokasi', value: warehouse.nama },
    { label: 'Penanggung Jawab (PIC)', value: spvPic },
    { label: 'Alamat Fasilitas', value: warehouse.alamat || '-', isLong: true },
  ];

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2.5 }}>
        <IconButton
          onClick={() => navigate('/dashboard/master/gudang')}
          aria-label="Kembali ke Master Gudang"
          sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.25 }}
        >
          <ArrowBackRoundedIcon fontSize="small" />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>
            Detail Inventaris — {warehouse.nama}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Rincian stok fisik, alokasi pesanan (reserved), dan ketersediaan barang di gudang
            {unplaced > 0 ? ` • ${unplaced} produk belum dialokasikan` : ''}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center">
          <StatusChip kind="active" status={warehouse.status || 'active'} />
          <Chip label={warehouse.kode} color="primary" variant="outlined" size="small" sx={{ borderRadius: '6px', fontWeight: 700 }} />
        </Stack>
      </Stack>

      <Card elevation={0} sx={{ borderRadius: 1.25, border: '1px solid', borderColor: 'divider', mb: 2.5 }}>
        <CardSectionHeader title="Informasi Fasilitas Gudang" subtitle="Data identitas lokasi penyimpanan fisik" />
        <CardContent sx={{ p: 2 }}>
          <DetailGrid items={warehouseInfoItems} columns={2} />
        </CardContent>
      </Card>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 1.5, mb: 2.5 }}>
        <StatCard icon={<Inventory2RoundedIcon />} value={list.length} label="Total SKU tercatat" />
        <StatCard icon={<CheckCircleRoundedIcon />} value={cnt('Tersedia')} label="Stok Tersedia" color="success" />
        <StatCard icon={<WarningAmberRoundedIcon />} value={cnt('Menipis')} label="Stok Menipis" color="warning" />
        <StatCard icon={<BlockRoundedIcon />} value={cnt('Habis')} label="Stok Habis" color="error" />
      </Box>

      <FilterToolbar
        searchValue={q}
        onSearchChange={(v) => { setQ(v); setPage(0); }}
        searchPlaceholder="Cari nama produk atau SKU…"
        shownCount={filtered.length}
        totalCount={list.length}
        unitLabel="produk"
        hasActiveFilter={q !== '' || statusFilter !== 'all'}
        onReset={() => { setQ(''); setStatusFilter('all'); setPage(0); }}
      >
        <TextField
          size="small"
          select
          label="Status Stok"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          sx={{ width: 170 }}
        >
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="Tersedia">Tersedia</MenuItem>
          <MenuItem value="Menipis">Menipis</MenuItem>
          <MenuItem value="Habis">Habis</MenuItem>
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
              <TableCell>Produk</TableCell>
              <TableCell align="right">Stok Fisik</TableCell>
              <TableCell align="right">Reserved</TableCell>
              <TableCell align="right">Tersedia</TableCell>
              <TableCell align="right">Min. Stok</TableCell>
              <TableCell>Status Stok</TableCell>
              <TableCell>Sumber</TableCell>
              <TableCell>Pembaruan</TableCell>
              <TableCell>Sinkronisasi</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {paginated.length ? (
              paginated.map((r) => (
                <TableRow key={r.id} hover sx={{ transition: 'background-color 0.15s ease' }}>
                  <TableCell>
                    <Typography variant="body2" fontWeight={650} noWrap title={r.nama} sx={{ maxWidth: 260 }}>
                      {r.nama}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      {r.sku}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace', fontSize: 13 }}>
                    {r.tercatat}
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace', fontSize: 13, color: r.reserved > 0 ? 'warning.dark' : 'text.secondary' }}>
                    {r.reserved}
                  </TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    <Typography variant="body2" fontWeight={750} color={r.tersedia === 0 ? 'error.main' : 'text.primary'}>
                      {r.tersedia}
                    </Typography>
                  </TableCell>
                  <TableCell align="right" sx={{ fontFamily: 'monospace', fontSize: 13, color: 'text.secondary' }}>
                    {r.minimum}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={STOK_COLOR[r.status]}
                      variant="outlined"
                      label={r.status}
                      sx={{ borderRadius: '6px', fontWeight: 650 }}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant={r.sumber === 'ERP Odoo' ? 'filled' : 'outlined'}
                      color={r.sumber === 'ERP Odoo' ? 'info' : 'default'}
                      label={r.sumber}
                      sx={{ borderRadius: '6px', fontSize: 11 }}
                    />
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: 12, color: 'text.secondary' }}>
                    {r.lastUpdate}
                  </TableCell>
                  <TableCell sx={{ fontSize: 12, color: 'text.secondary' }}>
                    {r.sync}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={9}>
                  <EmptyState message="Belum ada produk yang ditempatkan di gudang ini." />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <TablePagination
          component="div"
          count={filtered.length}
          page={curPage}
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

      <Alert severity="info" sx={{ mt: 2 }}>
        <b>Rumus Inventaris:</b> Stok Tersedia = Stok Fisik − Stok Reserved. Stok Reserved dialokasikan otomatis dari order aktif yang menunggu pengiriman.
      </Alert>
    </Box>
  );
}