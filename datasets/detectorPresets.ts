/**
 * Tables offered by the NF detector, with what each needs to be fixed nicely:
 * how to read its list cells (to1NF) and what to call the new tables.
 */
import type { NamingOptions } from "@/engine/decompose";
import type { To1NFOptions } from "@/engine/oneNF";
import type { Relation } from "@/engine/types";
import { expandOrderItem, orderTableNames, orders1NF, ordersUnnormalized } from "./store/orders";
import { customerPhones, expandAddress } from "./store/customerPhones";
import { customerContacts } from "./store/customers";
import { shipments } from "./store/shipments";
import { accountManagers } from "./store/accountManagers";
import { productVariants, variantTableNames } from "./store/productVariants";
import { supplyChain, supplyTableNames } from "./store/supplyChain";
import { febOrders } from "./store/lossySplit";
import {
  abstractR,
  college,
  courseTeacherBook,
  employeeProject,
  employeeSkills,
  flightBookings,
  hospital,
  library,
  studentCourses,
  students,
  teaching,
} from "./elsewhere";

export interface DetectorPreset {
  id: string;
  label: string;
  /** "store" tables come first; "elsewhere" are practice schemas. */
  group: "store" | "elsewhere";
  relation: Relation;
  to1NF?: To1NFOptions;
  naming?: NamingOptions & { keyName?: string };
}

export const detectorPresets: DetectorPreset[] = [
  {
    id: "ordersSheet",
    label: "Orders sheet — original export",
    group: "store",
    relation: ordersUnnormalized,
    to1NF: { expand: { Products: expandOrderItem }, fds: orders1NF.fds },
    // Used once the sheet is in 1NF.
    naming: orderTableNames,
  },
  {
    id: "orders1NF",
    label: "Orders sheet — one row per product",
    group: "store",
    relation: orders1NF,
    naming: orderTableNames,
  },
  {
    id: "customerPhones",
    label: "Customer contact sheet (Phone1, Phone2)",
    group: "store",
    relation: customerPhones,
    to1NF: { mode: "separate", expand: { Addresses: expandAddress } },
  },
  {
    id: "customers",
    label: "Customers (ID, email, phone)",
    group: "store",
    relation: customerContacts,
  },
  {
    id: "shipments",
    label: "Shipments",
    group: "store",
    relation: shipments,
    naming: { names: { ShipmentID: "Shipments", CourierID: "Couriers", Pincode: "Pincodes" } },
  },
  {
    id: "accountManagers",
    label: "B2B account managers",
    group: "store",
    relation: accountManagers,
    naming: { names: { AccountManager: "ManagerCategory" }, remainderName: "CustomerManager" },
  },
  {
    id: "febOrders",
    label: "February orders (lossy split example)",
    group: "store",
    relation: febOrders,
    naming: {
      names: { OrderID: "Orders", CustomerID: "Customers", "OrderID, ProductID": "OrderItems" },
    },
  },
  {
    id: "productVariants",
    label: "Product colours and sizes",
    group: "store",
    relation: productVariants,
    naming: variantTableNames,
  },
  {
    id: "supplyChain",
    label: "Supplier, product, warehouse",
    group: "store",
    relation: supplyChain,
    naming: supplyTableNames,
  },
  {
    id: "library",
    label: "Library loans",
    group: "elsewhere",
    relation: library,
    naming: { names: { MemberID: "Members", BookID: "Books" } },
  },
  { id: "students", label: "Students", group: "elsewhere", relation: students },
  {
    id: "hospital",
    label: "Hospital visits",
    group: "elsewhere",
    relation: hospital,
    naming: { names: { PatientID: "Patients", DoctorID: "Doctors" } },
  },
  { id: "abstractR", label: "R(A, B, C, D, E)", group: "elsewhere", relation: abstractR },
  { id: "flightBookings", label: "Flight bookings", group: "elsewhere", relation: flightBookings },
  {
    id: "employeeSkills",
    label: "Employee skills sheet",
    group: "elsewhere",
    relation: employeeSkills,
    to1NF: { mode: "separate" },
  },
  {
    id: "studentCourses",
    label: "Course enrolments",
    group: "elsewhere",
    relation: studentCourses,
    naming: { names: { "StudentID, CourseID": "Enrolments" }, remainderName: "Enrolments" },
  },
  {
    id: "college",
    label: "Students and departments",
    group: "elsewhere",
    relation: college,
    naming: { names: { StudentID: "Students", DeptID: "Departments" }, remainderName: "Students" },
  },
  {
    id: "teaching",
    label: "Student, course, instructor",
    group: "elsewhere",
    relation: teaching,
    naming: { names: { Instructor: "InstructorCourse" }, remainderName: "StudentInstructor" },
  },
  {
    id: "employeeProject",
    label: "Employees and projects",
    group: "elsewhere",
    relation: employeeProject,
    naming: {
      names: { EmpID: "Employees", ProjID: "Projects", "EmpID, ProjID": "Assignments" },
      remainderName: "Assignments",
    },
  },
  {
    id: "courseTeacherBook",
    label: "Course, teacher, book",
    group: "elsewhere",
    relation: courseTeacherBook,
    naming: { names: { "Course, Teacher": "CourseTeachers", "Course, Book": "CourseBooks" } },
  },
];

export const presetById = new Map(detectorPresets.map((p) => [p.id, p]));
