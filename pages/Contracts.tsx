
import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { FileText, AlertCircle, CheckCircle, Clock, Plus, Eye, PenTool, X, Edit } from 'lucide-react';
import { useLanguage, useAuth } from '../contexts/AppContext';
import { Contract, Employee, Role } from '../types';
import { api, DEFAULT_CONTRACT_TEMPLATE } from '../services/mockService';
import { format } from 'date-fns';

export default function ContractsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  
  // Form State for Create
  const [newContract, setNewContract] = useState({
    employeeId: '',
    type: 'Hợp đồng lao động',
    startDate: '',
    endDate: '',
    content: DEFAULT_CONTRACT_TEMPLATE
  });

  // Form State for Edit
  const [editForm, setEditForm] = useState({
    type: '',
    startDate: '',
    endDate: '',
    content: ''
  });

  useEffect(() => {
    if (user) {
      loadData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadData = async () => {
    setLoading(true);
    if (!user) return;
    try {
      const [conData, empData] = await Promise.all([
        api.getContracts(user.id, user.role),
        user.role === Role.ADMIN ? api.getEmployees() : Promise.resolve([])
      ]);
      setContracts(conData);
      setEmployees(empData);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createContract(newContract);
      setShowCreateModal(false);
      setNewContract({
        employeeId: '',
        type: 'Hợp đồng lao động',
        startDate: '',
        endDate: '',
        content: DEFAULT_CONTRACT_TEMPLATE
      });
      loadData();
    } catch (error) {
      alert('Error creating contract');
    }
  };

  // Logic to auto-fill the contract template when an employee is selected
  const handleEmployeeSelect = (empId: string) => {
      const emp = employees.find(e => e.id === empId);
      let content = DEFAULT_CONTRACT_TEMPLATE;
      
      if (emp) {
          content = content.replace(/{EMPLOYEE_NAME}/g, emp.fullName.toUpperCase());
          content = content.replace(/{BIRTH_DATE}/g, emp.birthDate ? format(new Date(emp.birthDate), 'dd/MM/yyyy') : '................');
          content = content.replace(/{CITIZEN_ID}/g, emp.citizenId || '................');
          content = content.replace(/{ADDRESS}/g, emp.address || '................');
          content = content.replace(/{SALARY}/g, new Intl.NumberFormat('vi-VN').format(emp.baseSalary));
          content = content.replace(/{POSITION}/g, emp.position || '................');
      }

      setNewContract({ ...newContract, employeeId: empId, content: content });
  };

  const openEditModal = (contract: Contract) => {
    setEditingContract(contract);
    setEditForm({
      type: contract.type,
      startDate: contract.startDate.split('T')[0], // Ensure simplified date format if needed
      endDate: contract.endDate ? contract.endDate.split('T')[0] : '',
      content: contract.content
    });
    setShowEditModal(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContract) return;
    try {
      await api.updateContract(editingContract.id, {
        type: editForm.type,
        startDate: editForm.startDate,
        endDate: editForm.endDate || undefined,
        content: editForm.content
      });
      setShowEditModal(false);
      setEditingContract(null);
      loadData();
    } catch (error) {
      alert('Error updating contract');
    }
  };

  const handleSign = async () => {
    if (!selectedContract) return;
    try {
      await api.signContract(selectedContract.id);
      alert(t('signatureSuccess'));
      setSelectedContract(null);
      loadData();
    } catch (error) {
      alert('Error signing contract');
    }
  };

  const isAdmin = user?.role === Role.ADMIN;

  const expiringCount = contracts.filter(c => {
    if (!c.endDate) return false;
    const end = new Date(c.endDate);
    const diff = (end.getTime() - new Date().getTime()) / (1000 * 3600 * 24);
    return diff > 0 && diff <= 30;
  }).length;

  const activeCount = contracts.filter(c => {
    if (c.status !== 'SIGNED') return false;
    if (!c.endDate) return true;
    return new Date(c.endDate) > new Date();
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{t('contracts')}</h1>
          <p className="text-slate-500">{t('manageContracts')}</p>
        </div>
        {isAdmin && (
          <button 
            onClick={() => {
                setShowCreateModal(true);
                setNewContract(prev => ({ ...prev, content: DEFAULT_CONTRACT_TEMPLATE }));
            }}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Plus size={18} />
            {t('createContract')}
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="flex items-center gap-4 py-6">
             <div className="p-3 bg-red-100 text-red-600 rounded-full">
               <AlertCircle size={24} />
             </div>
             <div>
               <p className="text-2xl font-bold text-slate-800">{expiringCount}</p>
               <p className="text-sm text-slate-500">{t('expiringSoon')}</p>
             </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="flex items-center gap-4 py-6">
             <div className="p-3 bg-blue-100 text-blue-600 rounded-full">
               <CheckCircle size={24} />
             </div>
             <div>
               <p className="text-2xl font-bold text-slate-800">{activeCount}</p>
               <p className="text-sm text-slate-500">{t('activeContracts')}</p>
             </div>
          </CardContent>
        </Card>
      </div>

      {/* Contract List */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-500">{t('loading')}</div>
          ) : contracts.length === 0 ? (
             <div className="p-8 text-center text-slate-500">{t('noContracts')}</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 font-medium">
                <tr>
                  <th className="px-6 py-4">{t('employees')}</th>
                  <th className="px-6 py-4">{t('contractType')}</th>
                  <th className="px-6 py-4">{t('startDate')}</th>
                  <th className="px-6 py-4">{t('endDate')}</th>
                  <th className="px-6 py-4">{t('status')}</th>
                  <th className="px-6 py-4 text-right">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-slate-900">{c.employeeName}</td>
                    <td className="px-6 py-4 text-slate-600">{c.type}</td>
                    <td className="px-6 py-4 text-slate-600">{format(new Date(c.startDate), 'MMM do, yyyy')}</td>
                    <td className="px-6 py-4 text-slate-600">
                      {c.endDate ? format(new Date(c.endDate), 'MMM do, yyyy') : 'Indefinite'}
                    </td>
                    <td className="px-6 py-4">
                      {c.status === 'SIGNED' ? (
                        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 w-fit">
                          <CheckCircle size={12} /> {t('signed')}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 w-fit">
                          <Clock size={12} /> {t('pendingSignature')}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right flex justify-end gap-2">
                      {isAdmin && (
                        <button 
                          onClick={() => openEditModal(c)}
                          className="text-slate-500 hover:text-indigo-600 p-2 rounded-md hover:bg-indigo-50 transition-colors"
                          title={t('edit')}
                        >
                          <Edit size={16} />
                        </button>
                      )}
                      <button 
                        onClick={() => setSelectedContract(c)}
                        className="text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 p-2 rounded-md transition-colors flex items-center gap-1"
                        title={t('view')}
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* View Contract Modal */}
      {selectedContract && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <div>
                <h3 className="font-bold text-lg text-slate-800">{t('viewContract')}</h3>
                <p className="text-xs text-slate-500">{selectedContract.id}</p>
              </div>
              <button onClick={() => setSelectedContract(null)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/30">
              <div className="bg-white border border-slate-200 p-8 shadow-sm min-h-[400px] whitespace-pre-wrap font-['Times_New_Roman'] text-base text-slate-900 leading-relaxed">
                {selectedContract.content}
              </div>
            </div>

            <div className="p-6 border-t border-slate-100 bg-white rounded-b-xl">
              {selectedContract.status === 'PENDING' && user?.role === Role.EMPLOYEE ? (
                <div className="flex flex-col gap-4">
                  <div className="flex items-center gap-2 text-sm text-slate-600 bg-blue-50 p-3 rounded-lg border border-blue-100">
                    <input type="checkbox" id="agree" className="w-4 h-4 text-indigo-600 rounded" />
                    <label htmlFor="agree">{t('confirmSign')}</label>
                  </div>
                  <button 
                    onClick={handleSign}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700 font-medium transition-colors"
                  >
                    <PenTool size={18} />
                    {t('signContract')}
                  </button>
                </div>
              ) : selectedContract.status === 'SIGNED' ? (
                 <div className="flex items-center justify-center gap-2 text-green-600 font-medium bg-green-50 py-3 rounded-lg border border-green-100">
                    <CheckCircle size={20} />
                    {t('signed')} on {format(new Date(selectedContract.signedAt!), 'PPP p')}
                 </div>
              ) : (
                 <div className="text-center text-slate-500 text-sm">
                   {t('pendingSignature')}
                 </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create Contract Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <h3 className="font-bold text-lg text-slate-800">{t('createContract')}</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('selectEmployee')}</label>
                <select 
                  required
                  className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                  value={newContract.employeeId}
                  onChange={e => handleEmployeeSelect(e.target.value)}
                >
                  <option value="">Select...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.fullName} ({emp.code})</option>
                  ))}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('contractType')}</label>
                  <input 
                    type="text" required
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    value={newContract.type}
                    onChange={e => setNewContract({...newContract, type: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('startDate')}</label>
                  <input 
                    type="date" required
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    value={newContract.startDate}
                    onChange={e => setNewContract({...newContract, startDate: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('contractContent')}</label>
                <textarea 
                  required
                  rows={15}
                  className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 font-['Times_New_Roman'] text-base leading-relaxed"
                  value={newContract.content}
                  onChange={e => setNewContract({...newContract, content: e.target.value})}
                  placeholder="Contract content..."
                />
                <p className="text-xs text-slate-400 mt-1">Content auto-filled based on selected employee details.</p>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="flex-1 px-4 py-2 border rounded-lg hover:bg-slate-50">
                  {t('cancel')}
                </button>
                <button type="submit" className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Contract Modal */}
      {showEditModal && editingContract && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 rounded-t-xl">
              <h3 className="font-bold text-lg text-slate-800">{t('editContract')}</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleUpdate} className="p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded border border-slate-100 text-sm text-slate-600">
                Employee: <strong>{editingContract.employeeName}</strong>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('contractType')}</label>
                  <input 
                    type="text" required
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    value={editForm.type}
                    onChange={e => setEditForm({...editForm, type: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('startDate')}</label>
                  <input 
                    type="date" required
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    value={editForm.startDate}
                    onChange={e => setEditForm({...editForm, startDate: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('endDate')}</label>
                  <input 
                    type="date"
                    className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
                    value={editForm.endDate}
                    onChange={e => setEditForm({...editForm, endDate: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">{t('contractContent')}</label>
                <textarea 
                  required
                  rows={15}
                  className="w-full border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500 font-['Times_New_Roman'] text-base leading-relaxed"
                  value={editForm.content}
                  onChange={e => setEditForm({...editForm, content: e.target.value})}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="flex-1 px-4 py-2 border rounded-lg hover:bg-slate-50">
                  {t('cancel')}
                </button>
                <button type="submit" className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
                  {t('update')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
