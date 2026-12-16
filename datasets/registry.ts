/** Datasets by name, so lessons (MDX) can refer to them with a plain string. */
import type { Relation } from "@/engine/types";
import { orders1NF, ordersUnnormalized } from "./store/orders";
import { customerContacts } from "./store/customers";
import { accountManagers } from "./store/accountManagers";
import { customerPhones } from "./store/customerPhones";
import { shipments } from "./store/shipments";
import { productVariants } from "./store/productVariants";
import { supplyChain } from "./store/supplyChain";
import { febOrders } from "./store/lossySplit";
import { reviews } from "./store/reviews";
import { storeCapstone } from "./store/storeCapstone";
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

export const datasets = {
  ordersSheet: ordersUnnormalized,
  orders1NF,
  customers: customerContacts,
  accountManagers,
  customerPhones,
  shipments,
  productVariants,
  supplyChain,
  febOrders,
  reviews,
  storeCapstone,
  library,
  students,
  hospital,
  abstractR,
  flightBookings,
  employeeSkills,
  studentCourses,
  college,
  teaching,
  employeeProject,
  courseTeacherBook,
} satisfies Record<string, Relation>;

export type DatasetName = keyof typeof datasets;
export const getDataset = (name: DatasetName): Relation => datasets[name];
