import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Stack,
  Switch,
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
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import AttachMoneyRoundedIcon from '@mui/icons-material/AttachMoneyRounded';

import PageHeader from '../../components/ui/PageHeader';
import FilterToolbar from '../../components/ui/FilterToolbar';
import StatCard from '../../components/ui/StatCard';
import AuditDetailDialog from '../../components/audit/AuditDetailDialog';
import { useAuth } from '../../store/AuthContext';
import { QUESTION_TYPES, exportAuditsCsv, exportAuditsExcel } from '../../utils/auditUtils';
import { useToast } from '../../components/ui/ToastProvider';
import { apiRequest, unwrapPaginated } from '../../utils/api';

/* Kolom tinyint(1) dari MySQL bisa datang sebagai true/false, 1/0, atau '1'/'0' */
const isTruthyFlag = (v) => v === true || v === 1 || v === '1';
const isFalsyFlag = (v) => v === false || v === 0 || v === '0';

/**
 * Samakan nilai audit_questions.tipe_jawaban dari database (mis. 'Skala 1-3', 'Ya/Tidak')
 * dengan nilai yang ada di dropdown QUESTION_TYPES, supaya "Pilihan Jawaban" tidak kosong.
 * Logika yang sama dipakai di AuditMobile.jsx.
 */
function normalizeBuilderType(rawType) {
  const t = String(rawType ?? '').toLowerCase().trim().replace(/[\s\-/]+/g, '_');

  let result = 'scale_3';
  if (['scale_3', 'skala_3', 'skala_1_3', 'skala', 'scale', 'kondisi', 'pilihan_ganda', 'multiple_choice', 'radio', 'pilihan', 'dropdown', 'select'].includes(t)) {
    result = 'scale_3';
  } else if (['yes_no', 'ya_tidak', 'ya_atau_tidak', 'boolean', 'bool', 'yn', 'checkbox', 'checklist'].includes(t)) {
    result = 'yes_no';
  } else if (['scale_5', 'skala_5', 'skala_1_5', 'rating', 'angka', 'number', 'numeric', 'skor'].includes(t)) {
    result = 'scale_5';
  } else if (['text', 'teks', 'isian', 'essay', 'uraian', 'catatan', 'keterangan', 'deskripsi', 'string', 'textarea'].includes(t)) {
    result = 'text';
  }

  // Pastikan nilainya benar-benar ada di opsi dropdown
  const allowed = QUESTION_TYPES.map((x) => x.value);
  if (allowed.length > 0 && !allowed.includes(result)) return allowed[0];
  return result;
}

function AuditTemplateBuilderDialog({ open, onClose, activeTpl, onSaved }) {
  const { toast } = useToast();

  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFormName(
        activeTpl?.judul_form ||
        activeTpl?.nama_template ||
        activeTpl?.nama ||
        'Standar Audit Kondisi & Display Toko'
      );
      setFormDesc(
        activeTpl?.deskripsi ||
        'Kuesioner evaluasi kebersihan, penataan produk, dan materi promosi di outlet.'
      );
      const rawQ = (activeTpl?.questions || activeTpl?.pertanyaan || []).filter(
        (q) => q.is_active === undefined || q.is_active === null || !isFalsyFlag(q.is_active)
      );
      if (Array.isArray(rawQ) && rawQ.length > 0) {
        setQuestions(
          rawQ.map((q, idx) => {
            const numericId = Number(q.id);
            const mandatoryFlag = q.is_mandatory ?? q.required;
            return {
              id: q.id || `q_${idx + 1}`,
              // id numerik dari database, dikirim saat simpan agar pertanyaan lama diperbarui, bukan dibuat ulang
              dbId: Number.isFinite(numericId) && numericId > 0 ? numericId : null,
              label: q.pertanyaan || q.label || q.teks_pertanyaan || '',
              type: normalizeBuilderType(q.tipe_jawaban || q.type),
              weight: Number(q.bobot_nilai ?? q.weight ?? 1) || 1,
              required: mandatoryFlag === undefined || mandatoryFlag === null ? true : !isFalsyFlag(mandatoryFlag),
            };
          })
        );
      } else {
        setQuestions([
          { id: 'q_1', dbId: null, label: 'Kebersihan area pajangan produk', type: 'scale_3', weight: 1, required: true },
          { id: 'q_2', dbId: null, label: 'Kondisi fisik toko (dinding/lantai/atap)', type: 'scale_3', weight: 1, required: true },
          { id: 'q_3', dbId: null, label: 'Pencahayaan & sirkulasi udara', type: 'scale_3', weight: 1, required: true },
          { id: 'q_4', dbId: null, label: 'Kerapian penataan produk', type: 'scale_3', weight: 1, required: true },
          { id: 'q_5', dbId: null, label: 'Ketersediaan materi promosi (POSM)', type: 'scale_3', weight: 1, required: true },
        ]);
      }
    }
  }, [open, activeTpl]);

  const addQuestion = () => {
    setQuestions([
      ...questions,
      { id: `q_${Date.now()}`, dbId: null, label: `Poin Pemeriksaan ${questions.length + 1}`, type: 'scale_3', weight: 1, required: true },
    ]);
  };

  const removeQuestion = (idx) => {
    if (questions.length <= 1) {
      toast('Kuesioner audit minimal harus memiliki 1 pertanyaan.', 'warning');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  const updateQuestion = (idx, patch) => {
    setQuestions(questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const handleSave = async () => {
    if (!formName.trim()) return toast('Nama kuesioner wajib diisi.', 'warning');
    if (questions.some((q) => !q.label.trim())) return toast('Seluruh teks pertanyaan wajib diisi.', 'warning');

    setSaving(true);
    try {
      const nextVersion = activeTpl?.versi ? String(Number(activeTpl.versi) + 1 || activeTpl.versi) : '1';
      const payload = {
        judul_form: formName.trim(),
        deskripsi: formDesc.trim() || null,
        versi: nextVersion,
        is_active: true,
        questions: questions.map((q) => ({
          id: q.dbId || undefined,
          pertanyaan: q.label.trim(),
          tipe_jawaban: q.type || 'scale_3',
          opsi_jawaban: null,
          bobot_nilai: Number(q.weight) || 1,
          is_mandatory: q.required !== false,
          version_number: Number(nextVersion) || 1,
          is_active: true,
        })),
      };

      if (activeTpl?.id) {
        await apiRequest(`/v1/audit-templates/${activeTpl.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/v1/audit-templates', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      toast('Kuesioner audit berhasil diperbarui dan langsung aktif untuk tim sales di lapangan.', 'success');
      await onSaved();
      onClose();
    } catch (err) {
      toast(err?.message || 'Gagal menyimpan template audit.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const typeValues = QUESTION_TYPES.map((t) => t.value);

  return (
    <Dialog open={open} onClose={() => !saving && onClose()} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 1.5 } }}>
      <DialogTitle sx={{ fontWeight: 800, borderBottom: '1px solid', borderColor: 'divider', px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>Kelola Formulir Kuesioner Audit</span>
        <Chip label="Aktif di Lapangan" color="success" size="small" sx={{ fontWeight: 700 }} />
      </DialogTitle>

      <DialogContent dividers sx={{ p: 3 }}>
        <Alert severity="info" sx={{ mb: 2.5, borderRadius: 1.5 }}>
          Perubahan pada formulir ini akan <b>langsung diterapkan</b> pada aplikasi sales saat melakukan audit toko.
        </Alert>

        <Stack spacing={2} sx={{ mb: 3 }}>
          <TextField label="Nama Formulir Audit *" size="small" value={formName} onChange={(e) => setFormName(e.target.value)} fullWidth />
          <TextField label="Keterangan / Panduan Singkat" size="small" multiline rows={2} value={formDesc} onChange={(e) => setFormDesc(e.target.value)} fullWidth />
        </Stack>

        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
          Daftar Pertanyaan Pemeriksaan ({questions.length} poin)
        </Typography>

        <Stack spacing={2}>
          {questions.map((q, idx) => (
            <Box key={q.id || idx} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 1.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                <Typography variant="body2" fontWeight={700}>Poin #{idx + 1}</Typography>
                <IconButton size="small" color="error" onClick={() => removeQuestion(idx)} disabled={questions.length <= 1}>
                  <DeleteRoundedIcon fontSize="small" />
                </IconButton>
              </Stack>

              <Stack spacing={1.5}>
                <TextField label="Teks Pertanyaan / Aspek yang Diperiksa *" size="small" value={q.label} onChange={(e) => updateQuestion(idx, { label: e.target.value })} fullWidth />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField
                    select
                    label="Pilihan Jawaban *"
                    size="small"
                    value={typeValues.includes(q.type) ? q.type : (typeValues[0] || 'scale_3')}
                    onChange={(e) => updateQuestion(idx, { type: e.target.value })}
                    sx={{ flex: 1.5 }}
                  >
                    {QUESTION_TYPES.map((t) => <MenuItem key={t.value} value={t.value}>{t.label}</MenuItem>)}
                  </TextField>
                  <TextField select label="Tingkat Kepentingan *" size="small" value={q.weight || 1} onChange={(e) => updateQuestion(idx, { weight: Number(e.target.value) })} sx={{ flex: 0.9 }}>
                    <MenuItem value={1}>Normal (1x)</MenuItem>
                    <MenuItem value={2}>Penting (2x)</MenuItem>
                    <MenuItem value={3}>Kritis (3x)</MenuItem>
                  </TextField>
                  <FormControlLabel
                    control={<Switch size="small" checked={q.required !== false} onChange={(e) => updateQuestion(idx, { required: e.target.checked })} />}
                    label="Wajib Diisi"
                    sx={{ ml: 1 }}
                  />
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>

        <Button startIcon={<AddRoundedIcon />} onClick={addQuestion} variant="outlined" sx={{ mt: 2, borderRadius: 1 }}>
          Tambah Poin Pertanyaan
        </Button>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, borderTop: '1px solid', borderColor: 'divider', justifyContent: 'flex-end', gap: 1.5 }}>
        <Button onClick={onClose} disabled={saving} variant="outlined" color="inherit">Batal</Button>
        <Button variant="contained" color="primary" disabled={saving} onClick={handleSave} sx={{ fontWeight: 700 }}>
          {saving ? 'Menyimpan…' : 'Simpan Perubahan Formulir'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function AuditDesktop() {
  const { user } = useAuth();
  const { toast } = useToast();

  const isSupervisor = user?.role === 'supervisor';
  const canView = isSupervisor || user?.role === 'admin';

  const [audits, setAudits] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState('all');
  const [filterLead, setFilterLead] = useState('all');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [detailId, setDetailId] = useState(null);

  const loadAudits = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, tRes, cRes] = await Promise.all([
        apiRequest('/v1/audit-surveys?all=1'),
        apiRequest('/v1/audit-templates').catch(() => []),
        apiRequest('/v1/kategori-prospek').catch(() => []),
      ]);
      const normalized = unwrapPaginated(aRes).items.map((a) => {
        const wa = String(a.waktu_audit || a.tanggal_audit || a.tanggal || a.created_at || '').replace('T', ' ');
        return {
          ...a,
          nomor_audit: a.nomor_audit || `AUD-${String(a.id).padStart(4, '0')}`,
          tanggal: wa.slice(0, 10),
          waktu: wa.slice(11, 16),
          skor: Math.round(Number(a.total_skor ?? a.skor_audit ?? a.skor ?? 0)),
          sales_nama: a.sales?.nama || '-',
          outlet_nama: a.outlet?.nama_outlet || a.outlet?.nama || a.prospek?.nama_prospek || '-',
          kategori_nama: a.kategori_prospek?.nama_kategori || '-',
          foto: Array.isArray(a.foto_bukti) ? a.foto_bukti : a.foto_bukti ? [a.foto_bukti] : Array.isArray(a.foto) ? a.foto : [],
          stocks: Array.isArray(a.stock_takes) ? a.stock_takes : Array.isArray(a.stocks) ? a.stocks : [],
        };
      });
      setAudits(normalized);
      setTemplates(unwrapPaginated(tRes).items);
      setCategories(unwrapPaginated(cRes).items);
    } catch (err) {
      toast(err?.message || 'Gagal memuat laporan audit.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAudits();
  }, [loadAudits]);

  const filteredList = useMemo(() => {
    return audits.filter((a) => {
      const matchSearch =
        !search ||
        a.nomor_audit.toLowerCase().includes(search.toLowerCase()) ||
        a.outlet_nama.toLowerCase().includes(search.toLowerCase()) ||
        a.sales_nama.toLowerCase().includes(search.toLowerCase());

      const matchKategori = filterKategori === 'all' || a.kategori_nama === filterKategori;
      const matchLead = filterLead === 'all' || (a.status_prospek || 'Prospek') === filterLead;

      return matchSearch && matchKategori && matchLead;
    });
  }, [audits, search, filterKategori, filterLead]);

  const paginatedList = useMemo(() => {
    const start = page * rowsPerPage;
    return filteredList.slice(start, start + rowsPerPage);
  }, [filteredList, page, rowsPerPage]);

  // Return dini harus setelah semua hook (aturan Hooks React)
  if (!canView) {
    return (
      <Alert severity="error">
        Akses ditolak — modul <b>Audit &amp; Survey</b> hanya dapat diakses oleh <b>Supervisor &amp; Admin</b>.
      </Alert>
    );
  }

  const avgScore = audits.length
    ? Math.round(audits.reduce((acc, a) => acc + a.skor, 0) / audits.length)
    : 0;
  const primaCount = audits.filter((a) => a.skor >= 75).length;
  const cukupCount = audits.filter((a) => a.skor >= 50 && a.skor < 75).length;
  const kurangCount = audits.filter((a) => a.skor < 50).length;

  const handleSaveClassification = async (auditId, newStatus, newCatatan) => {
    try {
      await apiRequest(`/v1/audit-surveys/${auditId}`, {
        method: 'PUT',
        body: JSON.stringify({ status_prospek: newStatus, catatan: newCatatan }),
      });
      await loadAudits();
    } catch (err) {
      toast(err?.message || 'Gagal memperbarui klasifikasi audit.', 'error');
    }
  };

  const detailAudit = audits.find((a) => a.id === detailId);
  const activeTpl = templates.find((t) => isTruthyFlag(t.is_active)) || templates[0] || null;

  return (
    <Box sx={{ width: '100%' }}>
      <PageHeader
        title="Audit & Kualifikasi Toko"
        subtitle="Verifikasi hasil audit toko fisik, kuesioner dinamis, dan kualifikasi prospek sales"
        action={
          <Stack direction="row" spacing={1}>
            <Button
              variant="outlined"
              startIcon={<DownloadRoundedIcon />}
              onClick={() => {
                const count = exportAuditsCsv({}, filteredList);
                toast(`${count} data audit berhasil diekspor ke format CSV.`, 'success');
              }}
              sx={{ borderRadius: 1 }}
            >
              Ekspor CSV
            </Button>
            <Button
              variant="outlined"
              startIcon={<DownloadRoundedIcon />}
              onClick={() => {
                const count = exportAuditsExcel({}, filteredList);
                toast(`${count} data audit berhasil diekspor ke Microsoft Excel (.xls).`, 'success');
              }}
              sx={{ borderRadius: 1 }}
            >
              Ekspor Excel
            </Button>
            {isSupervisor && (
              <Button
                variant="contained"
                startIcon={<TuneRoundedIcon />}
                onClick={() => setTemplateDialogOpen(true)}
                sx={{ borderRadius: 1, fontWeight: 700 }}
              >
                Form Builder
              </Button>
            )}
          </Stack>
        }
      />

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 1.5, mb: 2.5 }}>
        <StatCard icon={<DescriptionRoundedIcon />} value={audits.length} label="Total Laporan Audit" />
        <StatCard icon={<ScheduleRoundedIcon />} value={primaCount} label="Kelayakan Prima" color="success" />
        <StatCard icon={<CheckCircleOutlineRoundedIcon />} value={cukupCount} label="Kelayakan Cukup" color="warning" />
        <StatCard icon={<ErrorOutlineRoundedIcon />} value={kurangCount} label="Perlu Evaluasi" color="error" />
        <StatCard icon={<AttachMoneyRoundedIcon />} value={avgScore} label="Rata-rata Skor" />
      </Box>

      <FilterToolbar
        searchPlaceholder="Cari no. audit, outlet, atau sales…"
        searchValue={search}
        onSearchChange={(val) => { setSearch(val); setPage(0); }}
        shownCount={filteredList.length}
        totalCount={audits.length}
        unitLabel="audit"
        hasActiveFilter={search !== '' || filterKategori !== 'all' || filterLead !== 'all'}
        onReset={() => { setSearch(''); setFilterKategori('all'); setFilterLead('all'); setPage(0); }}
      >
        <TextField size="small" select label="Kategori Toko" value={filterKategori} onChange={(e) => { setFilterKategori(e.target.value); setPage(0); }} sx={{ width: 165 }}>
          <MenuItem value="all">Semua Kategori</MenuItem>
          {categories.map((c) => (
            <MenuItem key={c.id} value={c.nama_kategori || c.nama}>
              {c.nama_kategori || c.nama}
            </MenuItem>
          ))}
        </TextField>

        <TextField size="small" select label="Status Prospek" value={filterLead} onChange={(e) => { setFilterLead(e.target.value); setPage(0); }} sx={{ width: 175 }}>
          <MenuItem value="all">Semua Status</MenuItem>
          <MenuItem value="Prospek">Prospek</MenuItem>
          <MenuItem value="Follow Up">Follow Up</MenuItem>
          <MenuItem value="Negosiasi">Negosiasi</MenuItem>
          <MenuItem value="Disetujui">Disetujui</MenuItem>
          <MenuItem value="Ditolak">Ditolak</MenuItem>
        </TextField>
      </FilterToolbar>

      <Card>
        <TableContainer>
          {loading ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <CircularProgress size={28} />
            </Box>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>No Audit</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Tanggal &amp; Waktu</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Sales</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Outlet</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Skor</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Foto</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Selisih Stok</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Kategori</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>Aksi</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedList.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                      Tidak ada data audit yang sesuai dengan filter pencarian.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedList.map((a) => {
                    const dev = a.stocks.reduce((s, x) => s + Math.abs(x.selisih ?? x.diff ?? 0), 0);
                    return (
                      <TableRow hover key={a.id} sx={{ cursor: 'pointer' }} onClick={() => setDetailId(a.id)}>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{a.nomor_audit}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: 13, whiteSpace: 'nowrap' }}>
                          {a.tanggal || '-'}{a.waktu ? ` ${a.waktu}` : ''}
                        </TableCell>
                        <TableCell>{a.sales_nama}</TableCell>
                        <TableCell>{a.outlet_nama}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{a.skor}/100</TableCell>
                        <TableCell align="center">{a.foto.length}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{dev}</TableCell>
                        <TableCell>{a.kategori_nama}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                          <Tooltip title="Detail">
                            <IconButton size="small" onClick={() => setDetailId(a.id)}>
                              <VisibilityRoundedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </TableContainer>

        <TablePagination
          rowsPerPageOptions={[10, 25, 50]}
          component="div"
          count={filteredList.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }}
          labelRowsPerPage="Baris per halaman:"
          labelDisplayedRows={({ from, to, count }) => `${from}-${to} dari ${count}`}
        />
      </Card>

      <AuditDetailDialog
        open={Boolean(detailId)}
        onClose={() => setDetailId(null)}
        audit={detailAudit}
        canClassify={isSupervisor}
        onSaveClassification={handleSaveClassification}
      />

      <AuditTemplateBuilderDialog
        open={templateDialogOpen}
        onClose={() => setTemplateDialogOpen(false)}
        activeTpl={activeTpl}
        onSaved={loadAudits}
      />
    </Box>
  );
}