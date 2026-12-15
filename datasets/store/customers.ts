/** QuantixKart customers with contact details — several candidate keys (Module 1.3). */
import { relation } from "../make";

export const customerContacts = relation(
  "Customers",
  ["CustomerID", "CustomerName", "Email", "Phone", "CustomerCity"],
  `CustomerID -> CustomerName, Email, Phone, CustomerCity
   Email -> CustomerID
   Phone -> CustomerID`,
  [
    {
      CustomerID: "C1",
      CustomerName: "Priya Sharma",
      Email: "priya.s@mail.in",
      Phone: "98430 11223",
      CustomerCity: "Coimbatore",
    },
    {
      CustomerID: "C2",
      CustomerName: "Arjun Kumar",
      Email: "arjun.k@mail.in",
      Phone: "94440 55667",
      CustomerCity: "Chennai",
    },
    {
      CustomerID: "C3",
      CustomerName: "Meera Iyer",
      Email: "meera.i@mail.in",
      Phone: "99000 77889",
      CustomerCity: "Bengaluru",
    },
    {
      CustomerID: "C4",
      CustomerName: "Rahul Nair",
      Email: "rahul.n@mail.in",
      Phone: "97890 33445",
      CustomerCity: "Madurai",
    },
    // Same name and city as C1 — names are not unique!
    {
      CustomerID: "C5",
      CustomerName: "Priya Sharma",
      Email: "priya.sharma@mail.in",
      Phone: "90030 99001",
      CustomerCity: "Coimbatore",
    },
  ],
);
