import React, { useState, useMemo } from 'react';
import { 
  Users, Map, BookOpen, FileText, Upload, Filter, MapPin, 
  ArrowRightLeft, Briefcase, Activity, CheckCircle2, List, ShieldCheck, FileQuestion
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

// --- FUNGSI PARSING CSV ROBUST ---
function parseCSV(str) {
  const arr = [];
  let quote = false;
  let row = 0, col = 0;
  for (let c = 0; c < str.length; c++) {
      let cc = str[c], nc = str[c+1];
      arr[row] = arr[row] || [];
      arr[row][col] = arr[row][col] || '';
      if (cc === '"' && quote && nc === '"') { arr[row][col] += cc; ++c; continue; }
      if (cc === '"') { quote = !quote; continue; }
      if (cc === ',' && !quote) { ++col; continue; }
      if (cc === '\r' && nc === '\n' && !quote) { ++row; col = 0; ++c; continue; }
      if (cc === '\n' && !quote) { ++row; col = 0; continue; }
      if (cc === '\r' && !quote) { ++row; col = 0; continue; }
      arr[row][col] += cc;
  }
  return arr;
}

// --- FUNGSI PEMBERSIHAN DATA KHAS E-TUKAR ---
const cleanAlasan = (val) => {
  if (!val) return "Tiada Maklumat";
  const v = String(val).toUpperCase();
  if (v.includes("LAIN-LAIN")) return "Lain-lain Alasan";
  if (v.includes("IKUT SUAMI/ISTERI") || v.includes("PASANGAN")) return "Ikut Pasangan";
  if (v.includes("TEMPOH PERKHIDMATAN")) return "Tempoh Perkhidmatan (Lama Bertugas)";
  if (v.includes("KESIHATAN")) return "Faktor Kesihatan";
  if (v.includes("ANCAMAN")) return "Ancaman Keselamatan";
  return val.split(':')[0].replace(/[0-9-]/g, '').trim() || "Lain-lain";
};

const cleanOpsyen = (val) => {
  if (!val) return "TIDAK NYATA";
  return String(val).trim().toUpperCase();
};

export default function DashboardPertukaranGuru() {
  const [csvData, setCsvData] = useState(null);
  const [activeTab, setActiveTab] = useState(0); 
  
  // State Penapisan (Filtering)
  const [selectedPPDDipohon, setSelectedPPDDipohon] = useState('Semua PPD');
  const [selectedOpsyen, setSelectedOpsyen] = useState('Semua Opsyen');
  const [selectedSokongan, setSelectedSokongan] = useState('Semua Status');
  const [selectedAlasan, setSelectedAlasan] = useState('Semua Alasan'); // Filter baharu

  // PENGENDALI MUAT NAIK FAIL CSV
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target.result;
      const parsed = parseCSV(text);
      setCsvData(parsed);
    };
    reader.readAsText(file);
  };

  // --- LOGIK MEMPROSES DATA SEBENAR ---
  const { allRows, listPPDDipohon, listOpsyen, listSokongan, listAlasan, filteredRows } = useMemo(() => {
    if (!csvData || csvData.length < 3) return { allRows: [], listPPDDipohon: [], listOpsyen: [], listSokongan: [], listAlasan: [], filteredRows: [] };
    
    // Baris 0 & 1 adalah header Excel, baris 2 mula data.
    const rawRows = csvData.filter(row => row.length > 50 && !isNaN(parseInt(row[0])));

    // Pemetaan Indeks Berdasarkan Analisis Data
    const cleanedRows = rawRows.map(row => ({
      bil: row[0],
      ppdAsal: (row[5] || '').trim(),
      nama: (row[9] || '').trim(),
      jantina: (row[16] || '').trim() === 'P' ? 'Perempuan' : ((row[16] || '').trim() === 'L' ? 'Lelaki' : 'Tidak Nyata'),
      opsyen: cleanOpsyen(row[33]),
      mataPelajaranAjar: (row[34] || '').trim().toUpperCase() || 'TIDAK NYATA',
      ppdDipohon: (row[44] || '').trim(),
      alasan: cleanAlasan(row[52]),
      sokonganKeluar: (row[60] || '').trim().toUpperCase() || 'TIADA MAKLUMAT',
      lamaBertugasDaerah: row[50],
      lamaBertugasNegeri: row[49]
    }));

    const uniquePPD = [...new Set(cleanedRows.map(r => r.ppdDipohon))].filter(Boolean).sort();
    const listPPDDipohon = ['Semua PPD', ...uniquePPD];

    const uniqueSokongan = [...new Set(cleanedRows.map(r => r.sokonganKeluar))].filter(Boolean).sort();
    const listSokongan = ['Semua Status', ...uniqueSokongan];

    const uniqueAlasan = [...new Set(cleanedRows.map(r => r.alasan))].filter(Boolean).sort();
    const listAlasan = ['Semua Alasan', ...uniqueAlasan];

    const filteredForOpsyen = selectedPPDDipohon === 'Semua PPD' 
      ? cleanedRows 
      : cleanedRows.filter(r => r.ppdDipohon === selectedPPDDipohon);
      
    const uniqueOpsyen = [...new Set(filteredForOpsyen.map(r => r.opsyen))].filter(Boolean).sort();
    const listOpsyen = ['Semua Opsyen', ...uniqueOpsyen];

    // Filter Akhir
    const filteredRows = cleanedRows.filter(r => {
      const matchPPD = selectedPPDDipohon === 'Semua PPD' || r.ppdDipohon === selectedPPDDipohon;
      const matchOpsyen = selectedOpsyen === 'Semua Opsyen' || r.opsyen === selectedOpsyen;
      const matchSokongan = selectedSokongan === 'Semua Status' || r.sokonganKeluar === selectedSokongan;
      const matchAlasan = selectedAlasan === 'Semua Alasan' || r.alasan === selectedAlasan;
      return matchPPD && matchOpsyen && matchSokongan && matchAlasan;
    });

    return { allRows: cleanedRows, listPPDDipohon, listOpsyen, listSokongan, listAlasan, filteredRows };
  }, [csvData, selectedPPDDipohon, selectedOpsyen, selectedSokongan, selectedAlasan]);

  // --- PENGKIRAAN STATISTIK UNTUK CARTA ---
  const { chartPPD, chartAlasan, chartOpsyen, statJantina } = useMemo(() => {
    if (filteredRows.length === 0) return { chartPPD: [], chartAlasan: [], chartOpsyen: [], statJantina: [] };

    const countPPD = {};
    const countAlasan = {};
    const countOpsyen = {};
    let lelaki = 0, perempuan = 0;

    filteredRows.forEach(r => {
      countPPD[r.ppdDipohon] = (countPPD[r.ppdDipohon] || 0) + 1;
      countAlasan[r.alasan] = (countAlasan[r.alasan] || 0) + 1;
      countOpsyen[r.opsyen] = (countOpsyen[r.opsyen] || 0) + 1;
      if (r.jantina === 'Lelaki') lelaki++;
      if (r.jantina === 'Perempuan') perempuan++;
    });

    const chartPPD = Object.entries(countPPD).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 10);
    const chartAlasan = Object.entries(countAlasan).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
    const chartOpsyen = Object.entries(countOpsyen).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 10);
    const statJantina = [{ name: 'Perempuan', value: perempuan }, { name: 'Lelaki', value: lelaki }];

    return { chartPPD, chartAlasan, chartOpsyen, statJantina };
  }, [filteredRows]);

  const COLORS_GENDER = ['#ec4899', '#3b82f6']; 
  const COLORS_BAR = '#0d9488'; 

  // --- ANTARA MUKA MUAT NAIK FAIL ---
  if (!csvData) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full text-center">
          <div className="w-20 h-20 bg-teal-50 text-teal-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <ArrowRightLeft className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-800 mb-2">Dashboard eg-Tukar Pahang</h1>
          <p className="text-slate-500 mb-8 text-sm px-4">
            Sistem analisis data permohonan pertukaran guru. Sila muat naik fail <b>CSV</b> `sepadu_pelulus_masuk` anda.
          </p>

          <label className="cursor-pointer group relative block">
            <div className="absolute -inset-1 bg-gradient-to-r from-teal-500 to-cyan-500 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-200"></div>
            <div className="relative bg-white border-2 border-dashed border-teal-300 hover:border-teal-500 hover:bg-teal-50 transition-all p-8 rounded-xl flex flex-col items-center">
              <Upload className="w-8 h-8 text-teal-500 mb-3 group-hover:scale-110 transition-transform" />
              <span className="text-teal-700 font-bold">Pilih Fail / Muat Naik Fail CSV</span>
              <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
            </div>
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-800">
      
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-white border-r border-slate-200 z-30 flex flex-col shrink-0">
        <div className="p-6 border-b border-slate-200 bg-teal-600 text-white flex justify-between items-center shadow-inner">
          <div>
            <h1 className="text-lg font-bold leading-tight flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5" /> eg-Tukar
            </h1>
            <p className="text-[11px] text-teal-100 font-medium mt-1 uppercase tracking-wider">Analisis Permohonan Kepada eg-Tukar Pahang</p>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-6 px-3 space-y-2">
          <button onClick={() => setActiveTab(0)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 0 ? 'bg-teal-50 text-teal-700 border border-teal-100' : 'text-slate-500 hover:bg-slate-50'}`}>
            <Activity className="w-5 h-5" /> Ringkasan Eksekutif
          </button>
          <button onClick={() => setActiveTab(1)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 1 ? 'bg-teal-50 text-teal-700 border border-teal-100' : 'text-slate-500 hover:bg-slate-50'}`}>
            <BookOpen className="w-5 h-5" /> Analisis Opsyen & Alasan
          </button>
          <button onClick={() => setActiveTab(2)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${activeTab === 2 ? 'bg-teal-50 text-teal-700 border border-teal-100' : 'text-slate-500 hover:bg-slate-50'}`}>
            <List className="w-5 h-5" /> Senarai Terperinci
          </button>
        </div>
        <div className="p-4 border-t border-slate-200">
          <button onClick={() => setCsvData(null)} className="w-full text-xs font-semibold text-slate-500 hover:text-rose-600 py-2 border border-slate-200 rounded-lg hover:bg-rose-50 hover:border-rose-200 transition-colors">
            Muat Naik Fail Baru
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Top Header & Filters */}
        <header className="bg-white border-b border-slate-200 shrink-0 shadow-sm z-20">
          <div className="h-16 px-6 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-800">Analisis Permohonan Masuk</h2>
            <div className="bg-teal-50 text-teal-700 px-4 py-1.5 rounded-full border border-teal-100 flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span className="text-sm font-bold">{filteredRows.length} Permohonan</span>
            </div>
          </div>

          <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex gap-4 items-center overflow-x-auto">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600 shrink-0">
              <Filter className="w-4 h-4" /> Tapis Data:
            </div>
            
            <div className="flex gap-3 w-full max-w-5xl min-w-max">
              {/* Filter PPD */}
              <div className="relative flex-1">
                <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  value={selectedPPDDipohon} 
                  onChange={(e) => { setSelectedPPDDipohon(e.target.value); setSelectedOpsyen('Semua Opsyen'); setSelectedSokongan('Semua Status'); setSelectedAlasan('Semua Alasan');}}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                >
                  {listPPDDipohon.map(ppd => <option key={ppd} value={ppd}>{ppd}</option>)}
                </select>
              </div>

              {/* Filter Opsyen */}
              <div className="relative flex-1">
                <Briefcase className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  value={selectedOpsyen} 
                  onChange={(e) => setSelectedOpsyen(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                >
                  {listOpsyen.map(op => <option key={op} value={op}>{op}</option>)}
                </select>
              </div>

              {/* Filter Status Sokongan */}
              <div className="relative flex-1">
                <ShieldCheck className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  value={selectedSokongan} 
                  onChange={(e) => setSelectedSokongan(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none"
                >
                  {listSokongan.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {/* Filter Alasan */}
              <div className="relative flex-1">
                <FileQuestion className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select 
                  value={selectedAlasan} 
                  onChange={(e) => setSelectedAlasan(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 outline-none truncate"
                >
                  {listAlasan.map(al => <option key={al} value={al} title={al}>{al}</option>)}
                </select>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Content Views */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100/50">
          
          {/* TAB 0: RINGKASAN */}
          {activeTab === 0 && (
            <div className="max-w-6xl mx-auto space-y-6 animate-in fade-in duration-300">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <p className="text-sm font-semibold text-slate-500">Jumlah Permohonan</p>
                  <div className="mt-2 flex items-end justify-between">
                    <h3 className="text-4xl font-black text-slate-800">{filteredRows.length}</h3>
                    <div className="p-2 bg-teal-100 text-teal-600 rounded-xl"><FileText className="w-6 h-6" /></div>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <p className="text-sm font-semibold text-slate-500">PPD Paling Diminta</p>
                  <div className="mt-2 flex items-end justify-between">
                    <div>
                      <h3 className="text-xl font-black text-slate-800 truncate max-w-[150px]" title={chartPPD[0]?.name}>{chartPPD[0]?.name || '-'}</h3>
                      <p className="text-sm text-teal-600 font-bold mt-1">{chartPPD[0]?.count || 0} orang</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <p className="text-sm font-semibold text-slate-500">Opsyen Tertinggi</p>
                  <div className="mt-2 flex items-end justify-between">
                    <div className="w-full">
                      <h3 className="text-sm font-black text-slate-800 truncate" title={chartOpsyen[0]?.name}>{chartOpsyen[0]?.name || '-'}</h3>
                      <p className="text-sm text-indigo-600 font-bold mt-1">{chartOpsyen[0]?.count || 0} orang</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                  <p className="text-sm font-semibold text-slate-500">Alasan Utama</p>
                  <div className="mt-2 flex items-end justify-between">
                    <div className="w-full">
                      <h3 className="text-sm font-black text-slate-800 truncate" title={chartAlasan[0]?.name}>{chartAlasan[0]?.name || '-'}</h3>
                      <p className="text-sm text-amber-600 font-bold mt-1">{chartAlasan[0]?.count || 0} kes</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Chart: PPD Dipohon */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                  <h3 className="text-base font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <Map className="w-5 h-5 text-teal-500" /> Permohonan Mengikut Daerah (PPD Dipohon)
                  </h3>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartPPD} layout="vertical" margin={{ top: 0, right: 30, left: 40, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" stroke="#94a3b8" />
                        <YAxis dataKey="name" type="category" width={140} tick={{ fontSize: 11, fill: '#475569' }} stroke="#cbd5e1" />
                        <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="count" fill={COLORS_BAR} radius={[0, 4, 4, 0]} barSize={24} name="Jumlah Mohon" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart: Demografi Jantina */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col">
                  <h3 className="text-base font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <Users className="w-5 h-5 text-teal-500" /> Demografi Jantina
                  </h3>
                  <div className="flex-1 w-full relative min-h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={statJantina} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value">
                          {statJantina.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS_GENDER[index % COLORS_GENDER.length]} />
                          ))}
                        </Pie>
                        <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }} />
                        <Legend verticalAlign="bottom" height={36}/>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: OPSYEN & ALASAN */}
          {activeTab === 1 && (
            <div className="max-w-6xl mx-auto space-y-6 animate-in slide-in-from-right-4 duration-300">
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Chart: Opsyen Dominan */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                  <h3 className="text-base font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-teal-500" /> 10 Opsyen Dominan Tertinggi
                  </h3>
                  <div className="h-96 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartOpsyen} layout="vertical" margin={{ top: 0, right: 30, left: 60, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" stroke="#94a3b8" />
                        <YAxis dataKey="name" type="category" width={160} tick={{ fontSize: 10, fill: '#475569' }} stroke="#cbd5e1" />
                        <RechartsTooltip cursor={{fill: '#f8fafc'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 15px rgba(0,0,0,0.1)' }} />
                        <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={20} name="Jumlah Guru" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart: Alasan Pertukaran */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
                  <h3 className="text-base font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-teal-500" /> Analisis Alasan Pertukaran
                  </h3>
                  <div className="space-y-4">
                    {chartAlasan.map((item, idx) => (
                      <div key={idx} className="p-4 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-700">{item.name}</span>
                        <div className="flex items-center gap-3">
                          <div className="w-32 bg-slate-200 rounded-full h-2">
                            <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${(item.count / filteredRows.length) * 100}%` }}></div>
                          </div>
                          <span className="text-sm font-black text-slate-800 w-8 text-right">{item.count}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* TAB 2: SENARAI TERPERINCI (Deep Dive) */}
          {activeTab === 2 && (
            <div className="max-w-6xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-in slide-in-from-bottom-4 duration-300 flex flex-col h-[calc(100vh-12rem)]">
              <div className="p-5 border-b border-slate-200 bg-slate-50 flex justify-between items-center shrink-0">
                <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                  <List className="w-5 h-5 text-teal-500" /> Senarai Terperinci Pemohon
                </h3>
              </div>
              
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 bg-slate-100 shadow-sm z-10">
                    <tr>
                      <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Bil</th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Nama & Jantina</th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Opsyen Dominan & MP Ajar</th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase bg-teal-50">Laluan (Asal → Dipohon)</th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Alasan Utama</th>
                      <th className="py-3 px-4 text-xs font-bold text-slate-500 uppercase">Sokongan Keluar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 text-sm text-slate-500">{idx + 1}</td>
                        <td className="py-3 px-4">
                          <p className="text-sm font-bold text-slate-800">{row.nama}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{row.jantina}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-sm text-indigo-700 font-bold">{row.opsyen}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5"><span className="font-semibold text-slate-400">MP Ajar:</span> {row.mataPelajaranAjar}</p>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-slate-500 truncate max-w-[120px]" title={row.ppdAsal}>{row.ppdAsal}</span>
                            <ArrowRightLeft className="w-3 h-3 text-teal-500 shrink-0" />
                            <span className="font-bold text-teal-700 truncate max-w-[120px]" title={row.ppdDipohon}>{row.ppdDipohon}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-700 font-medium">
                          <span className="px-2 py-1 bg-amber-50 text-amber-700 rounded-md text-xs">{row.alasan}</span>
                        </td>
                        <td className="py-3 px-4 text-sm">
                          {row.sokonganKeluar ? (
                            <span className={`px-2 py-1 rounded-md text-[11px] font-bold ${
                              row.sokonganKeluar === 'SOKONG' ? 'bg-emerald-100 text-emerald-700' : 
                              row.sokonganKeluar === 'TIDAK SOKONG' ? 'bg-rose-100 text-rose-700' :
                              'bg-slate-100 text-slate-600'
                            }`}>
                              {row.sokonganKeluar}
                            </span>
                          ) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredRows.length === 0 && (
                  <div className="p-10 text-center text-slate-500">
                    Tiada data yang sepadan dengan tapisan anda.
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}