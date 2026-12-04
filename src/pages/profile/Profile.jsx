import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';

import DetailGrid, { CardSectionHeader } from '../../components/ui/DetailGrid';
import PageHeader from '../../components/ui/PageHeader';
import StatusChip from '../../components/ui/StatusChip';
import { passwordPolicy, useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { initials } from '../../utils/helpers';
import { fetchReferenceList } from '../../hooks/useApiResource';

const ROLE_LABELS = {
  admin: 'Administrator',
  supervisor: 'Supervisor',
  sales: 'Sales Lapangan',
  finance: 'Finance',
};

export default function Profile() {
  const { user, logout, changePassword } = useAuth();
  const { toast } = useToast();

  const [salesRec, setSalesRec] = useState(null);
  const [areaRec, setAreaRec] = useState(null);

  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confPass, setConfPass] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const salesId = user?.sales_id ?? user?.salesId;

  useEffect(() => {
    let active = true;
    if (!salesId) return undefined;

    (async () => {
      const [salesList, areaList] = await Promise.all([
        fetchReferenceList('sales').catch(() => []),
        fetchReferenceList('area-kerja').catch(() => []),
      ]);
      if (!active) return;

      const foundSales = salesList.find((s) => String(s.id) === String(salesId)) || null;
      setSalesRec(foundSales);
      if (foundSales) {
        const foundArea = foundSales.area_kerja || areaList.find((a) => String(a.id) === String(foundSales.area_id)) || null;
        setAreaRec(foundArea);
      }
    })();

    return () => {
      active = false;
    };
  }, [salesId]);

  const handleLogout = async () => {
    await logout('Anda telah keluar dari sistem.');
  };

  const handleSavePass = async (e) => {
    e.preventDefault();
    setErr('');
    if (!curPass) {
      setErr('Kata sandi saat ini wajib diisi.');
      return;
    }
    const pErr = passwordPolicy(newPass);
    if (pErr) {
      setErr(pErr);
      return;
    }
    if (newPass !== confPass) {
      setErr('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    setSaving(true);
    try {
      const res = changePassword
        ? await changePassword(curPass, newPass)
        : { error: 'Fitur ubah kata sandi belum terhubung.' };
      if (res?.error) {
        setErr(res.error);
        return;
      }
      setCurPass('');
      setNewPass('');
      setConfPass('');
      toast('Kata sandi berhasil diperbarui.', 'success');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const displayName = user.name || user.nama || '';

  const profileItems = [
    { label: 'Nama Lengkap', value: displayName },
    { label: 'Peran Akun', value: ROLE_LABELS[user.role] || user.role },
    { label: 'Status Akun', customNode: <StatusChip kind="active" status={user.status || 'active'} /> },
    { label: 'Email Login', value: user.email },
    { label: 'No. Telepon', value: user.phone || salesRec?.telepon || '-' },
    ...(areaRec ? [{ label: 'Area Kerja', value: `${areaRec.kode || areaRec.kode_area || ''} — ${areaRec.nama || areaRec.nama_area || ''}` }] : []),
    { label: 'Waktu Login Terakhir', value: user.loginAt || '-' },
  ];

  return (
    <Box sx={{ width: '100%', maxWidth: { xs: 440, md: 1040 }, mx: 'auto' }}>
      <PageHeader
        title="Profil Pengguna"
        subtitle="Informasi akun aktif dan pengaturan keamanan kata sandi."
      />

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1.2fr 1fr' },
          gap: 2.5,
          alignItems: 'start',
        }}
      >
        <Card
          elevation={0}
          sx={{
            borderRadius: 1.25,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <CardSectionHeader
            title="Informasi Akun"
            subtitle="Kredensial dan hak akses yang tercatat di sistem"
          />
          <CardContent sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2.5 }}>
              <Avatar
                sx={{
                  width: 58,
                  height: 58,
                  bgcolor: 'primary.main',
                  fontWeight: 800,
                  fontSize: 20,
                  borderRadius: 1.25,
                  boxShadow: '0 4px 12px rgba(37,99,235,0.2)',
                }}
              >
                {initials(displayName)}
              </Avatar>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="h6" noWrap sx={{ fontWeight: 800, fontSize: '1.1rem' }}>
                  {displayName}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {ROLE_LABELS[user.role] || user.role}
                  </Typography>
                  <StatusChip kind="active" status={user.status || 'active'} />
                </Stack>
              </Box>
            </Stack>

            <DetailGrid items={profileItems} columns={1} />

            {user.role === 'sales' && (
              <Button
                variant="outlined"
                color="error"
                fullWidth
                startIcon={<LogoutRoundedIcon />}
                onClick={handleLogout}
                sx={{ mt: 2.5, py: 1, borderRadius: 1.25, fontWeight: 650 }}
              >
                Keluar dari Akun
              </Button>
            )}
          </CardContent>
        </Card>

        <Card
          elevation={0}
          sx={{
            borderRadius: 1.25,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <CardSectionHeader
            title="Keamanan Kata Sandi"
            subtitle="Perbarui kata sandi akun secara berkala"
          />
          <CardContent component="form" onSubmit={handleSavePass} noValidate sx={{ p: 2.5 }}>
            <Stack spacing={2}>
              {err && <Alert severity="error">{err}</Alert>}

              <TextField
                label="Kata Sandi Saat Ini"
                type="password"
                value={curPass}
                onChange={(e) => { setCurPass(e.target.value); setErr(''); }}
                autoComplete="current-password"
                required
              />

              <Box sx={{ pt: 0.5 }}>
                <TextField
                  label="Kata Sandi Baru"
                  type="password"
                  value={newPass}
                  onChange={(e) => { setNewPass(e.target.value); setErr(''); }}
                  helperText="Minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka."
                  autoComplete="new-password"
                  required
                />
              </Box>

              <TextField
                label="Konfirmasi Kata Sandi Baru"
                type="password"
                value={confPass}
                onChange={(e) => { setConfPass(e.target.value); setErr(''); }}
                autoComplete="new-password"
                required
              />

              <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 0.5 }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={saving}
                  startIcon={<LockResetRoundedIcon />}
                  sx={{ py: 0.9, px: 2.5, borderRadius: 1.25, fontWeight: 650 }}
                >
                  {saving ? 'Menyimpan…' : 'Simpan Kata Sandi'}
                </Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}