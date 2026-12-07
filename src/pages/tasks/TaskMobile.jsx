import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CloudSyncRoundedIcon from '@mui/icons-material/CloudSyncRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import NoteRoundedIcon from '@mui/icons-material/NoteRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PhotoCameraRoundedIcon from '@mui/icons-material/PhotoCameraRounded';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';

import StatusChip from '../../components/mobile/StatusChipMobile';
import EmptyState from '../../components/mobile/EmptyStateMobile';
import { useAuth } from '../../store/AuthContext';
import { useSync } from '../../store/SyncContext';
import { fetchReferenceList } from '../../hooks/useApiResource';
import { todayISO, dateID, TASK_TYPE_LABEL } from '../../utils/helpers';

const TYPE_META = {
  order:   { icon: ShoppingCartRoundedIcon, color: 'primary' },
  audit:   { icon: FactCheckRoundedIcon,    color: 'success' },
  display: { icon: PhotoCameraRoundedIcon,  color: 'warning' },
  billing: { icon: PaymentsRoundedIcon,     color: 'info' },
};

function resolveTaskType(t) {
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

function TaskCard({ t, outlet, isQueuedOffline, onOpen }) {
  const { key, label } = resolveTaskType(t);
  const meta = TYPE_META[key] || TYPE_META.order;
  const Icon = meta.icon;
  const outletName = outlet.nama_outlet || outlet.nama || outlet.name || '-';
  const outletAddr = outlet.alamat || outlet.address || '';

  return (
    <Card
      elevation={0}
      onClick={onOpen}
      sx={{ cursor: 'pointer', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
    >
      <CardContent sx={{ display: 'flex', gap: 1, alignItems: 'center', p: 1.25, '&:last-child': { pb: 1.25 } }}>
        <Avatar
          variant="rounded"
          sx={{
            bgcolor: `${meta.color}.main`,
            color: 'common.white',
            width: 38,
            height: 38,
            borderRadius: 1,
            flexShrink: 0,
          }}
        >
          <Icon fontSize="small" />
        </Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.5}>
            <Typography fontWeight={700} fontSize={11.5} noWrap>{outletName}</Typography>
            {isQueuedOffline ? (
              <Chip
                size="small"
                color="warning"
                icon={<CloudSyncRoundedIcon />}
                label="Antrean Offline"
                sx={{ height: 20, fontSize: 10, fontWeight: 700 }}
              />
            ) : (
              <StatusChip kind="task" status={normTaskStatus(t.status_tugas ?? t.status)} />
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontSize: 9.5 }}>
            {label} • {outletAddr}
          </Typography>
          {(t.catatan || t.note) && (
            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.2 }}>
              <NoteRoundedIcon sx={{ fontSize: 11, color: 'text.disabled' }} />
              <Typography variant="caption" color="text.secondary" noWrap sx={{ fontSize: 10 }}>{t.catatan || t.note}</Typography>
            </Stack>
          )}
        </Box>
        <ChevronRightRoundedIcon color="action" sx={{ fontSize: 14 }} />
      </CardContent>
    </Card>
  );
}

function Section({ title, count, color, list, outletOf, queuedTaskIds, onOpen }) {
  if (!list.length) return null;
  return (
    <Box>
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ fontSize: 12 }}>{title}</Typography>
        <Chip size="small" label={count} color={color} variant="outlined" sx={{ fontSize: '0.65rem' }} />
      </Stack>
      <Stack spacing={0.75}>
        {list.map((t) => (
          <TaskCard
            key={t.id}
            t={t}
            outlet={t.outlet || outletOf(t.outlet_id ?? t.outletId)}
            isQueuedOffline={queuedTaskIds.has(String(t.id))}
            onOpen={() => onOpen(t.id)}
          />
        ))}
      </Stack>
    </Box>
  );
}

export default function TaskMobile() {
  const { user } = useAuth();
  const { pendingItems } = useSync();
  const navigate = useNavigate();
  const today = todayISO();
  const salesId = user?.sales_id ?? user?.salesId;

  const [tasks, setTasks] = useState([]);
  const [outlets, setOutlets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [taskList, outletList] = await Promise.all([
        fetchReferenceList('tugas', salesId ? { sales_id: salesId } : {}).catch(() => []),
        fetchReferenceList('outlet').catch(() => []),
      ]);
      if (!active) return;
      setTasks(taskList);
      setOutlets(outletList);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [salesId]);

  const mine = useMemo(
    () =>
      tasks.filter((t) => {
        const tSales = t.sales_id ?? t.salesId;
        const tDate = (t.tanggal_tugas || t.tanggal || t.date || '').slice(0, 10);
        return (!salesId || String(tSales) === String(salesId)) && tDate === today;
      }),
    [tasks, salesId, today]
  );

  const queuedTaskIds = useMemo(() => {
    const ids = new Set();
    (pendingItems || []).forEach((q) => {
      const tid = q.payload?.task_id ?? q.payload?.taskId;
      if (tid) ids.add(String(tid));
    });
    return ids;
  }, [pendingItems]);

  const openTasks = mine.filter((t) => ['pending', 'in_progress'].includes(normTaskStatus(t.status_tugas ?? t.status)));
  const doneTasks = mine.filter((t) => normTaskStatus(t.status_tugas ?? t.status) === 'done');
  const closedTasks = mine.filter((t) => normTaskStatus(t.status_tugas ?? t.status) === 'failed');
  const doneCount = doneTasks.length;
  const pct = mine.length ? Math.round((doneCount / mine.length) * 100) : 0;
  const outletOf = (id) => outlets.find((o) => String(o.id) === String(id)) || {};
  const openTask = (id) => navigate(`/app/tasks/${id}`);

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" fontWeight={800} sx={{ fontSize: 15 }}>Tugas Hari Ini</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: 10 }}>{dateID(today)}</Typography>
      </Stack>

      {mine.length > 0 && (
        <Box>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: 11 }}>
              {doneCount} dari {mine.length} tugas selesai
            </Typography>
            <Typography variant="body2" fontWeight={700} color="primary.main" sx={{ fontSize: 12 }}>{pct}%</Typography>
          </Stack>
          <LinearProgress variant="determinate" value={pct} sx={{ height: 6, borderRadius: 99 }} />
        </Box>
      )}

      {!mine.length ? (
        <EmptyState message={loading ? 'Memuat daftar tugas dari server...' : 'Belum ada jadwal tugas hari ini yang didistribusikan oleh Supervisor.'} />
      ) : (
        <>
          <Section
            title="Belum Selesai"
            count={openTasks.length}
            color="warning"
            list={openTasks}
            outletOf={outletOf}
            queuedTaskIds={queuedTaskIds}
            onOpen={openTask}
          />
          <Section
            title="Selesai"
            count={doneTasks.length}
            color="success"
            list={doneTasks}
            outletOf={outletOf}
            queuedTaskIds={queuedTaskIds}
            onOpen={openTask}
          />
          <Section
            title="Gagal / Dibatalkan"
            count={closedTasks.length}
            color="default"
            list={closedTasks}
            outletOf={outletOf}
            queuedTaskIds={queuedTaskIds}
            onOpen={openTask}
          />
        </>
      )}
    </Stack>
  );
}