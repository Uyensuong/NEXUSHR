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
let MOCK_USERS: User[] = [
  { id: 'u1', email: 'ADMIN', password: 'ADMIN', role: Role.ADMIN, fullName: 'Nguyễn Công Thắng', isApproved: true, permissions: [] },
  { id: 'u2', email: 'huong@uyensuong.com', password: '123', role: Role.MANAGER, fullName: 'Dương Thị Hồng Hương', isApproved: true, permissions: getDefaultPermissionsForRole(Role.MANAGER) },
  { id: 'u3', email: 'trang.thai@uyensuong.com', password: '123', role: Role.EMPLOYEE, fullName: 'Thái Thị Trang', isApproved: true, permissions: getDefaultPermissionsForRole(Role.EMPLOYEE) },
  { id: 'u4', email: 'trang.le@uyensuong.com', password: '123', role: Role.EMPLOYEE, fullName: 'Lê Thị Trang', isApproved: true, permissions: getDefaultPermissionsForRole(Role.EMPLOYEE) },
  { id: 'u5', email: 'suong@uyensuong.com', password: '123', role: Role.EMPLOYEE, fullName: 'Nguyễn Thị Sương', isApproved: true, permissions: getDefaultPermissionsForRole(Role.EMPLOYEE) },
];

let MOCK_EMPLOYEES: Employee[] = [
  { id: 'e1', userId: 'u1', code: 'EMP001', fullName: 'Nguyễn Công Thắng', position: 'Giám đốc', roleTitle: 'DIRECTOR', departmentName: 'Ban Giám đốc', baseSalary: 50000000, insuranceSalary: 10000000, status: EmploymentStatus.ACTIVE, hireDate: '2020-01-01', registeredTaskIds: [] },
  { id: 'e2', userId: 'u2', code: 'EMP002', fullName: 'Dương Thị Hồng Hương', position: 'Trưởng phòng Vé', roleTitle: 'HEAD_OF_DEPT', departmentName: 'Phòng Vé (Ticketing)', baseSalary: 25000000, insuranceSalary: 8000000, status: EmploymentStatus.ACTIVE, hireDate: '2021-03-15', registeredTaskIds: [] },
  { id: 'e3', userId: 'u3', code: 'EMP003', fullName: 'Thái Thị Trang', position: 'Nhân viên Sales', roleTitle: 'STAFF', departmentName: 'Phòng Kinh doanh (Sales)', baseSalary: 12000000, insuranceSalary: 5000000, status: EmploymentStatus.ACTIVE, hireDate: '2022-06-01', registeredTaskIds: [] },
  { id: 'e4', userId: 'u4', code: 'EMP004', fullName: 'Lê Thị Trang', position: 'Kế toán Vé', roleTitle: 'ACCOUNTANT', departmentName: 'Phòng Kế toán Vé (BSP)', baseSalary: 15000000, insuranceSalary: 6000000, status: EmploymentStatus.ACTIVE, hireDate: '2022-08-10', registeredTaskIds: [] },
  { id: 'e5', userId: 'u5', code: 'EMP005', fullName: 'Nguyễn Thị Sương', position: 'Nhân viên Ticketing', roleTitle: 'STAFF', departmentName: 'Phòng Vé (Ticketing)', baseSalary: 10000000, insuranceSalary: 5000000, status: EmploymentStatus.ACTIVE, hireDate: '2023-01-05', registeredTaskIds: [] },
];

// ... (Initialize other arrays)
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

let MOCK_JDS: JobDescription[] = [
  {
    id: 'jd_director',
    departmentName: 'Ban Giám đốc',
    position: 'Giám đốc Điều hành (CEO)',
    description: `Chịu trách nhiệm toàn bộ hoạt động kinh doanh, chiến lược phát triển và quản lý điều hành của công ty.`,
    responsibilities: `- Xây dựng chiến lược kinh doanh.\n- Quản lý điều hành các phòng ban.\n- Phê duyệt kế hoạch tài chính.\n- Đàm phán đối tác lớn.`,
    requirements: `- Tốt nghiệp Đại học chuyên ngành Quản trị/Kinh tế.\n- 5 năm kinh nghiệm quản lý.\n- Kỹ năng lãnh đạo xuất sắc.`,
    benefits: `- Lương thưởng hấp dẫn.\n- Chế độ đãi ngộ đặc biệt.`,
    tasks: [
      { id: 't_dir_1', content: 'Phê duyệt báo cáo tài chính tháng', frequency: 'MONTHLY', salaryWeight: 20 },
      { id: 't_dir_2', content: 'Họp giao ban toàn công ty', frequency: 'WEEKLY', salaryWeight: 10 },
      { id: 't_dir_3', content: 'Gặp gỡ đối tác chiến lược', frequency: 'WEEKLY', salaryWeight: 10 }
    ]
  },
  {
    id: 'jd_ticketing_head',
    departmentName: 'Phòng Vé (Ticketing)',
    position: 'Trưởng phòng Vé',
    description: `Quản lý điều hành phòng vé, đảm bảo chất lượng dịch vụ đặt, xuất, hoàn, đổi vé máy bay.`,
    responsibilities: `- Quản lý nhân viên ticketing.\n- Giám sát quy trình nghiệp vụ.\n- Xử lý sự cố phát sinh.\n- Đào tạo nhân viên mới.`,
    requirements: `- Tốt nghiệp CĐ/ĐH.\n- Chứng chỉ nghiệp vụ vé.\n- 3 năm kinh nghiệm, 1 năm quản lý.`,
    benefits: `- Lương cứng + Hoa hồng phòng.\n- Phụ cấp trách nhiệm.`,
    tasks: [
      { id: 't_tick_h1', content: 'Kiểm tra báo cáo xuất vé ngày', frequency: 'DAILY', salaryWeight: 5 },
      { id: 't_tick_h2', content: 'Xử lý ADM/ACM từ hãng', frequency: 'WEEKLY', salaryWeight: 10 },
      { id: 't_tick_h3', content: 'Đào tạo nghiệp vụ định kỳ', frequency: 'MONTHLY', salaryWeight: 5 }
    ]
  },
  {
    id: 'jd_ticketing',
    departmentName: 'Phòng Vé (Ticketing)',
    position: 'Nhân viên Ticketing (Booker)',
    description: `Thực hiện nghiệp vụ đặt giữ chỗ, xuất vé, tính giá và hỗ trợ đại lý/khách hàng.`,
    responsibilities: `- Tiếp nhận yêu cầu đặt vé.\n- Báo giá, giữ chỗ, xuất vé.\n- Xử lý hoàn/đổi/tách vé.\n- Hỗ trợ check-in online.`,
    requirements: `- Chứng chỉ nghiệp vụ vé.\n- Thành thạo 1 hệ thống GDS.\n- Cẩn thận, chịu áp lực.`,
    benefits: `- Lương + Hoa hồng xuất vé.\n- Thưởng KPI.`,
    tasks: [
      { id: 't_tk_1', content: 'Kiểm tra Email/Zalo, xử lý booking chờ trong 15p', frequency: 'DAILY', salaryWeight: 10 },
      { id: 't_tk_2', content: 'Rà soát Queue vé, xử lý vé sắp hết hạn', frequency: 'DAILY', salaryWeight: 15 },
      { id: 't_tk_3', content: 'Đối soát vé xuất trong ngày', frequency: 'DAILY', salaryWeight: 10 },
      { id: 't_tk_4', content: 'Cập nhật chính sách hãng', frequency: 'WEEKLY', salaryWeight: 5 },
      { id: 't_tk_5', content: 'Trực hotline xử lý sự cố', frequency: 'DAILY', salaryWeight: 10 }
    ]
  },
  {
    id: 'jd_sales_staff',
    departmentName: 'Phòng Kinh doanh (Sales)',
    position: 'Nhân viên Kinh doanh',
    description: `Tìm kiếm và chăm sóc khách hàng, mở rộng mạng lưới đại lý.`,
    responsibilities: `- Tìm kiếm khách hàng mới.\n- Tư vấn dịch vụ.\n- Chăm sóc khách cũ.\n- Theo dõi công nợ.`,
    requirements: `- Kỹ năng giao tiếp, đàm phán.\n- Đam mê kinh doanh.`,
    benefits: `- Lương + Hoa hồng cao.\n- Thưởng nóng.`,
    tasks: [
      { id: 't_sale_s1', content: 'Chăm sóc 10 khách hàng cũ', frequency: 'DAILY', salaryWeight: 3 },
      { id: 't_sale_s2', content: 'Tìm kiếm 3 khách hàng mới', frequency: 'DAILY', salaryWeight: 5 },
      { id: 't_sale_s3', content: 'Đăng bài quảng cáo MXH', frequency: 'DAILY', salaryWeight: 2 }
    ]
  },
  {
    id: 'jd_accountant',
    departmentName: 'Phòng Kế toán Vé (BSP)',
    position: 'Kế toán Vé (BSP)',
    description: `Quản lý thu chi, công nợ và báo cáo quyết toán vé máy bay.`,
    responsibilities: `- Kiểm tra báo cáo bán hàng ngày.\n- Báo cáo BSP định kỳ.\n- Theo dõi công nợ.\n- Xuất hóa đơn.`,
    requirements: `- Tốt nghiệp Kế toán.\n- Kinh nghiệm kế toán vé là lợi thế.\n- Trung thực, cẩn trọng.`,
    benefits: `- Lương ổn định.\n- Môi trường chuyên nghiệp.`,
    tasks: [
      { id: 't_acc_1', content: 'Chốt sales report ngày hôm trước', frequency: 'DAILY', salaryWeight: 5 },
      { id: 't_acc_2', content: 'Đối soát công nợ quá hạn', frequency: 'WEEKLY', salaryWeight: 5 },
      { id: 't_acc_3', content: 'Nộp báo cáo BSP đúng hạn', frequency: 'WEEKLY', salaryWeight: 10 }
    ]
  },
  {
    id: 'jd_cs_staff',
    departmentName: 'Phòng Chăm sóc Khách hàng',
    position: 'Nhân viên CSKH',
    description: `Tiếp nhận phản hồi, giải quyết khiếu nại và hỗ trợ khách hàng sau bán hàng.`,
    responsibilities: `- Trực tổng đài, fanpage.\n- Xử lý khiếu nại.\n- Khảo sát hài lòng.\n- Gửi thông tin khuyến mãi.`,
    requirements: `- Giọng nói dễ nghe.\n- Kỹ năng lắng nghe, xử lý tình huống.`,
    benefits: `- Lương + Thưởng dịch vụ.`,
    tasks: [
      { id: 't_cs_1', content: 'Trả lời tin nhắn Fanpage < 5 phút', frequency: 'DAILY', salaryWeight: 5 },
      { id: 't_cs_2', content: 'Gọi khảo sát 5 khách hàng', frequency: 'DAILY', salaryWeight: 3 }
    ]
  },
  {
    id: 'jd_hr_staff',
    departmentName: 'Phòng Nhân sự',
    position: 'Chuyên viên Nhân sự',
    description: `Quản lý tuyển dụng, đào tạo, C&B và hành chính.`,
    responsibilities: `- Tuyển dụng.\n- Quản lý hồ sơ, hợp đồng.\n- Chấm công, tính lương.\n- Tổ chức sự kiện nội bộ.`,
    requirements: `- Tốt nghiệp Quản trị nhân lực/Luật.\n- Am hiểu Luật Lao động.`,
    benefits: `- Lương thỏa thuận.\n- Chế độ đầy đủ.`,
    tasks: [
      { id: 't_hr_1', content: 'Kiểm tra chấm công ngày', frequency: 'DAILY', salaryWeight: 3 },
      { id: 't_hr_2', content: 'Cập nhật hồ sơ nhân sự', frequency: 'WEEKLY', salaryWeight: 5 }
    ]
  },
  {
    id: 'jd_it_staff',
    departmentName: 'Phòng Kỹ thuật',
    position: 'Nhân viên IT',
    description: `Đảm bảo hệ thống mạng, máy tính hoạt động ổn định.`,
    responsibilities: `- Quản trị mạng, Server.\n- Bảo trì máy tính.\n- Hỗ trợ phần mềm.\n- Bảo mật dữ liệu.`,
    requirements: `- Tốt nghiệp CNTT.\n- Hiểu biết phần cứng, mạng.`,
    benefits: `- Lương theo năng lực.`,
    tasks: [
      { id: 't_it_1', content: 'Backup dữ liệu hệ thống', frequency: 'WEEKLY', salaryWeight: 5 },
      { id: 't_it_2', content: 'Kiểm tra bảo mật mạng', frequency: 'MONTHLY', salaryWeight: 5 }
    ]
  }
];

let MOCK_REGULATIONS: Regulation[] = [
  { id: 'reg_1', title: 'Quy định chung', category: 'Chung', content: 'Tuân thủ giờ giấc, bảo mật thông tin...', createdAt: '', updatedAt: '' }
];

let MOCK_QUIZZES: Quiz[] = [
  {
    id: 'qz_ticketing_pro',
    title: 'Kiến thức Nghiệp vụ Vé (Chuyên sâu)',
    description: 'Đánh giá năng lực đặt chỗ, xuất vé, quy định Hãng.',
    departmentTarget: 'Phòng Vé (Ticketing)',
    timeLimitMinutes: 30,
    createdAt: new Date().toISOString(),
    questions: [
      { id: 'q1', text: 'Mã sân bay Tuy Hòa?', options: ['TBB', 'THO', 'UIH', 'VKG'], correctIndex: 0 },
      { id: 'q2', text: 'Hạng vé Phổ thông Tiết kiệm VNA hoàn được không?', options: ['Có', 'Không', 'Chỉ thuế', 'Tùy đk'], correctIndex: 1 },
      { id: 'q3', text: 'Hành lý xách tay Vietjet?', options: ['7kg', '10kg', '12kg', '15kg'], correctIndex: 0 },
      { id: 'q4', text: 'Time Limit là gì?', options: ['Giờ bay', 'Hạn xuất vé', 'Giờ check-in', 'Hạn dùng vé'], correctIndex: 1 },
      { id: 'q5', text: 'Phí đổi tên Bamboo Saver?', options: ['374k', '600k', 'Không đổi', 'Free'], correctIndex: 0 }
    ]
  },
  {
    id: 'qz_sales_skill',
    title: 'Kỹ năng Sales & CSKH',
    description: 'Đánh giá kỹ năng tư vấn, chốt sale, xử lý tình huống.',
    departmentTarget: 'Phòng Kinh doanh (Sales)',
    timeLimitMinutes: 20,
    createdAt: new Date().toISOString(),
    questions: [
      { id: 's1', text: 'Khách chê vé đắt, làm gì?', options: ['Giảm giá', 'Giải thích quyền lợi', 'Bỏ qua', 'Giới thiệu hãng khác'], correctIndex: 1 },
      { id: 's2', text: 'Quy định giữ tiền mặt khách?', options: ['24h', '48h', '1 tuần', 'Cuối tháng'], correctIndex: 0 },
      { id: 's3', text: 'Tư vấn đi Mỹ cần gì nhất?', options: ['Giá rẻ', 'Visa', 'Ăn uống', 'Hành lý'], correctIndex: 1 },
      { id: 's4', text: 'Thời gian phản hồi khách?', options: ['24h', '1h', '5-10p', 'Tùy ý'], correctIndex: 2 }
    ]
  },
  {
    id: 'qz_accounting_bsp',
    title: 'Nghiệp vụ Kế toán Vé',
    description: 'Kiểm tra kiến thức BSP, công nợ, hóa đơn.',
    departmentTarget: 'Phòng Kế toán Vé (BSP)',
    timeLimitMinutes: 25,
    createdAt: new Date().toISOString(),
    questions: [
      { id: 'a1', text: 'Báo cáo BSP làm khi nào?', options: ['Ngày', 'Kỳ báo cáo (Tuần)', 'Tháng', 'Quý'], correctIndex: 1 },
      { id: 'a2', text: 'ADM là gì?', options: ['Hóa đơn nợ (Phạt)', 'Hóa đơn có', 'Vé', 'Báo cáo'], correctIndex: 0 },
      { id: 'a3', text: 'Void vé sai trong ngày?', options: ['Xóa', 'Báo cáo Void ngay', 'Cuối tháng làm', 'Kệ'], correctIndex: 1 },
      { id: 'a4', text: 'VAT vé nội địa 2024?', options: ['10%', '8%', '5%', '0%'], correctIndex: 1 }
    ]
  }
];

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
  
  departmentKPIs: [
    {
      departmentName: 'Phòng Kinh doanh (Sales)',
      criteria: [
        { id: 's1', name: 'Doanh thu đạt được (%)', weight: 30 },
        { id: 's2', name: 'Khách hàng mới', weight: 20 },
        { id: 's3', name: 'Tỷ lệ quay lại', weight: 15 },
        { id: 's4', name: 'Upsale dịch vụ', weight: 15 },
        { id: 's5', name: 'CSAT', weight: 10 },
        { id: 's6', name: 'Tuân thủ quy trình', weight: 10 }
      ],
      goals: [
        { id: 'g_s1', name: 'Tổng Doanh Thu', target: 1500000000, unit: 'VND', weight: 60 },
        { id: 'g_s2', name: 'Khách Hàng Mới', target: 50, unit: 'Khách', weight: 20 },
        { id: 'g_s3', name: 'Lợi Nhuận Ròng', target: 100000000, unit: 'VND', weight: 20 }
      ]
    },
    {
      departmentName: 'Phòng Vé (Ticketing)',
      criteria: [
        { id: 'v1', name: 'Số vé xuất', weight: 30 },
        { id: 'v2', name: 'Tỷ lệ sai sót (Error Rate)', weight: 30 },
        { id: 'v3', name: 'Tốc độ xử lý', weight: 20 },
        { id: 'v4', name: 'Nghiệp vụ & Chính sách', weight: 20 }
      ],
      goals: [
        { id: 'g_v1', name: 'Tổng Vé Xuất', target: 1200, unit: 'Vé', weight: 50 },
        { id: 'g_v2', name: 'Tỷ lệ Lỗi', target: 1, unit: '% (Max)', weight: 30 },
        { id: 'g_v3', name: 'Thời gian TB', target: 15, unit: 'Phút', weight: 20 }
      ]
    },
    {
      departmentName: 'Phòng Kế toán Vé (BSP)',
      criteria: [
        { id: 'k1', name: 'Độ chính xác báo cáo', weight: 40 },
        { id: 'k2', name: 'Đúng hạn', weight: 20 },
        { id: 'k3', name: 'Kiểm soát công nợ', weight: 30 },
        { id: 'k4', name: 'Quy trình tài chính', weight: 10 }
      ],
      goals: [
        { id: 'g_k1', name: 'Sai số', target: 0, unit: 'Lỗi', weight: 50 },
        { id: 'g_k2', name: 'Thu hồi nợ', target: 100, unit: '%', weight: 30 },
        { id: 'g_k3', name: 'Báo cáo đúng hạn', target: 100, unit: '%', weight: 20 }
      ]
    },
    {
      departmentName: 'Phòng Chăm sóc Khách hàng',
      criteria: [
        { id: 'c1', name: 'Tỷ lệ phản hồi', weight: 30 },
        { id: 'c2', name: 'Hài lòng khách hàng', weight: 40 },
        { id: 'c3', name: 'Xử lý khiếu nại', weight: 30 }
      ],
      goals: [
        { id: 'g_c1', name: 'CSAT', target: 95, unit: 'Điểm', weight: 50 },
        { id: 'g_c2', name: 'Phản hồi <5p', target: 90, unit: '%', weight: 30 },
        { id: 'g_c3', name: 'Khiếu nại tồn', target: 0, unit: 'Vụ', weight: 20 }
      ]
    },
    {
      departmentName: 'Phòng Nhân sự',
      criteria: [
        { id: 'h1', name: 'Tuyển dụng', weight: 30 },
        { id: 'h2', name: 'Đào tạo', weight: 20 },
        { id: 'h3', name: 'C&B Chính xác', weight: 30 },
        { id: 'h4', name: 'Văn hóa', weight: 20 }
      ],
      goals: [
        { id: 'g_h1', name: 'Tuyển dụng', target: 2, unit: 'NS', weight: 40 },
        { id: 'g_h2', name: 'Hài lòng nội bộ', target: 90, unit: '%', weight: 30 },
        { id: 'g_h3', name: 'Lỗi lương', target: 0, unit: 'Lỗi', weight: 30 }
      ]
    },
    {
      departmentName: 'Phòng Kỹ thuật',
      criteria: [
        { id: 't1', name: 'Hệ thống ổn định', weight: 40 },
        { id: 't2', name: 'Xử lý sự cố', weight: 30 },
        { id: 't3', name: 'Bảo mật', weight: 30 }
      ],
      goals: [
        { id: 'g_t1', name: 'Uptime', target: 99.9, unit: '%', weight: 50 },
        { id: 'g_t2', name: 'Sự cố bảo mật', target: 0, unit: 'Vụ', weight: 50 }
      ]
    },
    {
      departmentName: 'Ban Giám đốc',
      criteria: [
        { id: 'd1', name: 'Lợi nhuận', weight: 50 },
        { id: 'd2', name: 'Chiến lược', weight: 30 },
        { id: 'd3', name: 'Dòng tiền', weight: 20 }
      ],
      goals: [
        { id: 'g_d1', name: 'Lợi Nhuận Ròng', target: 1200000000, unit: 'VND', weight: 100 }
      ]
    }
  ]
};

const STORAGE_KEY = 'nexus_mock_db';
const BACKUP_KEY = 'nexus_mock_db_stable';

function loadFromStorage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
        const data = JSON.parse(stored);
        // Load users and core data
        if (Array.isArray(data.users) && data.users.length > 0) MOCK_USERS = data.users;
        if (Array.isArray(data.employees)) MOCK_EMPLOYEES = data.employees;
        if (Array.isArray(data.attendance)) MOCK_ATTENDANCE = data.attendance;
        if (Array.isArray(data.payroll)) MOCK_PAYROLL = data.payroll;
        if (Array.isArray(data.leaves)) MOCK_LEAVES = data.leaves;
        if (Array.isArray(data.contracts)) MOCK_CONTRACTS = data.contracts;
        if (Array.isArray(data.reviews)) MOCK_REVIEWS = data.reviews;
        if (Array.isArray(data.deptResults)) MOCK_DEPT_RESULTS = data.deptResults;
        
        // Restore JDs, Regulations, Quizzes if missing/empty
        if (Array.isArray(data.regulations) && data.regulations.length > 0) MOCK_REGULATIONS = data.regulations;
        if (Array.isArray(data.jds) && data.jds.length > 0) MOCK_JDS = data.jds;
        if (Array.isArray(data.quizzes) && data.quizzes.length > 0) MOCK_QUIZZES = data.quizzes;
        
        if (Array.isArray(data.quizResults)) MOCK_QUIZ_RESULTS = data.quizResults;
        if (Array.isArray(data.tasks)) MOCK_TASKS = data.tasks;
        if (Array.isArray(data.notes)) MOCK_NOTES = data.notes;
        if (Array.isArray(data.activities)) MOCK_ACTIVITIES = data.activities;
        if (Array.isArray(data.businessReports)) MOCK_BUSINESS_REPORTS = data.businessReports;
        if (Array.isArray(data.accountingReports)) MOCK_ACCOUNTING_REPORTS = data.accountingReports;
        if (Array.isArray(data.transactions)) MOCK_TRANSACTIONS = data.transactions;
        if (Array.isArray(data.candidates)) MOCK_CANDIDATES = data.candidates;
        
        // Merge config to ensure new Department KPIs exist
        if (data.config) {
             MOCK_CONFIG = { 
                 ...data.config,
                 // Force override Dept KPIs to ensure restored data
                 departmentKPIs: MOCK_CONFIG.departmentKPIs 
             };
        }
    } catch (e) {
        console.error("CRITICAL: Storage corruption detected.", e);
    }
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

  // Fix Permissions
  MOCK_USERS.forEach(u => {
      if (u.role === Role.EMPLOYEE) {
          if (!u.permissions.includes('MANAGE_TASKS')) u.permissions.push('MANAGE_TASKS');
          if (!u.permissions.includes('USE_AI_ASSISTANT')) u.permissions.push('USE_AI_ASSISTANT');
      }
  });
}

function saveToStorage() {
  const data = {
    users: MOCK_USERS, employees: MOCK_EMPLOYEES, attendance: MOCK_ATTENDANCE, payroll: MOCK_PAYROLL,
    leaves: MOCK_LEAVES, contracts: MOCK_CONTRACTS, reviews: MOCK_REVIEWS, deptResults: MOCK_DEPT_RESULTS,
    regulations: MOCK_REGULATIONS, jds: MOCK_JDS, quizzes: MOCK_QUIZZES, quizResults: MOCK_QUIZ_RESULTS,
    tasks: MOCK_TASKS, notes: MOCK_NOTES, activities: MOCK_ACTIVITIES, businessReports: MOCK_BUSINESS_REPORTS,
    accountingReports: MOCK_ACCOUNTING_REPORTS, transactions: MOCK_TRANSACTIONS, candidates: MOCK_CANDIDATES,
    config: MOCK_CONFIG
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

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
            // monthStr format YYYY-MM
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
            // MAP Config Shift to Logic Shift type to fix Type Error
            const logicShifts = MOCK_CONFIG.shifts.map(s => {
                 const [h1, m1] = s.startTime.split(':').map(Number);
                 const [h2, m2] = s.endTime.split(':').map(Number);
                 let startM = h1 * 60 + m1;
                 let endM = h2 * 60 + m2;
                 if (endM < startM) endM += 24 * 60;
                 return {
                    name: s.name,
                    start: s.startTime,
                    end: s.endTime,
                    standardMinutes: endM - startM,
                    overtimeMultiplier: 1.5,
                    graceLate: s.graceLate,
                    graceEarlyLeave: s.graceEarlyLeave,
                    rounding: { step: 5, mode: 'nearest' } as const,
                    breakMinutes: 0,
                    isNight: false,
                    nightShiftBonus: 0
                 };
            });

            att.checkOut = new Date().toISOString(); att.checkOutLocation = loc; att.status = 'COMPLETED';
            const start = new Date(att.checkIn!); const end = new Date(att.checkOut!);
            
            // Use mapped shifts
            const calc = calcByBuoi(start, end, end, 'WORKDAY', 0, logicShifts as unknown as LogicShift[]);
            att.hours = parseFloat((calc.totals.totalMinutes / 60).toFixed(2));
            
            saveToStorage();
        }
    },
    getWeeklyAttendanceStats: async () => {
        await delay(300);
        // Return mock data for chart if not enough real data
        if (MOCK_ATTENDANCE.length < 5) {
            return [ { name: 'T2', hours: 160 }, { name: 'T3', hours: 155 }, { name: 'T4', hours: 170 }, { name: 'T5', hours: 165 }, { name: 'T6', hours: 150 }, { name: 'T7', hours: 120 }, { name: 'CN', hours: 0 } ];
        }
        // Safe Date Calculation
        const now = new Date();
        const day = now.getDay(); 
        const diff = now.getDate() - day + (day === 0 ? -6 : 1); 
        
        const monday = new Date(now);
        monday.setDate(diff);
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
        // Logic to calculate and create reviews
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