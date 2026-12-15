/**
 * QuantixKart's old customer contact sheet (CLAUDE.md §8.2, Module 5):
 * a repeating group (Phone1, Phone2) and a list cell (Addresses).
 * Each address item is "AddressID / Label / Street / City".
 */
import type { Row } from "@/engine/types";
import { relation } from "../make";

export const customerPhones = relation(
  "Customers",
  ["CustomerID", "CustomerName", "Phone1", "Phone2", "Addresses"],
  "CustomerID -> CustomerName, Phone1, Phone2, Addresses",
  [
    {
      CustomerID: "C1",
      CustomerName: "Priya Sharma",
      Phone1: "98430 11223",
      Phone2: "94420 55667",
      Addresses:
        "A1 / Home / 12 Gandhi Street / Coimbatore; A2 / Office / 4 Avinashi Road / Coimbatore",
    },
    {
      CustomerID: "C2",
      CustomerName: "Arjun Kumar",
      Phone1: "99400 22334",
      Phone2: null,
      Addresses: "A3 / Home / 7 Marina Lane / Chennai",
    },
    {
      CustomerID: "C3",
      CustomerName: "Meera Iyer",
      Phone1: "98450 77889",
      Phone2: "80950 12121",
      Addresses: "A4 / Home / 21 Lalbagh Road / Bengaluru",
    },
    {
      CustomerID: "C4",
      CustomerName: "Rahul Nair",
      Phone1: "94860 33445",
      Phone2: null,
      Addresses: "A5 / Home / 3 Temple Street / Madurai; A6 / Parents / 9 Lake View / Madurai",
    },
  ],
);

/** "A1 / Home / 12 Gandhi Street / Coimbatore" → AddressID, Label, Street, City. */
export function expandAddress(item: string): Row {
  const [AddressID, Label, Street, City] = item.split("/").map((s) => s.trim());
  return { AddressID, Label, Street, City };
}
