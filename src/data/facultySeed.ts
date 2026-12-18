import type { FacultyPrivate, FacultyPublic } from '../types/academic';
import { SOURCE_PACKAGE_DOC } from './catalogSeed';

type RawAdvisorRow = [
  fullName: string,
  initials: string,
  phone: string,
  email: string,
  idRange: string,
  context: 'ID_HOLDER_41' | 'PROGRAM_ID_42',
  sourcePage: number,
  designation?: string,
];

// ID Holder-41 Advisor List (Pages 8-9) — kept strictly separate from Program ID 42 list
const RAW_ADVISORS_41: RawAdvisorRow[] = [
  ['Sanjida Akter', 'SAK', '01682931331', 'sanjida.nub@gmail.com', '41200101497-41220300378', 'ID_HOLDER_41', 8],
  ['Afsana Islam', 'AIM', '01677266849', 'afsanahridita28@gmail.com', '41220300383-41230100683', 'ID_HOLDER_41', 8],
  ['Goutam Paul', 'GP', '01687357920', 'goutampaul21@yahoo.com', '41230100686-41230100869', 'ID_HOLDER_41', 8],
  ['Rumman Ahmed Prodhan', 'RAP', '01521429847', 'rumman.nub@gmail.com', '41230100870-41230201035', 'ID_HOLDER_41', 8],
  ['Nizia Nahyan', 'NN', '01874009709', 'nizianahyan@gmail.com', '41230201039-41230201148', 'ID_HOLDER_41', 8],
  ['Fatema Khatun', 'FK', '01767767203', 'fatema.ru62@gmail.com', '41230201150-41230201268', 'ID_HOLDER_41', 8],
  ['Md. Tanzid Mia', 'MTM', '01533836342', 'tanzid.eee.kuet@gmail.com', '41230201270-41230301375', 'ID_HOLDER_41', 8],
  ['Zarin Tasnim Rothy', 'ZTR', '01784333044', 'zarintasnimrothy@gmail.com', '41230301377-41230301480', 'ID_HOLDER_41', 8],
  ['Tamanna Afroz', 'TAZ', '01749025943', 'tamanna01153@gmail.com', '41230301485-41230301583', 'ID_HOLDER_41', 8],
  ['Rafiul Islam Rimon', 'RIR', '01575598989', 'rimon.phys@std.cu.ac.bd', '41230301584-41230301663', 'ID_HOLDER_41', 8],
  ['Sheikh Tasfia', 'ST', '01615117728', 'sheikhtasfia0602@gmail.com', '41230301664-41230301758', 'ID_HOLDER_41', 8],
  ['Ayesha Siddiqua', 'ASA', '01602697873', 'ayeshaacp@gmail.com', '41230301759-41230301862', 'ID_HOLDER_41', 8],
  ['Moinuddin', 'MUN', '01621556319', 'moinuddin733@gmail.com', '41230301863-41230301967', 'ID_HOLDER_41', 8],
  ['Jannat Rosul Nisa', 'JRN', '01738563024', 'jannatrosulnisha@gmail.com', '41230301970-41240102115', 'ID_HOLDER_41', 8],
  ['Aparna Das', 'AD', '01750467327', 'aparnadasju@gmail.com', '41240102116-41240202238', 'ID_HOLDER_41', 8],
  ['Md. Tahsin Rahman, Zisan', 'MTR', '01728918987', 'jishan151297@gmail.com', '41240202239-41240202338', 'ID_HOLDER_41', 8],
  ['Md. Rakibul Islam', 'RAK', '01778861148', 'rakib.ict.iu@gmail.com', '41240202341-41240302450', 'ID_HOLDER_41', 8],
  ['Iffat Immami Trisha', 'IIT', '01531203234', 'iffatimmami@gmail.com', '41240302451-41240302548', 'ID_HOLDER_41', 8],
  ['Mohammad Nasif Sadique Khan', 'NSD', '01739810919', 'mohammad.nasif.sadique.khan@gmail.com', '41240302551-41250102672', 'ID_HOLDER_41', 8],
  ['Resam Zaha', 'RSZ', '01974521170', 'resam.zaha@gmail.com', '41250102674-41250202800', 'ID_HOLDER_41', 8],
  ['Sharmin Akter', 'SMN', '01734237267', 'sharminakter150726@gmail.com', '41250202801-41250202903', 'ID_HOLDER_41', 8],
  ['Mansura Zaman Sadia', 'MZS', '01521431273', 'mnsura2022@gmail.com', '41250202904-41250302971', 'ID_HOLDER_41', 8],
  ['Fatema Tuj Jannat', 'FTJ', '01631157087', 'jannat.sharna9600@gmail.com', '41250302972-41250303087', 'ID_HOLDER_41', 8],
  ['Md. Abde Mannaf', 'AMF', '01759372771', 'mannap2@gmail.com', '41250303088-41260103179', 'ID_HOLDER_41', 8],
  ['Dip Mithun Halder', 'DMH', '01636389668', 'diphalder716@gmail.com', '41260103180-41260103283', 'ID_HOLDER_41', 8],
  ['Danastan Tasaouf Mridula', 'DTM', '01608251788', '2022-ms-33777@student.cse.du.ac.bd', '41260103285-41260203368', 'ID_HOLDER_41', 8],
  ['A.S.M.Sabiqul Hassan', 'SQH', '01515664041', 'sqh5.cse.ac@gmail.com', '41260203369-41260203438', 'ID_HOLDER_41', 8],
  ['Md. Mainur Rahman', 'MRS', '01706550603', 'sagarmainurrahman4@gmail.com', '41260203439-41260203507', 'ID_HOLDER_41', 8],
  ['Rama Kundu Prova', 'RKP', '01980248056', 'ramakunduju@gmail.com', '41260203508-41260303580', 'ID_HOLDER_41', 8],
  ['Tanmoy Mazumder', 'TMD', '01732661088', 'maz.tanmoy@gmail.com', '41260303581-41260303644', 'ID_HOLDER_41', 9],
  ['Avishek Das', 'AVD', '01762862116', 'avishek.reds@gmail.com', '41260303645-41260303730', 'ID_HOLDER_41', 9],
];

// Program ID 42 Advisor List (Pages 13-14)
const RAW_ADVISORS_42: RawAdvisorRow[] = [
  ['Argho Deb Das', 'ADD', '01758567895', '', '42200101342-42230200693', 'PROGRAM_ID_42', 13],
  ['Syed Shahir Ahmed Rakin', 'SYR', '01907245701', '', '42230200709-42230301075', 'PROGRAM_ID_42', 13],
  ['Md. Yousuf Ali', 'MYA', '01966949147', '', '42230301076-42240101221', 'PROGRAM_ID_42', 13],
  ['Ali Ahmad', 'ALA', '01714273798', '', '42240101222-42240101314', 'PROGRAM_ID_42', 13],
  ['Souhardyo Bhattacharjee', 'SSB', '01775960446', '', '42240101315-42240101393', 'PROGRAM_ID_42', 13],
  ['Promit Biswas', 'PRB', '01988031892', '', '42240101395-42240101474', 'PROGRAM_ID_42', 13],
  ['Fairuz Ahmed Tuna', 'FZA', '01553841598', '', '42240101477-42240201576', 'PROGRAM_ID_42', 13],
  ['Mohammad Nashrullah Naum', 'MNN', '01798569744', '', '42240201577-42240201663', 'PROGRAM_ID_42', 13],
  ['Mariam Akter', 'MRM', '01726953390', '', '42240201664-42240201762', 'PROGRAM_ID_42', 13],
  ['Tasniqul Islam', 'TAS', '01701008500', '', '42240201765-42240301855', 'PROGRAM_ID_42', 13],
  ['Proloy Chandra Pal', 'PCP', '01722287684', '', '42240301856-42240301936', 'PROGRAM_ID_42', 13],
  ['Airin Akter Tania', 'AAT', '01516060292', '', '42240301938-42240302012', 'PROGRAM_ID_42', 13],
  ['Nabil Daiyan', 'NDN', '01815265324', '', '42240302013-42240302126', 'PROGRAM_ID_42', 13],
  ['Mst. Asiya Akter', 'MAK', '01964935091', '', '42240302127-42250102192', 'PROGRAM_ID_42', 13],
  ['Malyha Bintha Mabud', 'MBM', '01865039386', '', '42250102194-42250102281', 'PROGRAM_ID_42', 13],
  ['Sharika Khan', 'SRK', '01706029400', '', '42250102284-42250202472', 'PROGRAM_ID_42', 13],
  ['Samiul Farhan Sumel Joy', 'SFS', '01797061960', '', '42250202473-42250202553', 'PROGRAM_ID_42', 13],
  ['Aninda Roy Dhruba', 'ARD', '01739251559', '', '42250202555-42250202647', 'PROGRAM_ID_42', 13],
  ['Md. Neamul Haque', 'NHQ', '01521485636', '', '42250202649-42250202741', 'PROGRAM_ID_42', 13],
  ['Md. Jillur Rahman Zihad', 'JRZ', '01783402650', '', '42250202742-42250202826', 'PROGRAM_ID_42', 13],
  ['Maimuna Chowdhury', 'MNC', '01868530774', '', '42250202827-42250302997', 'PROGRAM_ID_42', 13],
  ['Md. Imtiage Ahmed', 'ITA', '01760797969', '', '42250302998-42260103081', 'PROGRAM_ID_42', 13],
  ['Md. Golam All Gaffar Tasin', 'GAT', '01763284970', '', '42260103083-42260103146', 'PROGRAM_ID_42', 13],
  ['Nabila Tabassum', 'NBT', '01989892219', '', '42260103147-42260203281', 'PROGRAM_ID_42', 13],
  ['Shahriar Khandoker', 'SHK', '01304325573', '', '42260203282-42260203347', 'PROGRAM_ID_42', 13],
  ['Md. Delwar Shahadat', 'MDS', '01938934819', '', '42260203348-42260203406', 'PROGRAM_ID_42', 13],
  ['Sadik Yasin Eftee', 'SYE', '01913718717', '', '42260203407-42260303464', 'PROGRAM_ID_42', 14],
  ['Sadakatul Arafat', 'SAD', '01932631736', '', '42260303465-42260303515', 'PROGRAM_ID_42', 14],
  ['Md. Al Saif Hossain Anay', 'SHA', '', '', '42260303516-42260303583', 'PROGRAM_ID_42', 14],
];

// Department Leadership explicitly verified on Page 14 of Registration Package
const LEADERSHIP_FACULTY: FacultyPublic[] = [
  {
    id: 'fac-head-raihan-ul-masood',
    departmentId: 'cse',
    fullName: 'Md. Raihan-ul-Masood',
    initials: 'HEAD',
    designation: 'Associate Professor & Head, Dept. of CSE',
    publicContactVisible: false,
    advisorContext: 'PROGRAM_ID_42',
    verificationStatus: 'verified',
    isActive: true,
    sourceDocument: SOURCE_PACKAGE_DOC,
    sourcePage: 14,
  },
  {
    id: 'fac-coord-samsuddoha-alam',
    departmentId: 'cse',
    fullName: 'Muhammed Samsuddoha Alam',
    initials: 'COORD',
    designation: 'Associate Professor & Coordinator, Dept. of CSE',
    publicContactVisible: false,
    advisorContext: 'PROGRAM_ID_42',
    verificationStatus: 'verified',
    isActive: true,
    sourceDocument: SOURCE_PACKAGE_DOC,
    sourcePage: 14,
  },
];

const ALL_RAW_ADVISORS = [...RAW_ADVISORS_41, ...RAW_ADVISORS_42];

export const FACULTY_PUBLIC_SEED: FacultyPublic[] = [
  ...LEADERSHIP_FACULTY,
  ...ALL_RAW_ADVISORS.map(([fullName, initials, _phone, _email, idRange, advisorContext, sourcePage, designation]) => ({
    id: `fac-${advisorContext.toLowerCase()}-${initials.toLowerCase()}`,
    departmentId: 'cse',
    fullName,
    initials,
    ...(designation ? { designation } : {}),
    // Privacy rule: personal phone numbers & personal emails from advisor lists
    // are NOT publicly exposed unless explicitly authorized by an admin.
    publicContactVisible: false,
    advisorContext,
    idRange,
    verificationStatus: 'verified' as const,
    isActive: true,
    sourceDocument: SOURCE_PACKAGE_DOC,
    sourcePage,
  })),
];

export const FACULTY_PRIVATE_SEED: FacultyPrivate[] = ALL_RAW_ADVISORS.map(
  ([_fullName, initials, phone, email, _idRange, advisorContext, sourcePage]) => ({
    facultyId: `fac-${advisorContext.toLowerCase()}-${initials.toLowerCase()}`,
    ...(phone ? { personalPhone: phone } : {}),
    ...(email ? { personalEmail: email } : {}),
    sourceDocument: SOURCE_PACKAGE_DOC,
    sourcePage,
  }),
);

// Confirmed unique faculty name lookup by initials ONLY from verified advisor lists
export const VERIFIED_FACULTY_BY_INITIALS: Record<string, { id: string; fullName: string }> = {};
for (const f of FACULTY_PUBLIC_SEED) {
  if (f.initials !== 'HEAD' && f.initials !== 'COORD') {
    VERIFIED_FACULTY_BY_INITIALS[f.initials] = { id: f.id, fullName: f.fullName };
  }
}
