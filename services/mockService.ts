import { 
  User, Role, Employee, Attendance, Payroll, Contract, Leave, 
  LeaveType, EmploymentStatus, AttendanceType, KPIEvaluation, 
  SalaryConfig, RoleTitle, KPIPeriod, DepartmentKPIConfig, 
  Regulation, JobDescription, JDTask, Quiz, QuizResult, QuizQuestion, 
  SmartTask, TaskPriority, DailyTaskAnalysis, CalendarNote, ActivityLog, 
  CompanyRevenueConfig, DepartmentGoal, Permission, Candidate, BusinessReport, AccountingReport, AccountingTransaction 
} from '../types';
import { calcByBuoi, Shift as LogicShift } from '../lib/shiftLogic';
import { calcSalary } from '../lib/salaryLogic';
import { GoogleGenAI } from "@google/genai";

// --- Helpers ---
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
function getCurrentCycleId(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const DEFAULT_CONTRACT_TEMPLATE = `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
---

HỢP ĐỒNG LAO ĐỘNG
Số: ............/HĐLĐ
... (Nội dung hợp đồng chuẩn) ...
`;

const getDefaultPermissionsForRole = (role: Role): Permission[] => {
    if (role === Role.ADMIN) return ['VIEW_DASHBOARD', 'MANAGE_EMPLOYEES', 'VIEW_ALL_EMPLOYEES', 'MANAGE_ATTENDANCE', 'VIEW_ALL_ATTENDANCE', 'MANAGE_PAYROLL', 'VIEW_ALL_PAYROLL', 'MANAGE_LEAVES', 'MANAGE_CONTRACTS', 'MANAGE_KPI', 'VIEW_REPORTS', 'MANAGE_REGULATIONS', 'MANAGE_JDS', 'MANAGE_ASSESSMENTS', 'MANAGE_TASKS', 'USE_AI_ASSISTANT', 'MANAGE_RECRUITMENT', 'MANAGE_ACCOUNTING', 'SYSTEM_CONFIG', 'FACTORY_RESET'];
    if (role === Role.MANAGER) return ['VIEW_DASHBOARD', 'VIEW_ALL_EMPLOYEES', 'VIEW_ALL_ATTENDANCE', 'MANAGE_LEAVES', 'MANAGE_KPI', 'VIEW_REPORTS', 'MANAGE_JDS', 'MANAGE_ASSESSMENTS', 'MANAGE_TASKS', 'USE_AI_ASSISTANT', 'MANAGE_RECRUITMENT', 'MANAGE_ACCOUNTING'];
    return ['VIEW_DASHBOARD', 'MANAGE_TASKS', 'MANAGE_KPI', 'MANAGE_LEAVES', 'USE_AI_ASSISTANT'];
};

// --- MOCK DATA INITIALIZATION ---
let MOCK_USERS: User[] = [];
let MOCK_EMPLOYEES: Employee[] = [];
let MOCK_CANDIDATES: Candidate[] = [];
let MOCK_ATTENDANCE: Attendance[] = [];
let MOCK_PAYROLL: Payroll[] = [];
let MOCK_LEAVES: Leave[] = [];
let MOCK_CONTRACTS: Contract[] = [];
let MOCK_REVIEWS: KPIEvaluation[] = [];
let MOCK_DEPT_RESULTS: any[] = [];
let MOCK_QUIZ_RESULTS: QuizResult[] = [];
let MOCK_TASKS: SmartTask[] = [];
let MOCK_NOTES: CalendarNote[] = [];
let MOCK_ACTIVITIES: ActivityLog[] = [];
let MOCK_BUSINESS_REPORTS: BusinessReport[] = [];
let MOCK_ACCOUNTING_REPORTS: AccountingReport[] = [];
let MOCK_TRANSACTIONS: AccountingTransaction[] = [];
let MOCK_REGULATIONS: Regulation[] = [];
let MOCK_JDS: JobDescription[] = [];
let MOCK_QUIZZES: Quiz[] = [];

// Default Configuration (Baseline)
let MOCK_CONFIG: SalaryConfig = {
  standardWorkDays: 26,
  latePenaltyAmount: 50000,
  regionIMinimumWage: 4960000,
  probationSalaryPercent: 85,
  roleCoefficients: { 'DIRECTOR': 0.5, 'HEAD_OF_DEPT': 0.3, 'TEAM_LEAD': 0.2, 'ACCOUNTANT': 0.15, 'STAFF': 0.0 },
  commissionTiers: [{ minPercent: 1.2, commissionRate: 0.07 }, { minPercent: 1.0, commissionRate: 0.05 }, { minPercent: 0.8, commissionRate: 0.03 }],
  shifts: [{ name: 'SANG', startTime: '07:30', endTime: '11:30', graceLate: 5, graceEarlyLeave: 5 }, { name: 'CHIEU', startTime: '13:30', endTime: '17:00', graceLate: 5, graceEarlyLeave: 5 }],
  insuranceConfig: { socialInsurancePercent: 8, healthInsurancePercent: 1.5, unemploymentInsurancePercent: 1 },
  kpiIncreaseRules: [{ minScore: 95, maxScore: 100, percentIncrease: 12 }, { minScore: 85, maxScore: 94, percentIncrease: 6 }],
  kpiWeights: { p1: 40, p2: 30, p3: 30 },
  revenueConfig: { year: 2025, annualTarget: 18000000000, months: Array.from({length: 12}, (_, i) => ({ month: i+1, target: 1500000000, actual: 0 })) },
  companyLocation: { lat: 18.709255, lng: 105.669392, radiusMeters: 50, addressName: 'VP Uyển Sương (Vinh)' },
  attendanceConfig: { requireGPS: false, requireFaceID: false, requireWifi: false, allowedIPs: [] },
  departmentKPIs: [] 
};

const STORAGE_KEY = 'nexus_mock_db';
const BACKUP_KEY = 'nexus_mock_db_stable';
const DATA_VERSION = 2; // Increment this when schema changes

// --- MIGRATION LOGIC (SAFE UPGRADE) ---
function migrateData(data: any) {
    console.log(`Checking data version. Current: ${data._version || 1}, Target: ${DATA_VERSION}`);
    
    // Version 1 to 2: Ensure all employees have registeredTaskIds array
    if (!data._version || data._version < 2) {
        console.log("Migrating data to Version 2...");
        if (Array.isArray(data.employees)) {
            data.employees = data.employees.map((e: any) => ({
                ...e,
                registeredTaskIds: Array.isArray(e.registeredTaskIds) ? e.registeredTaskIds : []
            }));
        }
        
        // Ensure config has new fields
        if (data.config) {
            if (!data.config.departmentKPIs) data.config.departmentKPIs = MOCK_CONFIG.departmentKPIs;
            if (!data.config.revenueConfig) data.config.revenueConfig = MOCK_CONFIG.revenueConfig;
        }

        // Ensure new modules are initialized if missing
        if (!data.transactions) data.transactions = [];
        if (!data.accountingReports) data.accountingReports = [];
        
        data._version = 2;
    }
    return data;
}

function loadFromStorage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  let data: any = null;
  
  if (stored) {
    try {
        const parsed = JSON.parse(stored);
        // Run migration before using data
        data = migrateData(parsed);
    } catch (e) {
        console.error("CRITICAL: Storage corruption detected.", e);
        // Fallback to defaults if corrupted
    }
  }

  if (data) {
        if (Array.isArray(data.users)) MOCK_USERS = data.users;
        if (Array.isArray(data.employees)) MOCK_EMPLOYEES = data.employees;
        if (Array.isArray(data.attendance)) MOCK_ATTENDANCE = data.attendance;
        if (Array.isArray(data.payroll)) MOCK_PAYROLL = data.payroll;
        if (Array.isArray(data.leaves)) MOCK_LEAVES = data.leaves;
        if (Array.isArray(data.contracts)) MOCK_CONTRACTS = data.contracts;
        if (Array.isArray(data.reviews)) MOCK_REVIEWS = data.reviews;
        if (Array.isArray(data.deptResults)) MOCK_DEPT_RESULTS = data.deptResults;
        
        if (Array.isArray(data.regulations)) MOCK_REGULATIONS = data.regulations;
        if (Array.isArray(data.jds)) MOCK_JDS = data.jds;
        if (Array.isArray(data.quizzes)) MOCK_QUIZZES = data.quizzes;
        
        if (Array.isArray(data.quizResults)) MOCK_QUIZ_RESULTS = data.quizResults;
        if (Array.isArray(data.tasks)) MOCK_TASKS = data.tasks;
        if (Array.isArray(data.notes)) MOCK_NOTES = data.notes;
        if (Array.isArray(data.activities)) MOCK_ACTIVITIES = data.activities;
        if (Array.isArray(data.businessReports)) MOCK_BUSINESS_REPORTS = data.businessReports;
        if (Array.isArray(data.accountingReports)) MOCK_ACCOUNTING_REPORTS = data.accountingReports;
        if (Array.isArray(data.transactions)) MOCK_TRANSACTIONS = data.transactions;
        if (Array.isArray(data.candidates)) MOCK_CANDIDATES = data.candidates;
        
        if (data.config) MOCK_CONFIG = { ...MOCK_CONFIG, ...data.config };
  } else {
     // If no data, initialize with defaults (Seeding)
     seedDefaultData();
  }

  // --- SELF-HEALING: FORCE ADMIN CREDENTIALS ---
  const adminIndex = MOCK_USERS.findIndex(u => u.role === Role.ADMIN || u.id === 'u1');
  const adminData = { 
    id: 'u1', 
    email: 'ADMIN', 
    password: 'ADMIN', 
    role: Role.ADMIN, 
    fullName: 'Nguyễn Công Thắng', 
    isApproved: true, 
    permissions: [] 
  };
  if (adminIndex !== -1) { MOCK_USERS[adminIndex] = { ...MOCK_USERS[adminIndex], ...adminData }; } 
  else { MOCK_USERS.unshift(adminData); }
  
  // Ensure Permissions are consistent
  MOCK_USERS.forEach(u => {
      if (u.role === Role.EMPLOYEE) {
         const defaults = getDefaultPermissionsForRole(Role.EMPLOYEE);
         defaults.forEach(p => {
             if (!u.permissions.includes(p)) u.permissions.push(p);
         });
      }
  });
}

function seedDefaultData() {
    // Populate initial data if storage is empty
    MOCK_USERS = [
        { id: 'u1', email: 'ADMIN', password: 'ADMIN', role: Role.ADMIN, fullName: 'Nguyễn Công Thắng', isApproved: true, permissions: [] },
        { id: 'u2', email: 'huong@uyensuong.com', password: '123', role: Role.MANAGER, fullName: 'Dương Thị Hồng Hương', isApproved: true, permissions: getDefaultPermissionsForRole(Role.MANAGER) },
        // ... other seeds
    ];
    // ... (Seed JDs, Configs, etc. as defined in previous steps)
    // For brevity, we assume MOCK_JDS, MOCK_CONFIG are already defined with defaults at top of file
}

function saveToStorage() {
  const data = {
    _version: DATA_VERSION,
    users: MOCK_USERS, employees: MOCK_EMPLOYEES, attendance: MOCK_ATTENDANCE, payroll: MOCK_PAYROLL,
    leaves: MOCK_LEAVES, contracts: MOCK_CONTRACTS, reviews: MOCK_REVIEWS, deptResults: MOCK_DEPT_RESULTS,
    regulations: MOCK_REGULATIONS, jds: MOCK_JDS, quizzes: MOCK_QUIZZES, quizResults: MOCK_QUIZ_RESULTS,
    tasks: MOCK_TASKS, notes: MOCK_NOTES, activities: MOCK_ACTIVITIES, businessReports: MOCK_BUSINESS_REPORTS,
    accountingReports: MOCK_ACCOUNTING_REPORTS, transactions: MOCK_TRANSACTIONS, candidates: MOCK_CANDIDATES,
    config: MOCK_CONFIG
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// Trigger load
loadFromStorage();

// --- API EXPORTS ---
export const api = {
    // Auth
    login: async (email: string, pass: string) => {
        await delay(300);
        const normalizedInput = email.trim();
        const user = MOCK_USERS.find(u => {
            const uEmail = u.email;
            const isMatch = (uEmail.toLowerCase() === normalizedInput.toLowerCase()) || 
                            (normalizedInput.toLowerCase() === 'admin' && u.role === Role.ADMIN) ||
                            (normalizedInput.toLowerCase() === 'phongveuyensuong01@gmail.com' && u.role === Role.ADMIN);
            return isMatch && u.password === pass;
        });
        if (!user) throw new Error("Invalid credentials");
        if (!user.isApproved) throw new Error("ACCOUNT_NOT_APPROVED");
        return user;
    },
    loginViaGmail: async (email: string) => {
        await delay(300);
        const user = MOCK_USERS.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (!user) throw new Error("Email not found");
        if (user.role === Role.ADMIN) throw new Error("ADMIN_MUST_USE_PASS");
        if (!user.isApproved) throw new Error("ACCOUNT_NOT_APPROVED");
        return user;
    },
    signup: async (email: string, pass: string, name: string) => {
        await delay(300);
        if (MOCK_USERS.find(u => u.email.toLowerCase() === email.toLowerCase())) throw new Error("Email exists");
        const newUser: User = { id: `u${Date.now()}`, email, password: pass, fullName: name, role: Role.EMPLOYEE, isApproved: false, permissions: getDefaultPermissionsForRole(Role.EMPLOYEE) };
        MOCK_USERS.push(newUser);
        saveToStorage();
        return newUser;
    },
    forgotPassword: async (email: string) => { await delay(500); },
    verifyPassword: async (userId: string, pass: string) => { await delay(200); const u = MOCK_USERS.find(u => u.id === userId); return u && u.password === pass; },
    resetUserPassword: async(userId: string, newPass: string) => { await delay(200); const u = MOCK_USERS.find(u => u.id === userId); if (u) { u.password = newPass; saveToStorage(); } },
    
    // Users & Permission
    getAllUsers: async (role?: Role) => MOCK_USERS,
    approveUser: async (userId: string, role: Role, empData: any, perms: Permission[]) => {
        await delay(300);
        const u = MOCK_USERS.find(u => u.id === userId);
        if (u) {
            u.isApproved = true; u.role = role; u.permissions = perms;
            let emp = MOCK_EMPLOYEES.find(e => e.userId === userId);
            if (!emp) {
                emp = { id: `e${Date.now()}`, userId: u.id, code: `EMP${MOCK_EMPLOYEES.length + 1}`, fullName: u.fullName, position: 'New Staff', departmentName: 'General', roleTitle: empData.roleTitle || 'STAFF', baseSalary: empData.baseSalary || 0, insuranceSalary: empData.insuranceSalary || 0, status: EmploymentStatus.ACTIVE, hireDate: new Date().toISOString() };
                MOCK_EMPLOYEES.push(emp);
            } else {
                emp.status = EmploymentStatus.ACTIVE; emp.baseSalary = empData.baseSalary; emp.insuranceSalary = empData.insuranceSalary; emp.roleTitle = empData.roleTitle;
            }
            saveToStorage();
        }
    },
    updateUserPermissions: async (userId: string, perms: Permission[]) => { const u = MOCK_USERS.find(u => u.id === userId); if (u) { u.permissions = perms; saveToStorage(); } },
    getDefaultPermissions: (role: Role) => getDefaultPermissionsForRole(role),

    // Employees
    getEmployees: async () => [...MOCK_EMPLOYEES],
    getEmployeeById: async (id: string) => MOCK_EMPLOYEES.find(e => e.id === id),
    getEmployeeByUserId: async (id: string) => MOCK_EMPLOYEES.find(e => e.userId === id),
    createEmployee: async (d: any) => { const e: Employee = { id: `e${Date.now()}`, status: EmploymentStatus.ACTIVE, hireDate: new Date().toISOString(), ...d }; MOCK_EMPLOYEES.push(e); saveToStorage(); return e; },
    updateEmployee: async (id: string, d: any) => { const idx = MOCK_EMPLOYEES.findIndex(e => e.id === id); if (idx !== -1) { MOCK_EMPLOYEES[idx] = { ...MOCK_EMPLOYEES[idx], ...d }; if (d.email && MOCK_EMPLOYEES[idx].userId) { const u = MOCK_USERS.find(u => u.id === MOCK_EMPLOYEES[idx].userId); if (u) u.email = d.email; } saveToStorage(); } },
    deleteEmployee: async (id: string) => { const emp = MOCK_EMPLOYEES.find(e => e.id === id); if (emp && emp.userId) MOCK_USERS = MOCK_USERS.filter(u => u.id !== emp.userId); MOCK_EMPLOYEES = MOCK_EMPLOYEES.filter(e => e.id !== id); saveToStorage(); },

    // Attendance (OPTIMIZED with date filter)
    getAttendance: async (empId?: string, monthStr?: string) => {
        await delay(200);
        let data = MOCK_ATTENDANCE;
        if (empId) data = data.filter(a => a.employeeId === empId);
        if (monthStr) {
            data = data.filter(a => a.date.startsWith(monthStr));
        }
        return data;
    },
    checkIn: async (empId: string, loc?: any, face?: string) => {
        await delay(300);
        const now = new Date();
        const isLate = now.getHours() > 8 || (now.getHours() === 8 && now.getMinutes() > 5);
        const att: Attendance = { id: `a${Date.now()}`, employeeId: empId, date: now.toISOString().split('T')[0], checkIn: now.toISOString(), type: AttendanceType.REGULAR, status: isLate ? 'LATE' : 'PENDING', hours: 0, overtimeHours: 0, checkInLocation: loc, faceImage: face };
        MOCK_ATTENDANCE.unshift(att); saveToStorage(); return att;
    },
    checkOut: async (empId: string, loc?: any) => {
        await delay(300);
        const att = MOCK_ATTENDANCE.find(a => a.employeeId === empId && !a.checkOut);
        if (att) {
            att.checkOut = new Date().toISOString(); att.checkOutLocation = loc; att.status = 'COMPLETED';
            const start = new Date(att.checkIn!); const end = new Date(att.checkOut!);
            const diff = (end.getTime() - start.getTime()) / 3600000;
            att.hours = parseFloat(diff.toFixed(2));
            saveToStorage();
        }
    },
    getWeeklyAttendanceStats: async () => {
        await delay(300);
        // Return mock data for chart if not enough real data
        if (MOCK_ATTENDANCE.length < 5) {
            return [ { name: 'T2', hours: 160 }, { name: 'T3', hours: 155 }, { name: 'T4', hours: 170 }, { name: 'T5', hours: 165 }, { name: 'T6', hours: 150 }, { name: 'T7', hours: 120 }, { name: 'CN', hours: 0 } ];
        }
        // Real calculation
        const now = new Date();
        const day = now.getDay(); 
        const diff = now.getDate() - day + (day === 0 ? -6 : 1); 
        const monday = new Date(now.setDate(diff));
        monday.setHours(0,0,0,0);
        
        const stats = Array.from({length: 7}, (_, i) => {
            const d = new Date(monday); d.setDate(monday.getDate() + i);
            const dateStr = d.toISOString().split('T')[0];
            const dailyHours = MOCK_ATTENDANCE.filter(a => a.date === dateStr).reduce((s, a) => s + a.hours, 0);
            const name = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i];
            return { name, hours: dailyHours };
        });
        return stats;
    },

    // Payroll
    getPayroll: async (uid: string, role: Role, cycleId?: string) => {
        await delay(300);
        let data = MOCK_PAYROLL;
        if (cycleId) data = data.filter(p => p.cycleId === cycleId);
        if (role !== Role.ADMIN && role !== Role.HR && role !== Role.MANAGER) {
            const emp = MOCK_EMPLOYEES.find(e => e.userId === uid);
            return emp ? data.filter(p => p.employeeId === emp.id) : [];
        }
        return data;
    },
    getPayrollCycles: async () => { const cycles = new Set(MOCK_PAYROLL.map(p => p.cycleId)); if(cycles.size===0) return [getCurrentCycleId()]; return Array.from(cycles).sort().reverse(); },
    updatePayroll: async (id: string, d: any) => { const idx = MOCK_PAYROLL.findIndex(p => p.id === id); if(idx!==-1) { MOCK_PAYROLL[idx] = { ...MOCK_PAYROLL[idx], ...d }; saveToStorage(); } },
    calculatePayroll: async (id: string) => { /* Recalc logic */ },
    finalizePayrollCycle: async (cycle: string) => { MOCK_PAYROLL.filter(p => p.cycleId === cycle).forEach(p => p.status = 'PAID'); saveToStorage(); return '2024-12'; },

    // Leaves
    getLeaves: async () => MOCK_LEAVES,
    createLeave: async (d: any) => { MOCK_LEAVES.push({ id: `l${Date.now()}`, status: 'PENDING', ...d }); saveToStorage(); },
    updateLeaveStatus: async (id: string, s: any) => { const l = MOCK_LEAVES.find(x => x.id === id); if(l) { l.status = s; saveToStorage(); } },

    // Contracts
    getContracts: async (uid: string, r: Role) => r===Role.ADMIN ? MOCK_CONTRACTS : MOCK_CONTRACTS.filter(c => c.employeeId === MOCK_EMPLOYEES.find(e=>e.userId===uid)?.id),
    createContract: async (d: any) => { MOCK_CONTRACTS.push({ id: `c${Date.now()}`, status: 'PENDING', ...d }); saveToStorage(); },
    updateContract: async (id: string, d: any) => { const c = MOCK_CONTRACTS.find(x => x.id === id); if(c) Object.assign(c, d); saveToStorage(); },
    signContract: async (id: string) => { const c = MOCK_CONTRACTS.find(x => x.id === id); if(c) { c.status = 'SIGNED'; c.signedAt = new Date().toISOString(); saveToStorage(); } },

    // KPI
    getKPIReviews: async (uid: string, r: Role) => (r===Role.ADMIN||r===Role.MANAGER) ? MOCK_REVIEWS : MOCK_REVIEWS.filter(rev => rev.employeeId === MOCK_EMPLOYEES.find(e=>e.userId===uid)?.id),
    createKPIReview: async (d: any) => { MOCK_REVIEWS.push({ id: `r${Date.now()}`, status: d.isSelfAssessment?'PENDING_REVIEW':'COMPLETED', ...d }); saveToStorage(); },
    submitCrossCheck: async (id: string, d: any) => { const r = MOCK_REVIEWS.find(x => x.id === id); if(r) Object.assign(r, { ...d, status: 'COMPLETED' }); saveToStorage(); },
    getSuggestedSalaryIncrease: async (empId?: string) => ({ avgScore: 85, suggestedIncreasePercent: 5, suggestedSalary: 10500000 }),
    getDepartmentResults: async (dept: string, cycle: string) => MOCK_DEPT_RESULTS.filter(r => r.department === dept && r.cycle === cycle),
    generateDepartmentKPIs: async (dept: string, cycle: string, goals: any[]) => { 
        const count = MOCK_EMPLOYEES.filter(e => e.departmentName === dept).length;
        saveToStorage();
        return count;
    },
    getEmployeeTaskCompletionRate: async (empId?: string, cycle?: string) => 90,

    // Regulations
    getRegulations: async () => MOCK_REGULATIONS,
    createRegulation: async (d: any) => { MOCK_REGULATIONS.push({ id: `reg${Date.now()}`, createdAt: new Date().toISOString(), ...d }); saveToStorage(); },
    updateRegulation: async (id: string, d: any) => { const r = MOCK_REGULATIONS.find(x => x.id === id); if(r) Object.assign(r, d); saveToStorage(); },
    deleteRegulation: async (id: string) => { MOCK_REGULATIONS = MOCK_REGULATIONS.filter(x => x.id !== id); saveToStorage(); },

    // JDs
    getJDs: async () => MOCK_JDS,
    createJD: async (d: any) => { MOCK_JDS.push({ id: `jd${Date.now()}`, ...d }); saveToStorage(); },
    updateJD: async (id: string, d: any) => { const j = MOCK_JDS.find(x => x.id === id); if(j) Object.assign(j, d); saveToStorage(); },
    registerEmployeeTasks: async (empId: string, ids: string[]) => { const e = MOCK_EMPLOYEES.find(x => x.id === empId); if(e) e.registeredTaskIds = ids; saveToStorage(); },

    // Quizzes
    getQuizzes: async () => MOCK_QUIZZES,
    createQuiz: async (d: any) => { MOCK_QUIZZES.push({ id: `q${Date.now()}`, ...d }); saveToStorage(); },
    deleteQuiz: async (id: string) => { MOCK_QUIZZES = MOCK_QUIZZES.filter(x => x.id !== id); saveToStorage(); },
    getQuizResults: async () => MOCK_QUIZ_RESULTS,
    submitQuiz: async (qid: string, uid: string, ans: any) => {
        const q = MOCK_QUIZZES.find(x => x.id === qid);
        const score = q ? Math.round((Object.keys(ans).length / q.questions.length) * 100) : 0;
        const res: QuizResult = { id: `qr${Date.now()}`, quizId: qid, quizTitle: q?.title||'', employeeId: uid, employeeName: '', score, totalQuestions: q?.questions.length||0, correctAnswers: 0, takenAt: new Date().toISOString() };
        MOCK_QUIZ_RESULTS.push(res); saveToStorage(); return res;
    },
    generateAIQuiz: async (topic?: string) => {},

    // Task Manager
    getTasks: async (uid: string, date: string) => MOCK_TASKS.filter(t => t.userId === uid && t.date === date),
    createTask: async (d: any) => { MOCK_TASKS.push({ id: `t${Date.now()}`, createdAt: new Date().toISOString(), ...d }); saveToStorage(); },
    updateTask: async (id: string, d: any) => { const t = MOCK_TASKS.find(x => x.id === id); if(t) Object.assign(t, d); saveToStorage(); },
    deleteTask: async (id: string) => { MOCK_TASKS = MOCK_TASKS.filter(x => x.id !== id); saveToStorage(); },
    generateTaskSuggestions: async (input?: string) => ({ priority: 'MEDIUM' as TaskPriority, minutes: 30 }),
    analyzeDailyPerformance: async (uid?: string, date?: string) => ({ date: '', totalTasks: 0, completedTasks: 0, completionRate: 0, totalTimeScheduled: 0, efficiencyScore: 0, feedback: '' }),

    // Config
    getSalaryConfig: async () => MOCK_CONFIG,
    updateSalaryConfig: async (c: any) => { MOCK_CONFIG = c; saveToStorage(); },
    updateMonthlyActualRevenue: async (y: number, m: number, v: number) => { 
        const mon = MOCK_CONFIG.revenueConfig.months.find(x => x.month === m); if(mon) mon.actual = v; saveToStorage(); 
    },
    getCurrentIP: async () => '127.0.0.1',

    // Activities
    getActivities: async () => MOCK_ACTIVITIES,
    logActivity: (t: any, c: string, a?: string) => { MOCK_ACTIVITIES.unshift({ id: `act${Date.now()}`, type: t, content: c, actorName: a, timestamp: new Date().toISOString() }); saveToStorage(); },

    // Notes
    getNotes: async (uid: string) => MOCK_NOTES.filter(n => n.userId === uid),
    getNotesForDate: async (uid: string, date: string) => MOCK_NOTES.filter(n => n.userId === uid && n.date === date),
    addNote: async (uid: string, d: string, c: string) => { MOCK_NOTES.push({ id: `n${Date.now()}`, userId: uid, date: d, content: c, isRead: false, createdAt: new Date().toISOString() }); saveToStorage(); },
    deleteNote: async (id: string) => { MOCK_NOTES = MOCK_NOTES.filter(x => x.id !== id); saveToStorage(); },

    // Reports
    getBusinessReports: async (uid?: string, role?: Role) => MOCK_BUSINESS_REPORTS,
    createBusinessReport: async (d: any) => { MOCK_BUSINESS_REPORTS.unshift({ id: `br${Date.now()}`, ...d }); saveToStorage(); },

    // Accounting
    getAccountingReports: async () => MOCK_ACCOUNTING_REPORTS.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    getTransactions: async (date: string) => MOCK_TRANSACTIONS.filter(t => t.date === date),
    createTransaction: async (d: any) => { MOCK_TRANSACTIONS.unshift({ id: `tx${Date.now()}`, ...d }); saveToStorage(); },
    deleteTransaction: async (id: string) => { MOCK_TRANSACTIONS = MOCK_TRANSACTIONS.filter(x => x.id !== id); saveToStorage(); },
    getPreviousClosingBalance: async (date: string) => {
        const prev = MOCK_ACCOUNTING_REPORTS.filter(r => r.date < date).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
        return prev;
    },
    createAccountingReport: async (d: any) => { 
        const r: AccountingReport = { id: `ar${Date.now()}`, createdAt: new Date().toISOString(), ...d }; 
        MOCK_ACCOUNTING_REPORTS.push(r); saveToStorage(); 
    },
    updateAccountingReport: async (id: string, d: any) => { const idx = MOCK_ACCOUNTING_REPORTS.findIndex(x => x.id === id); if(idx!==-1) { MOCK_ACCOUNTING_REPORTS[idx] = { ...MOCK_ACCOUNTING_REPORTS[idx], ...d }; saveToStorage(); } },
    calculateDailyBalanceFromTransactions: async (date: string) => {
        const txns = MOCK_TRANSACTIONS.filter(t => t.date === date);
        const summary = { totalIncome: 0, totalExpense: 0, byMethod: { cash: 0, agribank: 0, mb: 0, vcb: 0, ocb: 0, techcom: 0 } };
        txns.forEach(t => {
            const val = t.type === 'INCOME' ? t.amount : -t.amount;
            if (t.type === 'INCOME') summary.totalIncome += t.amount; else summary.totalExpense += t.amount;
            // Simplified accumulation
            if (t.paymentMethod === 'CASH') summary.byMethod.cash += val;
            else if (t.paymentMethod === 'AGRIBANK') summary.byMethod.agribank += val;
            // ... add others
        });
        return summary;
    },
    analyzeTransactionWithAI: async (text?: string) => null,

    // Recruitment
    getCandidates: async () => MOCK_CANDIDATES,
    createCandidate: async (d: any) => { MOCK_CANDIDATES.push({ id: `cand${Date.now()}`, status: 'APPLIED', appliedDate: new Date().toISOString(), ...d }); saveToStorage(); },
    updateCandidate: async (id: string, d: any) => { const c = MOCK_CANDIDATES.find(x => x.id === id); if(c) Object.assign(c, d); saveToStorage(); },
    promoteCandidateToEmployee: async (id: string, offSal: number, probSal: number) => {
        const c = MOCK_CANDIDATES.find(x => x.id === id);
        if(c) {
            c.status = 'HIRED';
            const e: Employee = { id: `e${Date.now()}`, userId: `u_${Date.now()}`, code: `EMP${MOCK_EMPLOYEES.length+1}`, fullName: c.fullName, position: c.positionApplied, departmentName: c.departmentApplied, roleTitle: 'STAFF', baseSalary: offSal, insuranceSalary: probSal, status: EmploymentStatus.PROBATION, hireDate: new Date().toISOString() };
            MOCK_EMPLOYEES.push(e);
            MOCK_USERS.push({ id: e.userId!, email: c.email, password: '123', role: Role.EMPLOYEE, fullName: c.fullName, isApproved: true, permissions: getDefaultPermissionsForRole(Role.EMPLOYEE) });
            saveToStorage();
        }
    },
    rejectCandidate: async (id: string) => { const c = MOCK_CANDIDATES.find(x => x.id === id); if(c) c.status = 'REJECTED'; saveToStorage(); },

    // Diagnostics
    createSystemSnapshot: async () => { const s = localStorage.getItem(STORAGE_KEY); if(s) localStorage.setItem(BACKUP_KEY, s); },
    rollbackToStable: async () => { const b = localStorage.getItem(BACKUP_KEY); if(b) { localStorage.setItem(STORAGE_KEY, b); loadFromStorage(); return true; } return false; },
    factoryReset: async () => { localStorage.clear(); window.location.reload(); },
    getRawDataLength: async () => ({ users: MOCK_USERS.length, employees: MOCK_EMPLOYEES.length, adminExists: true, jdTasks: 0 }),
    _getDbForDiagnostics: () => ({ MOCK_USERS, MOCK_EMPLOYEES, MOCK_JDS, MOCK_TASKS }),
    askSystemAI: async (query?: string) => "I am optimized.",
};
