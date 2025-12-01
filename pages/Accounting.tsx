import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { useLanguage, useAuth } from '../contexts/AppContext';
import { api } from '../services/mockService';
import { AccountingReport, AccountingTransaction, Role } from '../types';
import { Coins, Plus, History, Calculator, TrendingUp, Save, ArrowDownLeft, ArrowUpRight, Trash2, RefreshCw, Edit, AlertCircle, Sparkles } from 'lucide-react';
import { format } from 'date-fns';

export default function AccountingPage() {
  const { t } = useLanguage();
  const { user, hasPermission } = useAuth();
  
  const [reports, setReports] = useState<AccountingReport[]>([]);
  const [transactions, setTransactions] = useState<AccountingTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'TRANSACTIONS' | 'REPORT' | 'HISTORY'>('TRANSACTIONS');

  // Track if we are editing an existing report
  const [editingReportId, setEditingReportId] = useState<string | null>(null);

  // AI State
  const [aiInput, setAiInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Transaction Form State
  const [transForm, setTransForm] = useState({
      date: format(new Date(), 'yyyy-MM-dd'),
      type: 'INCOME' as 'INCOME' | 'EXPENSE',
      amount: '',
      category: '',
      description: '',
      paymentMethod: 'CASH' as const
  });

  // Opening Balance State (New)
  const [openingForm, setOpeningForm] = useState({
      cash: 0,
      agribank: 0,
      mbBank: 0,
      vcb: 0,
      ocb: 0,
      techcom: 0
  });

  // Report Form State (Closing Balance)
  const [reportForm, setReportForm] = useState({
      date: format(new Date(), 'yyyy-MM-dd'),
      cash: 0,
      agribank: 0,
      mbBank: 0,
      vcb: 0,
      ocb: 0,
      techcom: 0,
      debtVietjet: 0,
      debtBamboo: 0,
      debtVietnamAirlines: 0,
      debtEnviet: 0,
      debtOthers: 0,
      receivables: 0
  });

  // Real-time calculation state for Report
  const [calcPreview, setCalcPreview] = useState({
      totalCash: 0,
      totalDebt: 0,
      workingCapital: 0,
      prevWorkingCapital: 0,
      dailyProfit: 0
  });

  useEffect(() => {
      loadData();
  }, []);

  // Reload transactions when date changes in Transaction Tab
  useEffect(() => {
      if (activeTab === 'TRANSACTIONS') {
          loadTransactions(transForm.date);
      }
  }, [transForm.date, activeTab]);

  // Load Opening Balance when date changes
  useEffect(() => {
      const loadOpening = async () => {
          if (activeTab === 'REPORT') {
              const prevBalance = await api.getPreviousClosingBalance(reportForm.date);
              if (prevBalance) {
                  setOpeningForm({
                      cash: prevBalance.cash,
                      agribank: prevBalance.agribank,
                      mbBank: prevBalance.mbBank,
                      vcb: prevBalance.vcb,
                      ocb: prevBalance.ocb,
                      techcom: prevBalance.techcom
                  });
              } else {
                  setOpeningForm({ cash: 0, agribank: 0, mbBank: 0, vcb: 0, ocb: 0, techcom: 0 });
              }
          }
      };
      loadOpening();
  }, [reportForm.date, activeTab]);

  // Auto-load data into form when Date changes in REPORT tab
  useEffect(() => {
      if (activeTab === 'REPORT') {
          const existing = reports.find(r => r.date === reportForm.date);
          if (existing) {
              // Found existing report -> Load for editing
              setEditingReportId(existing.id);
              setReportForm(prev => ({
                  ...prev,
                  cash: existing.cash,
                  agribank: existing.agribank,
                  mbBank: existing.mbBank,
                  vcb: existing.vcb,
                  ocb: existing.ocb,
                  techcom: existing.techcom,
                  debtVietjet: existing.debtVietjet,
                  debtBamboo: existing.debtBamboo,
                  debtVietnamAirlines: existing.debtVietnamAirlines,
                  debtEnviet: existing.debtEnviet,
                  debtOthers: existing.debtOthers,
                  receivables: existing.receivables
              }));
          } else {
              // New date -> Reset to defaults (except date)
              setEditingReportId(null);
              setReportForm(prev => ({
                  ...prev, // keep date
                  cash: 0, agribank: 0, mbBank: 0, vcb: 0, ocb: 0, techcom: 0,
                  debtVietjet: 0, debtBamboo: 0, debtVietnamAirlines: 0, debtEnviet: 0, debtOthers: 0,
                  receivables: 0
              }));
          }
      }
  }, [reportForm.date, activeTab, reports]);

  const loadData = async () => {
      setLoading(true);
      try {
          const data = await api.getAccountingReports();
          setReports(data);
      } finally {
          setLoading(false);
      }
  };

  const loadTransactions = async (date: string) => {
      const data = await api.getTransactions(date);
      setTransactions(data);
  };

  // --- AI Analysis Logic ---
  const handleAIAnalyze = async () => {
      if (!aiInput.trim()) return;
      setIsAnalyzing(true);
      try {
          // Call API to analyze text using Gemini
          const result = await api.analyzeTransactionWithAI(aiInput);
          
          if (result) {
              setTransForm({
                  ...transForm,
                  type: result.type,
                  amount: new Intl.NumberFormat('en-US').format(result.amount),
                  category: result.category,
                  description: result.description,
                  paymentMethod: result.paymentMethod || 'CASH'
              });
              alert(t('aiAnalysisComplete'));
              setAiInput(''); // Clear input on success
          }
      } catch (e: any) {
          alert("Lỗi phân tích AI: " + e.message);
      } finally {
          setIsAnalyzing(false);
      }
  };

  // --- Transaction Logic ---
  const handleAddTransaction = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      try {
          await api.createTransaction({
              ...transForm,
              amount: Number(transForm.amount.replace(/,/g, '')),
              creatorId: user.id
          });
          setTransForm(prev => ({ ...prev, amount: '', description: '', category: '' })); // Reset fields
          loadTransactions(transForm.date);
      } catch (e) {
          alert('Error adding transaction');
      }
  };

  const handleDeleteTransaction = async (id: string) => {
      if (!confirm('Delete transaction?')) return;
      await api.deleteTransaction(id);
      loadTransactions(transForm.date);
  };

  // --- Report Logic ---
  // Recalculate preview whenever form changes
  useEffect(() => {
      const totalCash = reportForm.cash + reportForm.agribank + reportForm.mbBank + reportForm.vcb + reportForm.ocb + reportForm.techcom;
      const totalDebt = reportForm.debtVietjet + reportForm.debtBamboo + reportForm.debtVietnamAirlines + reportForm.debtEnviet + reportForm.debtOthers;
      const wc = totalCash + reportForm.receivables - totalDebt; 
      
      // Find prev report relative to Selected Date
      const sorted = [...reports].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const prevReport = sorted.find(r => r.date < reportForm.date);
      const prevWC = prevReport ? prevReport.workingCapital : 0;
      
      setCalcPreview({
          totalCash,
          totalDebt,
          workingCapital: wc,
          prevWorkingCapital: prevWC,
          dailyProfit: wc - prevWC
      });
  }, [reportForm, reports]);

  const handleAutoFillReport = async () => {
      try {
          const summary = await api.calculateDailyBalanceFromTransactions(reportForm.date);
          
          let msg = "";
          if (summary.totalIncome === 0 && summary.totalExpense === 0) {
              msg = "Không tìm thấy giao dịch nào trong ngày.\nBạn có muốn dùng SỐ DƯ ĐẦU KỲ làm SỐ DƯ CUỐI KỲ không?";
          } else {
              msg = `Tìm thấy giao dịch trong ngày ${format(new Date(reportForm.date), 'dd/MM/yyyy')}:\n` +
                    `+ Thu: ${new Intl.NumberFormat('en-US').format(summary.totalIncome)}\n` +
                    `- Chi: ${new Intl.NumberFormat('en-US').format(summary.totalExpense)}\n\n` +
                    `Hệ thống sẽ lấy [SỐ DƯ ĐẦU KỲ] + [Thu] - [Chi] để điền vào bên dưới. Tiếp tục?`;
          }

          if (!confirm(msg)) return;

          // 3. Use the entered Opening Balance (Current state of inputs)
          const startBalance = openingForm;

          // 4. Update Closing Balance = Opening + Net Change
          setReportForm(prev => ({
              ...prev,
              cash: (startBalance.cash || 0) + summary.byMethod.cash,
              agribank: (startBalance.agribank || 0) + summary.byMethod.agribank,
              mbBank: (startBalance.mbBank || 0) + summary.byMethod.mb,
              vcb: (startBalance.vcb || 0) + summary.byMethod.vcb,
              ocb: (startBalance.ocb || 0) + summary.byMethod.ocb,
              techcom: (startBalance.techcom || 0) + summary.byMethod.techcom,
          }));
      } catch (err) {
          console.error("Auto-fill error:", err);
          alert("Lỗi khi tính toán từ giao dịch.");
      }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) return;
      try {
          if (editingReportId) {
              await api.updateAccountingReport(editingReportId, {
                  ...reportForm
              });
              alert(t('updateSuccess'));
          } else {
              await api.createAccountingReport({
                  ...reportForm,
                  creatorId: user.id
              });
              alert(t('save') + ' thành công!');
          }
          loadData();
      } catch (e) {
          alert('Lỗi khi lưu báo cáo');
      }
  };

  const handleEditFromHistory = (report: AccountingReport) => {
      setReportForm({
          date: report.date,
          cash: report.cash,
          agribank: report.agribank,
          mbBank: report.mbBank,
          vcb: report.vcb,
          ocb: report.ocb,
          techcom: report.techcom,
          debtVietjet: report.debtVietjet,
          debtBamboo: report.debtBamboo,
          debtVietnamAirlines: report.debtVietnamAirlines,
          debtEnviet: report.debtEnviet,
          debtOthers: report.debtOthers,
          receivables: report.receivables
      });
      setEditingReportId(report.id);
      setActiveTab('REPORT');
  };

  // Helper for currency input
  const formatNum = (val: number) => new Intl.NumberFormat('en-US').format(val);
  const handleNumChange = (field: string, val: string) => {
      const num = val === '' ? 0 : Number(val.replace(/,/g, ''));
      setReportForm(prev => ({ ...prev, [field]: isNaN(num) ? 0 : num }));
  };
  
  const handleOpeningChange = (field: string, val: string) => {
      const num = val === '' ? 0 : Number(val.replace(/,/g, ''));
      setOpeningForm(prev => ({ ...prev, [field]: isNaN(num) ? 0 : num }));
  };

  const CurrencyInput = ({ label, value, onChange, readOnly = false, className = "" }: { label: string, value: number, onChange?: (v: string) => void, readOnly?: boolean, className?: string }) => (
      <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
          <input 
              type="text" 
              className={`w-full border rounded px-3 py-2 text-right font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none ${className} ${readOnly ? 'bg-slate-100' : ''}`}
              value={formatNum(value)}
              onChange={onChange ? e => onChange(e.target.value) : undefined}
              readOnly={readOnly}
          />
      </div>
  );

  if (!hasPermission('MANAGE_ACCOUNTING')) {
      return <div className="p-8 text-center text-red-500">Truy cập bị từ chối. Cần quyền: Quản lý Kế toán.</div>;
  }

  return (
    <div className="space-y-6">
       <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
         <div>
           <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
             <Coins className="text-indigo-600" />
             {t('accountingTitle')}
           </h1>
           <p className="text-slate-500">{t('accountingSubtitle')}</p>
         </div>
         <div className="flex bg-slate-100 p-1 rounded-lg">
             <button 
                onClick={() => setActiveTab('TRANSACTIONS')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'TRANSACTIONS' ? 'bg-white shadow text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
             >
                 {t('transactionsTab')}
             </button>
             <button 
                onClick={() => setActiveTab('REPORT')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'REPORT' ? 'bg-white shadow text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
             >
                 {t('inputData')}
             </button>
             <button 
                onClick={() => setActiveTab('HISTORY')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'HISTORY' ? 'bg-white shadow text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
             >
                 {t('history')}
             </button>
         </div>
       </div>

       {/* TRANSACTION TAB */}
       {activeTab === 'TRANSACTIONS' && (
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
               <div className="lg:col-span-1 space-y-6">
                   
                   {/* AI QUICK INPUT */}
                   <Card className="bg-gradient-to-r from-indigo-500 to-purple-600 text-white border-none shadow-lg">
                       <CardHeader title={t('aiQuickInput')} action={<Sparkles className="text-yellow-300" />} />
                       <CardContent>
                           <textarea 
                               className="w-full bg-white/10 border border-white/20 rounded-lg p-3 text-white placeholder-white/50 text-sm focus:ring-2 focus:ring-white/50 outline-none"
                               rows={3}
                               placeholder={t('aiInputPlaceholder')}
                               value={aiInput}
                               onChange={e => setAiInput(e.target.value)}
                           />
                           <button 
                               onClick={handleAIAnalyze}
                               disabled={isAnalyzing || !aiInput.trim()}
                               className="mt-3 w-full bg-white text-indigo-700 font-bold py-2 rounded-lg hover:bg-slate-100 flex items-center justify-center gap-2 disabled:opacity-50"
                           >
                               {isAnalyzing ? (
                                   <>
                                       <div className="w-4 h-4 border-2 border-indigo-700 border-t-transparent rounded-full animate-spin"></div>
                                       {t('analyzing')}
                                   </>
                               ) : (
                                   <>
                                       <Sparkles size={16} />
                                       {t('analyze')}
                                   </>
                               )}
                           </button>
                       </CardContent>
                   </Card>

                   <Card className="sticky top-20">
                       <CardHeader title={t('addTransaction')} />
                       <CardContent>
                           <form onSubmit={handleAddTransaction} className="space-y-4">
                               <div>
                                   <label className="block text-sm font-medium mb-1">{t('transDate')}</label>
                                   <input type="date" required className="w-full border rounded px-3 py-2" value={transForm.date} onChange={e => setTransForm({...transForm, date: e.target.value})} />
                               </div>
                               <div className="grid grid-cols-2 gap-3">
                                   <button 
                                     type="button"
                                     onClick={() => setTransForm({...transForm, type: 'INCOME'})}
                                     className={`py-2 rounded border font-bold ${transForm.type === 'INCOME' ? 'bg-green-100 text-green-700 border-green-300' : 'bg-white text-slate-500'}`}
                                   >
                                       {t('income')}
                                   </button>
                                   <button 
                                     type="button"
                                     onClick={() => setTransForm({...transForm, type: 'EXPENSE'})}
                                     className={`py-2 rounded border font-bold ${transForm.type === 'EXPENSE' ? 'bg-red-100 text-red-700 border-red-300' : 'bg-white text-slate-500'}`}
                                   >
                                       {t('expense')}
                                   </button>
                               </div>
                               <div>
                                   <label className="block text-sm font-medium mb-1">{t('transAmount')}</label>
                                   <input 
                                     type="text" required 
                                     className="w-full border rounded px-3 py-2 font-bold text-slate-700" 
                                     value={transForm.amount} 
                                     onChange={e => setTransForm({...transForm, amount: new Intl.NumberFormat('en-US').format(Number(e.target.value.replace(/,/g, '')) || 0)})}
                                     placeholder="0"
                                   />
                               </div>
                               <div>
                                   <label className="block text-sm font-medium mb-1">{t('transCategory')}</label>
                                   <input 
                                     type="text" required 
                                     className="w-full border rounded px-3 py-2" 
                                     value={transForm.category} 
                                     onChange={e => setTransForm({...transForm, category: e.target.value})}
                                     placeholder={t('categoryPlaceholder')}
                                   />
                               </div>
                               <div>
                                   <label className="block text-sm font-medium mb-1">{t('transMethod')}</label>
                                   <select 
                                     className="w-full border rounded px-3 py-2 bg-white"
                                     value={transForm.paymentMethod}
                                     onChange={e => setTransForm({...transForm, paymentMethod: e.target.value as any})}
                                   >
                                       <option value="CASH">Tiền mặt (Cash)</option>
                                       <option value="AGRIBANK">Agribank</option>
                                       <option value="MB">MB Bank</option>
                                       <option value="VCB">Vietcombank</option>
                                       <option value="OCB">OCB</option>
                                       <option value="TECHCOM">Techcombank</option>
                                       <option value="OTHER">Khác</option>
                                   </select>
                               </div>
                               <div>
                                   <label className="block text-sm font-medium mb-1">{t('transDesc')}</label>
                                   <textarea 
                                     className="w-full border rounded px-3 py-2" 
                                     rows={2}
                                     value={transForm.description}
                                     onChange={e => setTransForm({...transForm, description: e.target.value})}
                                   />
                               </div>
                               <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-lg font-bold hover:bg-indigo-700">
                                   {t('save')}
                               </button>
                           </form>
                       </CardContent>
                   </Card>
               </div>

               <div className="lg:col-span-2">
                   <Card className="h-full">
                       <CardHeader title={`${t('transactionsTab')} - ${format(new Date(transForm.date), 'dd/MM/yyyy')}`} />
                       <CardContent>
                           {transactions.length === 0 ? (
                               <div className="text-center py-12 text-slate-400 italic">{t('noTransactions')}</div>
                           ) : (
                               <div className="space-y-3">
                                   {transactions.map(txn => (
                                       <div key={txn.id} className="flex justify-between items-center p-3 border rounded-lg hover:bg-slate-50">
                                           <div className="flex items-start gap-3">
                                               <div className={`p-2 rounded-full ${txn.type === 'INCOME' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                                   {txn.type === 'INCOME' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                                               </div>
                                               <div>
                                                   <p className="font-bold text-slate-800">{txn.category}</p>
                                                   <p className="text-sm text-slate-500">{txn.description}</p>
                                                   <span className="text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-600 mt-1 inline-block">{txn.paymentMethod}</span>
                                               </div>
                                           </div>
                                           <div className="text-right">
                                               <p className={`font-bold ${txn.type === 'INCOME' ? 'text-green-600' : 'text-red-600'}`}>
                                                   {txn.type === 'INCOME' ? '+' : '-'}{formatNum(txn.amount)}
                                               </p>
                                               <button onClick={() => handleDeleteTransaction(txn.id)} className="text-slate-400 hover:text-red-500 mt-1">
                                                   <Trash2 size={14} />
                                               </button>
                                           </div>
                                       </div>
                                   ))}
                               </div>
                           )}
                       </CardContent>
                   </Card>
               </div>
           </div>
       )}

       {/* REPORT TAB */}
       {activeTab === 'REPORT' && (
           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
               <div className="lg:col-span-2">
                   <form onSubmit={handleReportSubmit}>
                       <Card className="mb-6">
                           <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                               <h3 className="font-semibold text-slate-800">{t('inputData')}</h3>
                               <div className="flex items-center gap-4">
                                   <input type="date" className="border rounded px-3 py-1 bg-white" value={reportForm.date} onChange={e => setReportForm({...reportForm, date: e.target.value})} />
                                   <button 
                                     type="button" 
                                     onClick={handleAutoFillReport}
                                     className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 flex items-center gap-1 font-bold shadow-sm"
                                     title={t('autoFillConfirm')}
                                   >
                                       <RefreshCw size={14} /> {t('applyCalc')}
                                   </button>
                               </div>
                           </div>
                           <CardContent className="space-y-8">
                               {/* SECTION A: Opening Balance */}
                               <div className="bg-yellow-50/50 p-4 rounded-xl border border-yellow-100">
                                   <h4 className="font-bold text-slate-700 mb-3 text-sm uppercase flex items-center gap-2">
                                       {t('openingBalanceGroup')}
                                       <span className="text-xs font-normal text-slate-500 normal-case">(Chỉnh sửa nếu cần, dùng để tính số cuối kỳ)</span>
                                   </h4>
                                   <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                       <CurrencyInput label={t('acc_cash')} value={openingForm.cash} onChange={v => handleOpeningChange('cash', v)} className="bg-white" />
                                       <CurrencyInput label={t('acc_agribank')} value={openingForm.agribank} onChange={v => handleOpeningChange('agribank', v)} className="bg-white" />
                                       <CurrencyInput label={t('acc_mbbank')} value={openingForm.mbBank} onChange={v => handleOpeningChange('mbBank', v)} className="bg-white" />
                                       <CurrencyInput label={t('acc_vcb')} value={openingForm.vcb} onChange={v => handleOpeningChange('vcb', v)} className="bg-white" />
                                       <CurrencyInput label={t('acc_ocb')} value={openingForm.ocb} onChange={v => handleOpeningChange('ocb', v)} className="bg-white" />
                                       <CurrencyInput label={t('acc_techcom')} value={openingForm.techcom} onChange={v => handleOpeningChange('techcom', v)} className="bg-white" />
                                   </div>
                               </div>

                               <div className="border-t border-slate-100"></div>

                               {/* SECTION B: Closing Balance (Report Form) */}
                               <div>
                                   <h4 className="font-bold text-indigo-700 mb-3 text-sm uppercase flex items-center gap-2">
                                       {t('closingBalanceGroup')}
                                       <span className="text-xs font-normal text-slate-500 normal-case">(Kết quả sau khi cộng/trừ giao dịch)</span>
                                   </h4>
                                   
                                   {/* I. Cash & Bank */}
                                   <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-6">
                                       <h4 className="font-bold text-slate-800 mb-3 text-sm uppercase flex justify-between">
                                           {t('cashBank')}
                                           <span className="text-green-600">{formatNum(calcPreview.totalCash)}</span>
                                       </h4>
                                       <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                           <CurrencyInput label={t('acc_cash')} value={reportForm.cash} onChange={v => handleNumChange('cash', v)} />
                                           <CurrencyInput label={t('acc_agribank')} value={reportForm.agribank} onChange={v => handleNumChange('agribank', v)} />
                                           <CurrencyInput label={t('acc_mbbank')} value={reportForm.mbBank} onChange={v => handleNumChange('mbBank', v)} />
                                           <CurrencyInput label={t('acc_vcb')} value={reportForm.vcb} onChange={v => handleNumChange('vcb', v)} />
                                           <CurrencyInput label={t('acc_ocb')} value={reportForm.ocb} onChange={v => handleNumChange('ocb', v)} />
                                           <CurrencyInput label={t('acc_techcom')} value={reportForm.techcom} onChange={v => handleNumChange('techcom', v)} />
                                       </div>
                                   </div>

                                   {/* II. Debt */}
                                   <div className="bg-red-50 p-4 rounded-xl border border-red-100 mb-6">
                                       <h4 className="font-bold text-red-800 mb-3 text-sm uppercase flex justify-between">
                                           {t('supplierDebt')}
                                           <span className="text-red-600">-{formatNum(calcPreview.totalDebt)}</span>
                                       </h4>
                                       <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                           <CurrencyInput label={t('acc_debtVietjet')} value={reportForm.debtVietjet} onChange={v => handleNumChange('debtVietjet', v)} />
                                           <CurrencyInput label={t('acc_debtBamboo')} value={reportForm.debtBamboo} onChange={v => handleNumChange('debtBamboo', v)} />
                                           <CurrencyInput label={t('acc_debtVNA')} value={reportForm.debtVietnamAirlines} onChange={v => handleNumChange('debtVietnamAirlines', v)} />
                                           <CurrencyInput label={t('acc_debtEnviet')} value={reportForm.debtEnviet} onChange={v => handleNumChange('debtEnviet', v)} />
                                           <CurrencyInput label={t('acc_debtOthers')} value={reportForm.debtOthers} onChange={v => handleNumChange('debtOthers', v)} />
                                       </div>
                                   </div>

                                   {/* III. Receivables */}
                                   <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                                       <h4 className="font-bold text-blue-800 mb-3 text-sm uppercase flex justify-between">
                                           {t('receivables')}
                                           <span className="text-blue-600">{formatNum(reportForm.receivables)}</span>
                                       </h4>
                                       <CurrencyInput label={t('acc_receivables')} value={reportForm.receivables} onChange={v => handleNumChange('receivables', v)} />
                                   </div>
                               </div>

                               <div className="flex justify-end pt-4">
                                   <button type="submit" className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-indigo-700 shadow-lg flex items-center gap-2">
                                       <Save size={18} /> {editingReportId ? t('update') : t('createDailyReport')}
                                   </button>
                               </div>
                           </CardContent>
                       </Card>
                   </form>
               </div>

               {/* Preview Panel */}
               <div className="lg:col-span-1">
                   <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white sticky top-24 shadow-2xl">
                       <CardHeader title={t('calcProfit')} action={<Calculator className="text-slate-400" />} />
                       <CardContent className="space-y-6">
                           <div>
                               <p className="text-xs text-slate-400 uppercase">{t('workingCapital')}</p>
                               <div className="text-3xl font-bold mt-1 text-white">
                                   {formatNum(calcPreview.workingCapital)}
                               </div>
                               <p className="text-xs text-slate-500 mt-1">Formula: (Cash + Receivables) - Debt</p>
                           </div>

                           <div className="border-t border-slate-700 pt-4">
                               <div className="flex justify-between items-center mb-2">
                                   <span className="text-sm text-slate-400">{t('currentWorkingCapital')}</span>
                                   <span className="text-sm font-mono">{formatNum(calcPreview.workingCapital)}</span>
                               </div>
                               <div className="flex justify-between items-center mb-4">
                                   <span className="text-sm text-slate-400">{t('previousWorkingCapital')}</span>
                                   <span className="text-sm font-mono text-slate-500">{formatNum(calcPreview.prevWorkingCapital)}</span>
                               </div>
                               
                               <div className="bg-white/10 p-4 rounded-lg">
                                   <p className="text-xs font-bold text-slate-300 uppercase mb-1">{t('dailyProfitLoss')}</p>
                                   <div className={`text-2xl font-bold flex items-center gap-2 ${calcPreview.dailyProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                       <TrendingUp size={24} />
                                       {formatNum(calcPreview.dailyProfit)}
                                   </div>
                               </div>
                           </div>
                       </CardContent>
                   </Card>
               </div>
           </div>
       )}

       {activeTab === 'HISTORY' && (
           <Card>
               <CardContent className="p-0 overflow-x-auto">
                   <table className="w-full text-sm text-left">
                       <thead className="bg-slate-50 text-slate-500 font-medium">
                           <tr>
                               <th className="px-6 py-4">Date</th>
                               <th className="px-6 py-4 text-right">Cash & Bank</th>
                               <th className="px-6 py-4 text-right">Debt</th>
                               <th className="px-6 py-4 text-right">Receivables</th>
                               <th className="px-6 py-4 text-right font-bold">Working Capital</th>
                               <th className="px-6 py-4 text-right font-bold">Profit/Loss</th>
                               <th className="px-6 py-4 text-right">Action</th>
                           </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-100">
                           {reports.map(r => (
                               <tr key={r.id} className="hover:bg-slate-50">
                                   <td className="px-6 py-4 font-medium text-slate-800">{format(new Date(r.date), 'dd/MM/yyyy')}</td>
                                   <td className="px-6 py-4 text-right text-slate-600">{formatNum(r.totalCashAndBank)}</td>
                                   <td className="px-6 py-4 text-right text-red-600">{formatNum(r.totalDebt)}</td>
                                   <td className="px-6 py-4 text-right text-blue-600">{formatNum(r.receivables)}</td>
                                   <td className="px-6 py-4 text-right font-bold text-slate-800">{formatNum(r.workingCapital)}</td>
                                   <td className={`px-6 py-4 text-right font-bold ${r.dailyProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                       {formatNum(r.dailyProfit)}
                                   </td>
                                   <td className="px-6 py-4 text-right">
                                       <button 
                                          onClick={() => handleEditFromHistory(r)}
                                          className="text-indigo-600 hover:text-indigo-800 p-2 hover:bg-indigo-50 rounded"
                                          title="Edit"
                                       >
                                           <Edit size={16} />
                                       </button>
                                   </td>
                               </tr>
                           ))}
                           {reports.length === 0 && (
                               <tr><td colSpan={7} className="text-center py-8 text-slate-500 italic">No reports found.</td></tr>
                           )}
                       </tbody>
                   </table>
               </CardContent>
           </Card>
       )}
    </div>
  );
}