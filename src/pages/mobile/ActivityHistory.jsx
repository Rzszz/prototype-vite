import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';

import EmptyState from '../../components/mobile/EmptyStateMobile';
import StatusChip from '../../components/mobile/StatusChipMobile';
import { useAuth } from '../../store/AuthContext';
import { fetchReferenceList } from '../../hooks/useApiResource';
import { todayISO, formatRupiah, formatDistance } from '../../utils/helpers';

const TYPE_CONFIG = {
  checkin: { label: 'Check-In GPS', icon: LocationOnRoundedIcon, color: 'info' },
  order:   { label: 'Entry Order',   icon: ShoppingCartRoundedIcon, color: 'primary' },
  quote:   { label: 'Quotation',     icon: DescriptionRoundedIcon,  color: 'secondary' },
  audit:   { label: 'Audit Toko',    icon: FactCheckRoundedIcon,    color: 'success' },
  task:    { label: 'Tugas Selesai', icon: CheckCircleRoundedIcon,  color: 'success' },
};

export default function ActivityHistory() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [filterType, setFilterType] = useState('all');
  const [filterDate, setFilterDate] = useState('all');
  const [loading, setLoading] = useState(true);

  const [outlets, setOutlets] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [orders, setOrders] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [audits, setAudits] = useState([]);
  const [tasks, setTasks] = useState([]);

  const sid = user?.sales_id ?? user?.salesId;
  const today = todayISO();

  useEffect(() => {
    let active = true;
    const params = sid ? { sales_id: sid } : {};
    (async () => {
      setLoading(true);
      const [outList, ckList, ordList, quoList, audList, tskList] = await Promise.all([
        fetchReferenceList('outlet').catch(() => []),
        fetchReferenceList('rute-kunjungan', params).catch(() => []),
        fetchReferenceList('orders', params).catch(() => []),
        fetchReferenceList('quotations', params).catch(() => []),
        fetchReferenceList('audit-surveys', params).catch(() => []),
        fetchReferenceList('tugas', params).catch(() => []),
      ]);
      if (!active) return;
      setOutlets(outList);
      setCheckins(ckList);
      setOrders(ordList);
      setQuotes(quoList);
      setAudits(audList);
      setTasks(tskList);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [sid]);

  const activities = useMemo(() => {
    const outletOf = (id) => outlets.find((o) => String(o.id) === String(id)) || {};
    const outletLabel = (obj, id) => {
      const o = obj || outletOf(id);
      return o.nama_outlet || o.nama || o.name || 'Outlet';
    };

    const list = [];

    checkins
      .filter((c) => !sid || String(c.sales_id ?? c.salesId) === String(sid))
      .forEach((c) => {
        const outNama = outletLabel(c.outlet, c.outlet_id ?? c.outletId);
        const tgl = (c.tanggal || c.date || '').slice(0, 10);
        const ts = c.created_at || (c.waktu_checkin ? `${tgl} ${c.waktu_checkin}` : `${tgl} 00:00:00`);
        list.push({
          id: `ck-${c.id}`,
          type: 'checkin',
          date: tgl,
          ts,
          outletName: outNama,
          title: `Check-In di ${outNama}`,
          desc: `Jarak ${formatDistance(c.jarak_meter || 0)} • ${c.catatan || 'Dalam wilayah'}`,
          raw: c,
        });
      });

    orders
      .filter((o) => !sid || String(o.sales_id ?? o.salesId) === String(sid))
      .forEach((o) => {
        const outNama = outletLabel(o.outlet, o.outlet_id ?? o.outletId);
        const noOrd = o.nomor_order || o.no_order || o.nomor_pesanan || `ORD-${o.id}`;
        const tgl = (o.tanggal_order || o.tanggal || '').slice(0, 10);
        list.push({
          id: `ord-${o.id}`,
          type: 'order',
          date: tgl,
          ts: o.created_at || `${tgl} 00:00:00`,
          outletName: outNama,
          title: `Order ${noOrd}`,
          desc: `${outNama} • ${formatRupiah(o.grand_total ?? o.total_akhir ?? o.total ?? 0)}`,
          status: o.status_order || o.status,
          statusKind: 'order',
          raw: o,
        });
      });

    quotes
      .filter((q) => !sid || String(q.sales_id ?? q.salesId) === String(sid))
      .forEach((q) => {
        const outNama = outletLabel(q.outlet, q.outlet_id ?? q.outletId);
        const noQuo = q.nomor_quotation || q.no_quotation || q.no || `QUO-${q.id}`;
        const tgl = (q.tanggal_quotation || q.tanggal || '').slice(0, 10);
        list.push({
          id: `quo-${q.id}`,
          type: 'quote',
          date: tgl,
          ts: q.created_at || `${tgl} 00:00:00`,
          outletName: outNama,
          title: `Quotation ${noQuo}`,
          desc: `${outNama} • ${formatRupiah(q.grand_total ?? q.total_akhir ?? q.total ?? 0)} (${q.metode_pembayaran || 'Cash'})`,
          status: q.status,
          statusKind: 'quote',
          raw: q,
        });
      });

    audits
      .filter((a) => !sid || String(a.sales_id ?? a.salesId) === String(sid))
      .forEach((a) => {
        const outNama = outletLabel(a.outlet, a.outlet_id ?? a.outletId);
        const tgl = (a.tanggal_audit || a.tanggal || '').slice(0, 10);
        list.push({
          id: `aud-${a.id}`,
          type: 'audit',
          date: tgl,
          ts: a.created_at || `${tgl} 00:00:00`,
          outletName: outNama,
          title: `Audit ${a.nomor_audit || `AUD-${a.id}`}`,
          desc: `${outNama} • Skor ${a.skor_kepatuhan ?? a.skor ?? 0}/100`,
          status: a.status,
          statusKind: 'audit',
          raw: a,
        });
      });

    tasks
      .filter((t) => (!sid || String(t.sales_id ?? t.salesId) === String(sid)) && t.status === 'done')
      .forEach((t) => {
        const outNama = outletLabel(t.outlet, t.outlet_id ?? t.outletId);
        const tgl = (t.tanggal || t.date || '').slice(0, 10);
        list.push({
          id: `tsk-${t.id}`,
          type: 'task',
          date: tgl,
          ts: t.completed_at || t.updated_at || t.created_at || `${tgl} 00:00:00`,
          outletName: outNama,
          title: `Tugas Selesai: ${outNama}`,
          desc: `Tipe tugas: ${String(t.jenis_tugas || t.tipe || '').toUpperCase()}`,
          status: 'done',
          statusKind: 'task',
          raw: t,
        });
      });

    return list.sort((a, b) => String(b.ts || '').localeCompare(String(a.ts || '')));
  }, [outlets, checkins, orders, quotes, audits, tasks, sid]);

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (filterType !== 'all' && a.type !== filterType) return false;
      if (filterDate === 'today' && a.date !== today) return false;
      return true;
    });
  }, [activities, filterType, filterDate, today]);

  return (
    <Stack spacing={1.5} sx={{ pb: 5 }}>
      <Stack direction="row" alignItems="center" spacing={1}>
        <IconButton onClick={() => navigate('/app')} sx={{ bgcolor: 'action.hover' }}>
          <ArrowBackRoundedIcon />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" fontWeight={800} noWrap sx={{ fontSize: 15 }}>Riwayat Aktivitas</Typography>
          <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 10 }}>
            Timeline seluruh kunjungan &amp; transaksi lapangan
          </Typography>
        </Box>
        <Chip size="small" variant="outlined" label={`${filtered.length} log`} sx={{ fontSize: '0.65rem' }} />
      </Stack>

      <Stack direction="row" spacing={0.75}>
        <TextField select size="small" label="Waktu" value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)} sx={{ flex: 1 }}>
          <MenuItem value="all">Semua Waktu</MenuItem>
          <MenuItem value="today">Hari Ini</MenuItem>
        </TextField>
        <TextField select size="small" label="Jenis Aktivitas" value={filterType}
          onChange={(e) => setFilterType(e.target.value)} sx={{ flex: 1.5 }}>
          <MenuItem value="all">Semua Aktivitas</MenuItem>
          <MenuItem value="checkin">Check-In GPS</MenuItem>
          <MenuItem value="order">Entry Order</MenuItem>
          <MenuItem value="quote">Quotation</MenuItem>
          <MenuItem value="audit">Audit Toko</MenuItem>
          <MenuItem value="task">Tugas Selesai</MenuItem>
        </TextField>
      </Stack>

      {filtered.length ? filtered.map((act) => {
        const meta = TYPE_CONFIG[act.type] || TYPE_CONFIG.order;
        const Icon = meta.icon;
        return (
          <Card key={act.id} elevation={0} sx={{ borderRadius: 1.5, border: '1px solid', borderColor: 'divider' }}>
            <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
              <Stack direction="row" spacing={1.25} alignItems="flex-start">
                <Avatar variant="rounded" sx={{ bgcolor: `${meta.color}.main`, width: 34, height: 34, borderRadius: 1.5 }}>
                  <Icon fontSize="small" sx={{ color: 'common.white' }} />
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
                    <Typography fontWeight={700} fontSize={12.5} noWrap>{act.title}</Typography>
                    {act.status && <StatusChip kind={act.statusKind} status={act.status} />}
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: 11, mt: 0.2 }} noWrap>
                    {act.desc}
                  </Typography>
                  <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.4, fontSize: 9.5 }}>
                    {act.ts} WIB
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        );
      }) : (
        <EmptyState message={loading ? 'Memuat riwayat aktivitas dari server...' : 'Belum ada riwayat aktivitas pada filter yang dipilih.'} />
      )}
    </Stack>
  );
}