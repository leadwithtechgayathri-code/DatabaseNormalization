/**
 * QuantixKart shipments (CLAUDE.md §8.3, Module 7.3): practice for 3NF synthesis.
 * Courier names are made up.
 */
import { relation } from "../make";

const courier = {
  K1: { CourierName: "Kaveri Couriers", CourierPhone: "0422 245 1100" },
  K2: { CourierName: "Nilgiri Express", CourierPhone: "044 2811 3300" },
  K3: { CourierName: "Deccan Parcel", CourierPhone: "080 4120 7700" },
} as const;

const pin = {
  "641001": { City: "Coimbatore", State: "Tamil Nadu" },
  "600001": { City: "Chennai", State: "Tamil Nadu" },
  "560001": { City: "Bengaluru", State: "Karnataka" },
  "625001": { City: "Madurai", State: "Tamil Nadu" },
} as const;

const raw: [string, string, keyof typeof courier, keyof typeof pin, string][] = [
  ["S1", "O101", "K1", "641001", "2026-01-06"],
  ["S2", "O102", "K2", "600001", "2026-01-08"],
  ["S3", "O103", "K1", "641001", "2026-01-10"],
  ["S4", "O104", "K3", "560001", "2026-01-13"],
  ["S5", "O105", "K2", "600001", "2026-01-16"],
  ["S6", "O106", "K1", "625001", "2026-01-19"],
  ["S7", "O107", "K1", "641001", "2026-01-21"],
  // A big order shipped in two parcels by different couriers.
  ["S8", "O107", "K3", "641001", "2026-01-22"],
];

export const shipments = relation(
  "Shipments",
  [
    "ShipmentID",
    "OrderID",
    "CourierID",
    "CourierName",
    "CourierPhone",
    "Pincode",
    "City",
    "State",
    "ShippedDate",
  ],
  "ShipmentID -> OrderID, CourierID, Pincode, ShippedDate; CourierID -> CourierName, CourierPhone; Pincode -> City, State",
  raw.map(([ShipmentID, OrderID, CourierID, Pincode, ShippedDate]) => ({
    ShipmentID,
    OrderID,
    CourierID,
    ...courier[CourierID],
    Pincode,
    ...pin[Pincode],
    ShippedDate,
  })),
);
