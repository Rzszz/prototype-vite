import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import MailRoundedIcon from '@mui/icons-material/MailRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import SupervisorAccountRoundedIcon from '@mui/icons-material/SupervisorAccountRounded';

import { useAuth } from '../../store/AuthContext';
import { initials, formatRupiah } from '../../utils/helpers';
import { fetchReferenceList } from '../../hooks/useApiResource';

export default function ProfileMobile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isMobile = useLocation().pathname.startsWith('/app');

  const [sales, setSales] = useState(null);
  const [area, setArea] = useState(null);
  const [supervisor, setSupervisor] = useState(null);

  const salesId = user?.sales_id ?? user?.salesId;

  useEffect(() => {
    let active = true;
    if (!salesId) return undefined;

    (async () => {
      const [salesList, areaList, spvList] = await Promise.all([
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('area-kerja').catch(() => []),
        fetchReferenceList('supervisors').catch(() => []),
      ]);
      if (!active) return;

      const foundSales = salesList.find((s) => String(s.id) === String(salesId)) || null;
      setSales(foundSales);

      if (foundSales) {
        const foundArea = foundSales.area_kerja || areaList.find((a) => String(a.id) === String(foundSales.area_id)) || null;
        const foundSpv = foundSales.supervisor || spvList.find((sp) => String(sp.id) === String(foundSales.supervisor_id)) || null;
        setArea(foundArea);
        setSupervisor(foundSpv);
      }
    })();

    return () => {
      active = false;
    };
  }, [salesId]);

  const handleLogout = async () => {
    await logout('Anda telah keluar dari sistem.');
  };

  const roleLabel = { admin: 'Administrator', supervisor: 'Supervisor', sales: 'Sales Lapangan', finance: 'Finance' }[user.role] || user.role;
  const displayName = user.name || user.nama || '';

  const rows = [
    { icon: <MailRoundedIcon fontSize="small" />, label: 'Email Resmi', value: user.email },
    { icon: <PhoneRoundedIcon fontSize="small" />, label: 'Nomor Telepon', value: user.phone || sales?.telepon || '-' },
    { icon: <ScheduleRoundedIcon fontSize="small" />, label: 'Sesi Login Terakhir', value: `${user.loginAt || '-'} WIB` },
  ];
  if (sales) {
    rows.push(
      { icon: <BadgeRoundedIcon fontSize="small" />, label: 'NIK Karyawan', value: sales.nik || '-' },
      { icon: <SupervisorAccountRoundedIcon fontSize="small" />, label: 'Supervisor Pembina', value: supervisor?.nama || '-' },
      { icon: <MapRoundedIcon fontSize="small" />, label: 'Area Distribusi', value: area?.nama || area?.nama_area || '-' },
      { icon: <PaymentsRoundedIcon fontSize="small" />, label: 'Target Penjualan', value: formatRupiah(sales.target_penjualan || 0) },
    );
  }

  return (
    <Stack spacing={1.5} sx={{ maxWidth: 640, width: '100%', mx: 0, pb: 3, alignItems: 'stretch' }}>
      <Typography variant="h6" fontWeight={800} sx={{ fontSize: 16 }}>
        Profil Saya
      </Typography>

      <Card elevation={0} sx={{ borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
        <CardContent sx={{ p: 1.5 }}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
            <Avatar
              variant="rounded"
              sx={{
                width: 52,
                height: 52,
                borderRadius: 1,
                bgcolor: 'primary.main',
                fontSize: 18,
                fontWeight: 800,
              }}
            >
              {initials(displayName)}
            </Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 800, overflowWrap: 'anywhere', fontSize: 15 }} noWrap>
                {displayName}
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                color="primary"
                label={roleLabel}
                sx={{ mt: 0.3, fontWeight: 650, fontSize: '0.65rem', borderRadius: 1 }}
              />
            </Box>
          </Stack>

          <List dense disablePadding>
            {rows.map((r) => (
              <ListItem key={r.label} disableGutters sx={{ py: 0.8, borderBottom: '1px dashed', borderColor: 'divider' }}>
                <ListItemIcon sx={{ minWidth: 32, color: 'text.secondary' }}>{r.icon}</ListItemIcon>
                <ListItemText
                  primary={r.label}
                  secondary={r.value}
                  primaryTypographyProps={{ variant: 'caption', color: 'text.secondary', sx: { fontSize: 10.5, fontWeight: 700 } }}
                  secondaryTypographyProps={{
                    sx: { fontWeight: 600, fontSize: 11.5, overflowWrap: 'anywhere', wordBreak: 'break-word' },
                  }}
                />
              </ListItem>
            ))}
          </List>
        </CardContent>
      </Card>

      {isMobile && (
        <Card
          elevation={0}
          onClick={() => navigate('/app/activity')}
          sx={{
            borderRadius: 1,
            border: '1px solid',
            borderColor: 'divider',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            '&:hover': {
              bgcolor: 'action.hover',
              borderColor: 'primary.main',
            },
          }}
        >
          <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Avatar
                variant="rounded"
                sx={{
                  bgcolor: '#eff6ff',
                  color: '#1d4ed8',
                  width: 38,
                  height: 38,
                  borderRadius: 1,
                  border: '1px solid #bfdbfe',
                }}
              >
                <HistoryRoundedIcon />
              </Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography fontWeight={750} fontSize={13}>
                  Riwayat Aktivitas
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.2, fontSize: 10 }}>
                  Timeline kunjungan toko, pesanan &amp; audit lapangan
                </Typography>
              </Box>
              <ArrowForwardRoundedIcon fontSize="small" sx={{ color: 'text.disabled' }} />
            </Stack>
          </CardContent>
        </Card>
      )}

      <Stack spacing={1} sx={{ mt: 1 }}>
        <Button
          variant="outlined"
          color="error"
          size="medium"
          startIcon={<LogoutRoundedIcon />}
          onClick={handleLogout}
          sx={{ borderRadius: 1, py: 0.8, fontWeight: 650, textTransform: 'none', fontSize: 12 }}
        >
          Keluar (Logout)
        </Button>
      </Stack>
    </Stack>
  );
}