/** "Try it elsewhere" practice datasets (CLAUDE.md §8.10). Never the main teaching example. */
import { relation } from "../make";

/** Module 0 — a library's loans sheet. */
export const library = relation(
  "Loans",
  ["LoanID", "LoanDate", "MemberID", "MemberName", "BookID", "Title", "Author"],
  `LoanID -> LoanDate, MemberID, BookID
   MemberID -> MemberName
   BookID -> Title, Author`,
  [
    {
      LoanID: "L1",
      LoanDate: "2026-02-01",
      MemberID: "M1",
      MemberName: "Anu",
      BookID: "B1",
      Title: "Ponniyin Selvan",
      Author: "Kalki",
    },
    {
      LoanID: "L2",
      LoanDate: "2026-02-03",
      MemberID: "M2",
      MemberName: "Karthik",
      BookID: "B1",
      Title: "Ponniyin Selvan",
      Author: "Kalki",
    },
    {
      LoanID: "L3",
      LoanDate: "2026-02-04",
      MemberID: "M1",
      MemberName: "Anu",
      BookID: "B2",
      Title: "Wings of Fire",
      Author: "A. P. J. Abdul Kalam",
    },
    {
      LoanID: "L4",
      LoanDate: "2026-02-07",
      MemberID: "M3",
      MemberName: "Divya",
      BookID: "B3",
      Title: "The Guide",
      Author: "R. K. Narayan",
    },
    {
      LoanID: "L5",
      LoanDate: "2026-02-09",
      MemberID: "M2",
      MemberName: "Karthik",
      BookID: "B2",
      Title: "Wings of Fire",
      Author: "A. P. J. Abdul Kalam",
    },
  ],
);

/** Module 1 — student records with three ways to identify a student. */
export const students = relation(
  "Students",
  ["StudentID", "RollNo", "Email", "Name", "Dept"],
  `StudentID -> RollNo, Email, Name, Dept
   RollNo -> StudentID
   Email -> StudentID`,
  [
    { StudentID: "S1", RollNo: "21CS001", Email: "s1@college.edu", Name: "Harini", Dept: "CSE" },
    { StudentID: "S2", RollNo: "21EC014", Email: "s2@college.edu", Name: "Naveen", Dept: "ECE" },
    { StudentID: "S3", RollNo: "21CS002", Email: "s3@college.edu", Name: "Harini", Dept: "CSE" },
  ],
);

/** Module 2 — hospital visits; FDs come from the rules in the exercise text. */
export const hospital = relation(
  "Visits",
  ["VisitID", "VisitDate", "PatientID", "PatientName", "DoctorID", "DoctorName", "Speciality"],
  `VisitID -> VisitDate, PatientID, DoctorID
   PatientID -> PatientName
   DoctorID -> DoctorName, Speciality`,
);

/** Module 3 — abstract relation for closure practice. */
export const abstractR = relation("R", ["A", "B", "C", "D", "E"], `A -> B; B -> C; C, D -> E`);

/** Module 4 — flight bookings with two candidate keys. */
export const flightBookings = relation(
  "Bookings",
  ["Passenger", "FlightNo", "FlightDate", "Seat"],
  `FlightNo, FlightDate, Seat -> Passenger
   Passenger, FlightNo, FlightDate -> Seat`,
);

/** Module 5 — an HR sheet with a skills list and Phone1/Phone2 columns. */
export const employeeSkills = relation(
  "Employees",
  ["EmpID", "EmpName", "Skills", "Phone1", "Phone2"],
  // Before 1NF each employee has one row, so EmpID decides every cell (lists included).
  `EmpID -> EmpName, Skills, Phone1, Phone2`,
  [
    {
      EmpID: "E1",
      EmpName: "Lakshmi",
      Skills: "SQL, Python",
      Phone1: "98400 11111",
      Phone2: "98400 22222",
    },
    { EmpID: "E2", EmpName: "Arun", Skills: "Excel", Phone1: "98400 33333", Phone2: null },
    {
      EmpID: "E3",
      EmpName: "Fathima",
      Skills: "SQL, Excel, Tableau",
      Phone1: "98400 44444",
      Phone2: null,
    },
  ],
);

/** Module 6 — course enrolments keyed by {StudentID, CourseID}. */
export const studentCourses = relation(
  "Enrolments",
  ["StudentID", "CourseID", "StudentName", "CourseTitle", "Credits", "Grade"],
  `StudentID -> StudentName
   CourseID -> CourseTitle, Credits
   StudentID, CourseID -> Grade`,
  [
    {
      StudentID: "S1",
      CourseID: "CS101",
      StudentName: "Harini",
      CourseTitle: "Databases",
      Credits: 4,
      Grade: "A",
    },
    {
      StudentID: "S1",
      CourseID: "MA102",
      StudentName: "Harini",
      CourseTitle: "Statistics",
      Credits: 3,
      Grade: "B",
    },
    {
      StudentID: "S2",
      CourseID: "CS101",
      StudentName: "Naveen",
      CourseTitle: "Databases",
      Credits: 4,
      Grade: "B",
    },
    {
      StudentID: "S3",
      CourseID: "CS101",
      StudentName: "Priya",
      CourseTitle: "Databases",
      Credits: 4,
      Grade: "A",
    },
  ],
);

/** Module 7 — students, their department and its head (Student → Dept → DeptHead). */
export const college = relation(
  "Students",
  ["StudentID", "StudentName", "DeptID", "DeptName", "DeptHead"],
  `StudentID -> StudentName, DeptID
   DeptID -> DeptName, DeptHead`,
  [
    {
      StudentID: "S1",
      StudentName: "Harini",
      DeptID: "D1",
      DeptName: "Computer Science",
      DeptHead: "Dr. Ramesh",
    },
    {
      StudentID: "S2",
      StudentName: "Naveen",
      DeptID: "D2",
      DeptName: "Electronics",
      DeptHead: "Dr. Shalini",
    },
    {
      StudentID: "S3",
      StudentName: "Priya",
      DeptID: "D1",
      DeptName: "Computer Science",
      DeptHead: "Dr. Ramesh",
    },
  ],
);

/** Module 8 — the classic BCNF case: each instructor teaches one course. */
export const teaching = relation(
  "Teaching",
  ["Student", "Course", "Instructor"],
  `Student, Course -> Instructor
   Instructor -> Course`,
  [
    { Student: "Harini", Course: "Databases", Instructor: "Dr. Meena" },
    { Student: "Naveen", Course: "Databases", Instructor: "Dr. Joseph" },
    { Student: "Harini", Course: "Networks", Instructor: "Dr. Iqbal" },
    { Student: "Priya", Course: "Databases", Instructor: "Dr. Meena" },
  ],
);

/**
 * Module 9 — hours worked on projects. A colleague proposes splitting it into
 * WhoWorks(EmpID, EmpName, ProjID) and ProjectHours(ProjID, ProjName, Hours).
 */
export const employeeProject = relation(
  "EmployeeProjects",
  ["EmpID", "EmpName", "ProjID", "ProjName", "Hours"],
  `EmpID -> EmpName
   ProjID -> ProjName
   EmpID, ProjID -> Hours`,
  [
    { EmpID: "E1", EmpName: "Lakshmi", ProjID: "PR1", ProjName: "Payroll", Hours: 20 },
    { EmpID: "E2", EmpName: "Rahul", ProjID: "PR1", ProjName: "Payroll", Hours: 12 },
    { EmpID: "E1", EmpName: "Lakshmi", ProjID: "PR2", ProjName: "Website", Hours: 8 },
  ],
);
export const employeeProjectBadSplit = [
  ["EmpID", "EmpName", "ProjID"],
  ["ProjID", "ProjName", "Hours"],
];

/** Module 10 — each course has several teachers and several books, chosen independently. */
export const courseTeacherBook = {
  ...relation("CourseMaterials", ["Course", "Teacher", "Book"], ``, [
    { Course: "Databases", Teacher: "Dr. Meena", Book: "Korth" },
    { Course: "Databases", Teacher: "Dr. Meena", Book: "Date" },
    { Course: "Databases", Teacher: "Dr. Joseph", Book: "Korth" },
    { Course: "Databases", Teacher: "Dr. Joseph", Book: "Date" },
    { Course: "Networks", Teacher: "Dr. Iqbal", Book: "Tanenbaum" },
  ]),
  mvds: [
    { lhs: ["Course"], rhs: ["Teacher"] },
    { lhs: ["Course"], rhs: ["Book"] },
  ],
};
