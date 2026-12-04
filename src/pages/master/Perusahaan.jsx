import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Avatar,
  Stack,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Alert,
  Chip,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField
} from '@mui/material';
import DomainRoundedIcon from '@mui/icons-material/DomainRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import BadgeRoundedIcon from '@mui/icons-material/BadgeRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import MailRoundedIcon from '@mui/icons-material/MailRounded';
import InfoRoundedIcon from '@mui/icons-material/InfoRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import PageHeader from '../../components/ui/PageHeader';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, getServerErrorMessage, unwrapPaginated } from '../../utils/api';
import { normalizeRecord, toApiPayload } from '../../utils/normalizers';

export default function Perusahaan() {
  const { user } = useAuth();
  const { toast } = useToast();
  const readOnly = user?.role === 'finance' || user?.role === 'supervisor';

  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [openModal, setOpenModal] = useState(false);
  const [formData, setFormData] = useState({});
  const [formError, setFormError] = useState('');

  const fetchCompany = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/v1/perusahaan?per_page=1');
      const { items } = unwrapPaginated(res);
      setCompany(items[0] ? normalizeRecord('perusahaan', items[0]) : null);
    } catch (err) {
      toast(getServerErrorMessage(err, 'Gagal memuat profil perusahaan dari server.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchCompany();
  }, [fetchCompany]);

  const handleOpenEdit = () => {
    setFormError('');
    setFormData(
      company
        ? { ...company }
        : {
            nama: '',
            npwp: '',
            alamat: '',
            telepon: '',
            email: '',
            status: 'active',
          }
    );
    setOpenModal(true);
  };

  const handleSave = async () => {
    if (!String(formData.nama || '').trim()) {
      setFormError('Nama Perusahaan wajib diisi.');
      toast('Nama Perusahaan wajib diisi!', 'warning');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      const payload = toApiPayload('perusahaan', {
        ...formData,
        nama: String(formData.nama).trim(),
        tarif_ppn_default: Number(formData.tarif_ppn_default ?? 11),
      });

      const res = company?.id
        ? await apiRequest(`/v1/perusahaan/${company.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiRequest('/v1/perusahaan', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      await fetchCompany();
      toast(res?.message || 'Profil legal perusahaan berhasil diperbarui.', 'success');
      setOpenModal(false);
    } catch (err) {
      const msg = getServerErrorMessage(err, 'Gagal menyimpan profil perusahaan.');
      setFormError(msg);
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="Master Data — Perusahaan"
        subtitle="Identitas legal perusahaan resmi untuk kop dokumen Quotation, Sales Order, dan Invoice"
        icon={DomainRoundedIcon}
        action={
          !readOnly && !loading && (
            <Button
              variant="contained"
              color="primary"
              startIcon={<EditRoundedIcon />}
              onClick={handleOpenEdit}
              sx={{ borderRadius: 1, fontWeight: 700, textTransform: 'none' }}
            >
              {company ? 'Ubah Profil Perusahaan' : 'Tambah Profil Perusahaan'}
            </Button>
          )
        }
      />

      {loading ? (
        <Box sx={{ py: 6, textAlign: 'center' }}>
          <CircularProgress size={28} />
        </Box>
      ) : !company ? (
        <Card elevation={0} sx={{ width: '100%', maxWidth: 800, borderRadius: 1.5, border: '1px solid', borderColor: 'divider', p: 4, textAlign: 'center' }}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            Profil legal perusahaan belum tersedia di database server.
          </Typography>
          {!readOnly && (
            <Button variant="outlined" onClick={handleOpenEdit} sx={{ borderRadius: 1 }}>
              Isi Data Perusahaan Sekarang
            </Button>
          )}
        </Card>
      ) : (
        <Card elevation={0} sx={{ width: '100%', maxWidth: 800, borderRadius: 1.5, border: '1px solid', borderColor: 'divider', mb: 3 }}>
          <CardContent sx={{ p: 3 }}>
            <Stack direction="row" spacing={2.5} alignItems="center" sx={{ mb: 3 }}>
              <Avatar variant="rounded" sx={{ width: 68, height: 68, borderRadius: 1.5, bgcolor: 'primary.main', color: '#fff' }}>
                <DomainRoundedIcon sx={{ fontSize: 36 }} />
              </Avatar>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>{company.nama}</Typography>
                <Chip size="small" variant="outlined" color="primary" label="Identitas Resmi Dokumen SFA" sx={{ borderRadius: '6px', mt: 0.5, fontWeight: 600 }} />
              </Box>
            </Stack>

            <List dense disablePadding>
              {[
                { icon: <BadgeRoundedIcon fontSize="small" />, label: 'Nomor Pokok Wajib Pajak (NPWP)', value: company.npwp || '-' },
                { icon: <MapRoundedIcon fontSize="small" />, label: 'Alamat Kantor Pusat', value: company.alamat || '-' },
                { icon: <PhoneRoundedIcon fontSize="small" />, label: 'Nomor Telepon / Kontak', value: company.telepon || '-' },
                { icon: <MailRoundedIcon fontSize="small" />, label: 'Email Resmi Perusahaan', value: company.email || '-' },
              ].map((r) => (
                <ListItem key={r.label} disableGutters sx={{ py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <ListItemIcon sx={{ minWidth: 36, color: 'text.secondary' }}>{r.icon}</ListItemIcon>
                  <ListItemText
                    primary={r.label}
                    secondary={r.value}
                    primaryTypographyProps={{ variant: 'caption', color: 'text.secondary', fontWeight: 600 }}
                    secondaryTypographyProps={{ sx: { fontWeight: 700, fontSize: '0.9rem', color: 'text.primary', mt: 0.25 } }}
                  />
                </ListItem>
              ))}
            </List>

            <Alert severity="info" sx={{ mt: 3, borderRadius: 1 }} icon={<InfoRoundedIcon fontSize="small" />}>
              Identitas ini otomatis disinkronkan ke seluruh <strong>Kop Dokumen Resmi Quotation &amp; Invoice</strong>. Rekening bank pembayaran dikelola terpisah pada modul <strong>Master Data → Bank</strong>.
            </Alert>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={openModal}
        onClose={() => !saving && setOpenModal(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 1.5 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: 3, py: 2 }}>
          {company ? 'Ubah Profil Legal Perusahaan' : 'Tambah Profil Legal Perusahaan'}
        </DialogTitle>
        <DialogContent dividers sx={{ p: 3 }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}
            <TextField
              size="small"
              label="Nama Resmi Perusahaan"
              value={formData.nama || ''}
              onChange={(e) => { setFormData({ ...formData, nama: e.target.value }); setFormError(''); }}
              fullWidth
              required
            />
            <TextField
              size="small"
              label="NPWP Perusahaan"
              value={formData.npwp || ''}
              onChange={(e) => setFormData({ ...formData, npwp: e.target.value })}
              placeholder="Contoh: 01.234.567.8-901.000"
              fullWidth
            />
            <TextField
              size="small"
              label="Nomor Telepon / Hotline"
              value={formData.telepon || ''}
              onChange={(e) => setFormData({ ...formData, telepon: e.target.value })}
              fullWidth
            />
            <TextField
              size="small"
              label="Email Resmi Perusahaan"
              type="email"
              value={formData.email || ''}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              fullWidth
            />
            <TextField
              size="small"
              label="Alamat Lengkap Kantor Pusat"
              value={formData.alamat || ''}
              onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
              multiline
              rows={3}
              fullWidth
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
          <Button
            variant="outlined"
            color="inherit"
            disabled={saving}
            onClick={() => setOpenModal(false)}
            startIcon={<CloseRoundedIcon />}
            sx={{ borderRadius: 1 }}
          >
            Batal
          </Button>
          <Button
            variant="contained"
            color="primary"
            disabled={saving}
            onClick={handleSave}
            startIcon={<SaveRoundedIcon />}
            sx={{ borderRadius: 1, fontWeight: 700 }}
          >
            {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}