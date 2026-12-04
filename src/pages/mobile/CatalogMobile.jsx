import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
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
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import WarehouseRoundedIcon from '@mui/icons-material/WarehouseRounded';

import EmptyState from '../../components/mobile/EmptyStateMobile';
import { fetchReferenceList } from '../../hooks/useApiResource';
import { formatRupiah } from '../../utils/helpers';

export default function CatalogMobile() {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [produkGudang, setProdukGudang] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [detailProduct, setDetailProduct] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [prodList, catList, whList, pgList, satList] = await Promise.all([
        fetchReferenceList('produk').catch(() => []),
        fetchReferenceList('kategori-produk').catch(() => []),
        fetchReferenceList('gudang').catch(() => []),
        fetchReferenceList('produk-gudang').catch(() => []),
        fetchReferenceList('satuan-produk').catch(() => []),
      ]);
      if (!active) return;
      setProducts(prodList);
      setCategories(catList.filter((c) => (c.status || 'active') === 'active'));
      setWarehouses(whList.filter((w) => (w.status || 'active') === 'active'));
      setProdukGudang(pgList);
      setUnits(satList);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeWarehouseIds = useMemo(() => new Set(warehouses.map((w) => String(w.id))), [warehouses]);

  const catName = (p) => {
    if (p.kategori?.nama_kategori || p.kategori?.nama) return p.kategori.nama_kategori || p.kategori.nama;
    const found = categories.find((c) => String(c.id) === String(p.kategori_id));
    return found?.nama_kategori || found?.nama || '-';
  };

  const unitName = (p) => {
    if (p.satuan?.nama_satuan || p.satuan?.nama) return p.satuan.nama_satuan || p.satuan.nama;
    if (p.satuan_id) {
      const sat = units.find((s) => String(s.id) === String(p.satuan_id));
      if (sat) return sat.nama_satuan || sat.nama;
    }
    return typeof p.satuan === 'string' ? p.satuan : 'pcs';
  };

  const stockOfProduct = (p) => {
    const details = produkGudang.filter(
      (r) => String(r.produk_id) === String(p.id) && activeWarehouseIds.has(String(r.gudang_id))
    );
    if (details.length) {
      return details.reduce((s, r) => s + (Number(r.stok ?? r.stok_aktual ?? r.stok_tercatat) || 0), 0);
    }
    return Number(p.total_stok ?? p.stok ?? p.stock) || 0;
  };

  const activeProducts = useMemo(
    () => products.filter((p) => (p.status || 'active') === 'active'),
    [products]
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const stk = stockOfProduct(p);
      const namaProduk = p.nama_produk || p.nama || '';
      const sku = p.sku || p.kode_sku || '';
      if (catFilter !== 'all' && String(p.kategori_id) !== String(catFilter)) return false;
      if (stockFilter === 'available' && stk <= 0) return false;
      if (stockFilter === 'empty' && stk > 0) return false;
      if (term && !`${sku} ${namaProduk} ${catName(p)}`.toLowerCase().includes(term)) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProducts, catFilter, stockFilter, q, produkGudang, activeWarehouseIds]);

  const detailPlacements = detailProduct
    ? produkGudang.filter(
        (r) => String(r.produk_id) === String(detailProduct.id) && activeWarehouseIds.has(String(r.gudang_id))
      )
    : [];

  return (
    <Stack spacing={1.5} sx={{ pb: 4 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <IconButton onClick={() => navigate('/app')} aria-label="Kembali" sx={{ bgcolor: 'action.hover' }}>
          <ArrowBackRoundedIcon />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={800} noWrap sx={{ fontSize: 15 }}>Katalog Produk</Typography>
          <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 10 }}>
            Referensi harga jual &amp; stok gudang (Lihat Saja)
          </Typography>
        </Box>
        <Chip size="small" color="primary" variant="outlined" label={`${filtered.length} item`} sx={{ fontSize: '0.65rem' }} />
      </Stack>

      <Alert severity="info" icon={<LockRoundedIcon fontSize="small" />} sx={{ py: 0.4, '& .MuiAlert-message': { fontSize: 11 } }}>
        Mode <b>Read-Only</b> — harga acuan &amp; stok dikelola terpusat oleh Master Data.
      </Alert>

      <Stack spacing={1}>
        <TextField
          size="small"
          fullWidth
          placeholder="Cari nama produk atau kode SKU…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
        <Stack direction="row" spacing={0.75}>
          <TextField
            select
            size="small"
            label="Kategori"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            sx={{ flex: 1 }}
          >
            <MenuItem value="all">Semua Kategori</MenuItem>
            {categories.map((c) => (
              <MenuItem key={c.id} value={String(c.id)}>{c.nama_kategori || c.nama}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Ketersediaan"
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            sx={{ flex: 1 }}
          >
            <MenuItem value="all">Semua Stok</MenuItem>
            <MenuItem value="available">Tersedia (&gt; 0)</MenuItem>
            <MenuItem value="empty">Stok Habis (0)</MenuItem>
          </TextField>
        </Stack>
      </Stack>

      {filtered.length ? filtered.map((p) => {
        const totalStok = stockOfProduct(p);
        const satuanLabel = unitName(p);
        const rasio = Number(p.rasio_konversi ?? p.pcs_per_unit) || 1;
        const unitInfo = rasio > 1 ? `${satuanLabel} (1 ${satuanLabel} = ${rasio} pcs)` : satuanLabel;
        const namaProduk = p.nama_produk || p.nama || '-';
        const sku = p.sku || p.kode_sku || '-';
        return (
          <Card
            key={p.id}
            elevation={0}
            onClick={() => setDetailProduct(p)}
            sx={{
              cursor: 'pointer',
              borderRadius: 1,
              border: '1px solid',
              borderColor: 'divider',
              transition: 'border-color 0.15s',
              '&:hover': { borderColor: 'primary.main' },
            }}
          >
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack direction="row" spacing={1.25} alignItems="flex-start">
                <Avatar variant="rounded" sx={{ bgcolor: 'primary.light', color: 'primary.dark', width: 36, height: 36, borderRadius: 1 }}>
                  <Inventory2RoundedIcon fontSize="small" />
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                    <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 700, color: 'text.secondary', fontSize: 9.5 }}>
                      {sku} • {catName(p)}
                    </Typography>
                    <Chip
                      size="small"
                      color={totalStok > 20 ? 'success' : totalStok > 0 ? 'warning' : 'error'}
                      variant={totalStok > 0 ? 'outlined' : 'filled'}
                      label={totalStok > 0 ? `Stok ${totalStok} pcs` : 'Stok Habis'}
                      sx={{ height: 20, fontSize: 10, fontWeight: 700 }}
                    />
                  </Stack>
                  <Typography fontWeight={750} fontSize={12.5} sx={{ mt: 0.2 }} noWrap>
                    {namaProduk}
                  </Typography>
                  <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mt: 0.6 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>
                      Satuan: <b>{unitInfo}</b>
                    </Typography>
                    <Typography fontWeight={800} fontSize={13} color="primary.main">
                      {formatRupiah(p.harga_jual || 0)}
                    </Typography>
                  </Stack>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        );
      }) : (
        <EmptyState message={loading ? 'Memuat katalog produk dari server...' : 'Produk tidak ditemukan pada filter pencarian ini.'} />
      )}

      <Dialog
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 1, m: 1.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, fontSize: 14 }}>
          Detail Katalog — {detailProduct?.nama_produk || detailProduct?.nama}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 1.5, py: 1.5 }}>
          {detailProduct && (() => {
            const satuanLabel = unitName(detailProduct);
            const rasio = Number(detailProduct.rasio_konversi ?? detailProduct.pcs_per_unit) || 1;
            return (
              <Stack spacing={1.25}>
                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
                  {[
                    { l: 'Kode SKU', v: detailProduct.sku || detailProduct.kode_sku || '-' },
                    { l: 'Kategori', v: catName(detailProduct) },
                    {
                      l: 'Satuan Jual',
                      v: rasio > 1 ? `${satuanLabel} (isi ${rasio} pcs)` : satuanLabel,
                    },
                    { l: 'Harga Jual Acuan', v: formatRupiah(detailProduct.harga_jual || 0) },
                    { l: 'Total Stok Tersedia', v: `${stockOfProduct(detailProduct)} pcs` },
                    { l: 'Deskripsi', v: detailProduct.deskripsi || '-' },
                  ].map((row, idx, arr) => (
                    <Box
                      key={row.l}
                      sx={{
                        px: 1.25,
                        py: 0.8,
                        borderBottom: idx === arr.length - 1 ? 'none' : '1px solid',
                        borderColor: 'divider',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: 10 }}>
                        {row.l}
                      </Typography>
                      <Typography variant="body2" fontWeight={700} fontSize={11.5} textAlign="right">
                        {row.v}
                      </Typography>
                    </Box>
                  ))}
                </Box>

                <Stack direction="row" spacing={0.5} alignItems="center">
                  <WarehouseRoundedIcon fontSize="small" color="action" />
                  <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', fontSize: 10 }}>
                    Sebaran Stok Gudang Aktif
                  </Typography>
                </Stack>

                {detailPlacements.length ? (
                  <Table size="small" sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
                    <TableHead>
                      <TableRow sx={{ bgcolor: 'action.hover' }}>
                        <TableCell sx={{ fontSize: 10.5, fontWeight: 700 }}>Gudang</TableCell>
                        <TableCell align="right" sx={{ fontSize: 10.5, fontWeight: 700 }}>Stok</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {detailPlacements.map((pl) => {
                        const wh = warehouses.find((w) => String(w.id) === String(pl.gudang_id));
                        const qty = Number(pl.stok ?? pl.stok_aktual ?? pl.stok_tercatat) || 0;
                        return (
                          <TableRow key={`${pl.produk_id}-${pl.gudang_id}`}>
                            <TableCell sx={{ fontSize: 11.5 }}>{wh ? `${wh.kode_gudang || wh.kode} — ${wh.nama_gudang || wh.nama}` : '-'}</TableCell>
                            <TableCell align="right" sx={{ fontSize: 11.5, fontWeight: 700 }}>{qty} pcs</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>
                    Rincian alokasi per gudang belum tersedia (Total stok tercatat: {stockOfProduct(detailProduct)} pcs).
                  </Typography>
                )}
              </Stack>
            );
          })()}
        </DialogContent>
        <DialogActions sx={{ px: 1.5, py: 1 }}>
          <Button variant="outlined" fullWidth onClick={() => setDetailProduct(null)} sx={{ fontSize: 11 }}>
            Tutup
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}