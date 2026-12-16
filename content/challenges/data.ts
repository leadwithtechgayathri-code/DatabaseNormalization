/**
 * The challenge bank (CLAUDE.md §10). Each challenge is a question on a table — a course
 * dataset or a small one written here — and a task. No answers are stored: the grader
 * (./grade.ts) computes every expected answer with the engine, and the worked solution
 * replays the engine's trace.
 */
import type { DatasetName } from "@/datasets/registry";
import type { NamingOptions } from "@/engine/decompose";

export type Level = "easy" | "medium" | "hard";
export type NFTarget = "2NF" | "3NF" | "BCNF" | "4NF";

export interface InlineRelation {
  name: string;
  attrs: string[];
  /** FD text, e.g. "A -> B; B -> C". */
  fds: string;
  /** MVD text, e.g. "A ->> B". */
  mvds?: string;
}

export interface Part {
  name: string;
  attrs: string[];
}

export type Task =
  | { kind: "closure"; x: string[] }
  | { kind: "keys" }
  | { kind: "superkey"; x: string[] }
  | { kind: "implies"; fd: string }
  | { kind: "classify"; fd: string }
  | { kind: "nf" }
  | { kind: "cover" }
  | { kind: "decompose"; target: NFTarget }
  | { kind: "lossless"; parts: Part[] }
  | { kind: "preserving"; parts: Part[] };

export type TaskKind = Task["kind"];

export interface Challenge {
  id: string;
  title: string;
  level: Level;
  /** The module that teaches what the challenge needs. */
  module: number;
  /** "store" = QuantixKart; "elsewhere" = practice schemas. */
  place: "store" | "elsewhere";
  /** The scenario, in plain English. */
  prompt: string;
  source: { dataset: DatasetName } | { relation: InlineRelation };
  task: Task;
  /** Table names for the worked solution (course datasets use their detector preset's). */
  naming?: NamingOptions;
}

export const kindLabel: Record<TaskKind, string> = {
  closure: "Closure",
  keys: "Candidate keys",
  superkey: "Superkey?",
  implies: "Implied?",
  classify: "Classify a dependency",
  nf: "Normal form",
  cover: "Minimal cover",
  decompose: "Decompose",
  lossless: "Lossless?",
  preserving: "Preserves rules?",
};

const inventory: InlineRelation = {
  name: "Inventory",
  attrs: ["ProductID", "WarehouseID", "WarehouseCity", "StockQty"],
  fds: "ProductID, WarehouseID -> StockQty; WarehouseID -> WarehouseCity",
};
const couponUses: InlineRelation = {
  name: "CouponUses",
  attrs: ["CustomerID", "CustomerEmail", "CustomerName", "CouponCode", "UsedOn"],
  fds: "CustomerID -> CustomerEmail, CustomerName; CustomerEmail -> CustomerID; CustomerID, CouponCode -> UsedOn",
};
const deliverySlots: InlineRelation = {
  name: "DeliverySlots",
  attrs: ["Pincode", "SlotDate", "CourierID", "Driver"],
  fds: "Pincode, SlotDate -> CourierID, Driver; Driver -> CourierID",
};
const sellerListings: InlineRelation = {
  name: "SellerListings",
  attrs: ["SellerID", "SellerName", "ProductID", "ProductName", "Price", "Stock"],
  fds: "SellerID -> SellerName; ProductID -> ProductName; SellerID, ProductID -> Price, Stock",
};
const productTags: InlineRelation = {
  name: "ProductListing",
  attrs: ["ProductID", "Tag", "Image"],
  fds: "",
  mvds: "ProductID ->> Tag",
};

export const challenges: Challenge[] = [
  // ---- Module 2: dependencies --------------------------------------------------------
  {
    id: "classify-product-name",
    title: "What kind of dependency? (ProductID)",
    level: "easy",
    module: 2,
    place: "store",
    prompt:
      "In the 1NF orders sheet, the key is {OrderID, ProductID}. Classify ProductID → ProductName.",
    source: { dataset: "orders1NF" },
    task: { kind: "classify", fd: "ProductID -> ProductName" },
  },
  {
    id: "classify-customer-city",
    title: "What kind of dependency? (CustomerID)",
    level: "easy",
    module: 2,
    place: "store",
    prompt: "Still on the 1NF orders sheet: classify CustomerID → CustomerCity.",
    source: { dataset: "orders1NF" },
    task: { kind: "classify", fd: "CustomerID -> CustomerCity" },
  },
  {
    id: "classify-qty",
    title: "What kind of dependency? (Qty)",
    level: "easy",
    module: 2,
    place: "store",
    prompt: "On the 1NF orders sheet: classify OrderID, ProductID → Qty.",
    source: { dataset: "orders1NF" },
    task: { kind: "classify", fd: "OrderID, ProductID -> Qty" },
  },
  {
    id: "classify-account-manager",
    title: "What kind of dependency? (AccountManager)",
    level: "medium",
    module: 8,
    place: "store",
    prompt:
      "Each B2B customer has one account manager per category, and each manager handles one category. Classify AccountManager → Category.",
    source: { dataset: "accountManagers" },
    task: { kind: "classify", fd: "AccountManager -> Category" },
  },
  {
    id: "classify-hospital",
    title: "What kind of dependency? (hospital)",
    level: "medium",
    module: 2,
    place: "elsewhere",
    prompt: "In the hospital visits sheet, classify DoctorID → Speciality.",
    source: { dataset: "hospital" },
    task: { kind: "classify", fd: "DoctorID -> Speciality" },
  },

  // ---- Module 3: closure, implication, minimal cover ---------------------------------
  {
    id: "closure-order",
    title: "Everything an order decides",
    level: "easy",
    module: 3,
    place: "store",
    prompt: "On the 1NF orders sheet, which columns are in {OrderID}⁺?",
    source: { dataset: "orders1NF" },
    task: { kind: "closure", x: ["OrderID"] },
  },
  {
    id: "closure-customer",
    title: "Everything a customer decides",
    level: "easy",
    module: 3,
    place: "store",
    prompt: "On the 1NF orders sheet, which columns are in {CustomerID}⁺?",
    source: { dataset: "orders1NF" },
    task: { kind: "closure", x: ["CustomerID"] },
  },
  {
    id: "closure-shipment",
    title: "Everything a shipment decides",
    level: "medium",
    module: 3,
    place: "store",
    prompt: "In the shipments sheet, which columns are in {ShipmentID}⁺?",
    source: { dataset: "shipments" },
    task: { kind: "closure", x: ["ShipmentID"] },
  },
  {
    id: "closure-capstone-order",
    title: "An order in the full export",
    level: "hard",
    module: 3,
    place: "store",
    prompt:
      "In the capstone's 36-column StoreExport, which columns are in {OrderID}⁺? (Follow the chain through customers, addresses, payments and shipments.)",
    source: { dataset: "storeCapstone" },
    task: { kind: "closure", x: ["OrderID"] },
  },
  {
    id: "closure-abstract",
    title: "Closure in R(A, B, C, D, E)",
    level: "medium",
    module: 3,
    place: "elsewhere",
    prompt: "R(A, B, C, D, E) with A → B, B → C, C, D → E. Which attributes are in {A, D}⁺?",
    source: { dataset: "abstractR" },
    task: { kind: "closure", x: ["A", "D"] },
  },
  {
    id: "implies-order-city",
    title: "Does an order decide the city?",
    level: "easy",
    module: 3,
    place: "store",
    prompt: "On the 1NF orders sheet, does OrderID → CustomerCity follow from the store's rules?",
    source: { dataset: "orders1NF" },
    task: { kind: "implies", fd: "OrderID -> CustomerCity" },
  },
  {
    id: "implies-customer-order",
    title: "Does a customer decide the order?",
    level: "easy",
    module: 3,
    place: "store",
    prompt: "On the 1NF orders sheet, does CustomerID → OrderID follow from the store's rules?",
    source: { dataset: "orders1NF" },
    task: { kind: "implies", fd: "CustomerID -> OrderID" },
  },
  {
    id: "implies-address-state",
    title: "From address to state",
    level: "medium",
    module: 3,
    place: "store",
    prompt: "In the capstone's StoreExport, does AddressID → State follow from the rules?",
    source: { dataset: "storeCapstone" },
    task: { kind: "implies", fd: "AddressID -> State" },
  },
  {
    id: "implies-line-supplier",
    title: "From an order line to its supplier's city",
    level: "hard",
    module: 3,
    place: "store",
    prompt:
      "In StoreExport, does OrderID, ProductID → SupplierCity, WarehouseCity, Rating follow from the rules?",
    source: { dataset: "storeCapstone" },
    task: { kind: "implies", fd: "OrderID, ProductID -> SupplierCity, WarehouseCity, Rating" },
  },
  {
    id: "cover-order-city",
    title: "Tidy the order rules",
    level: "medium",
    module: 3,
    place: "store",
    prompt:
      "A colleague wrote these rules for orders. Write a minimal cover: one column on each right side, no extra left-side columns, no redundant rules.",
    source: {
      relation: {
        name: "Orders",
        attrs: ["OrderID", "CustomerID", "CustomerCity"],
        fds: "OrderID -> CustomerID; CustomerID -> CustomerCity; OrderID -> CustomerID, CustomerCity",
      },
    },
    task: { kind: "cover" },
  },
  {
    id: "cover-product-price",
    title: "Tidy the product rules",
    level: "hard",
    module: 3,
    place: "store",
    prompt:
      "These product rules have an extra left-side column and a redundant rule. Write a minimal cover.",
    source: {
      relation: {
        name: "Products",
        attrs: ["ProductID", "Category", "UnitPrice", "CategoryManager"],
        fds: "ProductID, Category -> UnitPrice; ProductID -> Category; Category -> CategoryManager; ProductID -> CategoryManager",
      },
    },
    task: { kind: "cover" },
  },
  {
    id: "cover-hospital",
    title: "Tidy the hospital rules",
    level: "medium",
    module: 3,
    place: "elsewhere",
    prompt: "Write a minimal cover of the hospital visits rules.",
    source: { dataset: "hospital" },
    task: { kind: "cover" },
  },

  // ---- Module 4: keys -----------------------------------------------------------------
  {
    id: "superkey-order-line",
    title: "Is it a superkey? (order line + Qty)",
    level: "easy",
    module: 4,
    place: "store",
    prompt: "On the 1NF orders sheet, is {OrderID, ProductID, Qty} a superkey?",
    source: { dataset: "orders1NF" },
    task: { kind: "superkey", x: ["OrderID", "ProductID", "Qty"] },
  },
  {
    id: "superkey-order-customer",
    title: "Is it a superkey? (order + customer)",
    level: "easy",
    module: 4,
    place: "store",
    prompt: "On the 1NF orders sheet, is {OrderID, CustomerID} a superkey?",
    source: { dataset: "orders1NF" },
    task: { kind: "superkey", x: ["OrderID", "CustomerID"] },
  },
  {
    id: "keys-orders",
    title: "Keys of the orders sheet",
    level: "easy",
    module: 4,
    place: "store",
    prompt: "Find every candidate key of the 1NF orders sheet.",
    source: { dataset: "orders1NF" },
    task: { kind: "keys" },
  },
  {
    id: "keys-reviews",
    title: "Keys of Reviews",
    level: "easy",
    module: 4,
    place: "store",
    prompt:
      "Each review has an ID, and a customer reviews a product at most once. Find every candidate key of Reviews.",
    source: { dataset: "reviews" },
    task: { kind: "keys" },
  },
  {
    id: "keys-customers",
    title: "Keys of Customers",
    level: "medium",
    module: 4,
    place: "store",
    prompt:
      "Every customer's email and phone are unique to them. Find every candidate key of the Customers table.",
    source: { dataset: "customers" },
    task: { kind: "keys" },
  },
  {
    id: "keys-account-managers",
    title: "Keys of the account managers table",
    level: "medium",
    module: 4,
    place: "store",
    prompt: "Find every candidate key of AccountManagers(CustomerID, Category, AccountManager).",
    source: { dataset: "accountManagers" },
    task: { kind: "keys" },
  },
  {
    id: "keys-shipments",
    title: "Keys of the shipments sheet",
    level: "easy",
    module: 4,
    place: "store",
    prompt: "Find every candidate key of the shipments sheet.",
    source: { dataset: "shipments" },
    task: { kind: "keys" },
  },
  {
    id: "keys-coupon-uses",
    title: "Keys when email identifies a customer",
    level: "hard",
    module: 4,
    place: "store",
    prompt:
      "CouponUses records when a customer used a coupon. A customer's email identifies them, and a customer uses each coupon at most once. Find every candidate key.",
    source: { relation: couponUses },
    task: { kind: "keys" },
  },
  {
    id: "keys-delivery-slots",
    title: "Keys of delivery slots",
    level: "hard",
    module: 4,
    place: "store",
    prompt:
      "Each pincode gets one courier and one driver per day, and each driver works for one courier. Find every candidate key of DeliverySlots.",
    source: { relation: deliverySlots },
    task: { kind: "keys" },
  },
  {
    id: "keys-capstone",
    title: "The key of the full export",
    level: "hard",
    module: 4,
    place: "store",
    prompt:
      "Find every candidate key of the capstone's StoreExport (use the must / never shortcut).",
    source: { dataset: "storeCapstone" },
    task: { kind: "keys" },
  },
  {
    id: "keys-flights",
    title: "Keys of flight bookings",
    level: "hard",
    module: 4,
    place: "elsewhere",
    prompt:
      "A seat on a flight on a date has one passenger, and a passenger has one seat per flight and date. Find every candidate key.",
    source: { dataset: "flightBookings" },
    task: { kind: "keys" },
  },

  // ---- Modules 5–8 and 10: normal forms ----------------------------------------------
  {
    id: "nf-orders-sheet",
    title: "The original orders export",
    level: "easy",
    module: 5,
    place: "store",
    prompt:
      "The store's original export lists all of an order's products in one cell. What is its highest normal form?",
    source: { dataset: "ordersSheet" },
    task: { kind: "nf" },
  },
  {
    id: "nf-orders-1nf",
    title: "The 1NF orders sheet",
    level: "easy",
    module: 6,
    place: "store",
    prompt: "What is the highest normal form of the 1NF orders sheet?",
    source: { dataset: "orders1NF" },
    task: { kind: "nf" },
  },
  {
    id: "nf-inventory",
    title: "Stock with warehouse cities",
    level: "medium",
    module: 6,
    place: "store",
    prompt:
      "Inventory(ProductID, WarehouseID, WarehouseCity, StockQty): stock is per product per warehouse, and each warehouse is in one city. Highest normal form?",
    source: { relation: inventory },
    task: { kind: "nf" },
  },
  {
    id: "nf-shipments",
    title: "The shipments sheet",
    level: "medium",
    module: 7,
    place: "store",
    prompt: "What is the highest normal form of the shipments sheet?",
    source: { dataset: "shipments" },
    task: { kind: "nf" },
  },
  {
    id: "nf-account-managers",
    title: "Account managers",
    level: "medium",
    module: 8,
    place: "store",
    prompt: "What is the highest normal form of AccountManagers?",
    source: { dataset: "accountManagers" },
    task: { kind: "nf" },
  },
  {
    id: "nf-reviews",
    title: "Reviews",
    level: "easy",
    module: 8,
    place: "store",
    prompt: "What is the highest normal form of Reviews (up to BCNF)?",
    source: { dataset: "reviews" },
    task: { kind: "nf" },
  },
  {
    id: "nf-delivery-slots",
    title: "Delivery slots",
    level: "hard",
    module: 8,
    place: "store",
    prompt:
      "DeliverySlots: each pincode gets one courier and driver per day; each driver works for one courier. Highest normal form?",
    source: { relation: deliverySlots },
    task: { kind: "nf" },
  },
  {
    id: "nf-product-variants",
    title: "Colours and sizes",
    level: "hard",
    module: 10,
    place: "store",
    prompt:
      "ProductVariants(ProductID, Color, Size): every colour of a product comes in every size. Highest normal form (up to 5NF)?",
    source: { dataset: "productVariants" },
    task: { kind: "nf" },
  },
  {
    id: "nf-supply-chain",
    title: "Supplier, product, warehouse",
    level: "hard",
    module: 10,
    place: "store",
    prompt:
      "SupplyChain(Supplier, Product, Warehouse) with the join dependency from lesson 10.3. Highest normal form (up to 5NF)?",
    source: { dataset: "supplyChain" },
    task: { kind: "nf" },
  },
  {
    id: "nf-student-courses",
    title: "Student courses",
    level: "medium",
    module: 6,
    place: "elsewhere",
    prompt: "What is the highest normal form of StudentCourses?",
    source: { dataset: "studentCourses" },
    task: { kind: "nf" },
  },

  // ---- Modules 6–8 and 10: decompose -------------------------------------------------
  {
    id: "decompose-orders-2nf",
    title: "Orders to 2NF",
    level: "medium",
    module: 6,
    place: "store",
    prompt: "Split the 1NF orders sheet into tables that are all in 2NF, without losing rows.",
    source: { dataset: "orders1NF" },
    task: { kind: "decompose", target: "2NF" },
  },
  {
    id: "decompose-orders-3nf",
    title: "Orders to 3NF",
    level: "medium",
    module: 7,
    place: "store",
    prompt:
      "Split the 1NF orders sheet into 3NF tables. The split must be lossless and keep every rule.",
    source: { dataset: "orders1NF" },
    task: { kind: "decompose", target: "3NF" },
  },
  {
    id: "decompose-inventory",
    title: "Inventory to BCNF",
    level: "easy",
    module: 8,
    place: "store",
    prompt: "Split Inventory(ProductID, WarehouseID, WarehouseCity, StockQty) into BCNF tables.",
    source: { relation: inventory },
    task: { kind: "decompose", target: "BCNF" },
  },
  {
    id: "decompose-shipments",
    title: "Shipments to 3NF",
    level: "medium",
    module: 7,
    place: "store",
    prompt: "Split the shipments sheet into 3NF tables, lossless and keeping every rule.",
    source: { dataset: "shipments" },
    task: { kind: "decompose", target: "3NF" },
  },
  {
    id: "decompose-sellers",
    title: "Marketplace listings to 3NF",
    level: "medium",
    module: 7,
    place: "store",
    prompt:
      "QuantixKart starts a marketplace: SellerListings(SellerID, SellerName, ProductID, ProductName, Price, Stock). Split it into 3NF tables.",
    source: { relation: sellerListings },
    task: { kind: "decompose", target: "3NF" },
  },
  {
    id: "decompose-account-managers",
    title: "Account managers to BCNF",
    level: "hard",
    module: 8,
    place: "store",
    prompt: "Split AccountManagers into BCNF tables (lossless). Which rule do you lose?",
    source: { dataset: "accountManagers" },
    task: { kind: "decompose", target: "BCNF" },
  },
  {
    id: "decompose-variants",
    title: "Colours and sizes to 4NF",
    level: "hard",
    module: 10,
    place: "store",
    prompt: "Split ProductVariants into 4NF tables.",
    source: { dataset: "productVariants" },
    task: { kind: "decompose", target: "4NF" },
  },
  {
    id: "decompose-tags",
    title: "Product tags to 4NF",
    level: "hard",
    module: 10,
    place: "store",
    prompt:
      "ProductListing(ProductID, Tag, Image): a product's tags are independent of its images. Split it into 4NF tables.",
    source: { relation: productTags },
    task: { kind: "decompose", target: "4NF" },
    naming: { names: { "ProductID, Tag": "ProductTags" }, remainderName: "ProductImages" },
  },
  {
    id: "decompose-college",
    title: "College to 3NF",
    level: "medium",
    module: 7,
    place: "elsewhere",
    prompt: "Split College(StudentID, StudentName, DeptID, DeptName, DeptHead) into 3NF tables.",
    source: { dataset: "college" },
    task: { kind: "decompose", target: "3NF" },
  },
  {
    id: "decompose-teaching",
    title: "Teaching to BCNF",
    level: "hard",
    module: 8,
    place: "elsewhere",
    prompt: "Split Teaching(Student, Course, Instructor) into BCNF tables.",
    source: { dataset: "teaching" },
    task: { kind: "decompose", target: "BCNF" },
  },

  // ---- Module 9: lossless and preserving ---------------------------------------------
  {
    id: "lossless-city-split",
    title: "Splitting on the city",
    level: "easy",
    module: 9,
    place: "store",
    prompt:
      "The February orders sheet is split into OrderCities(OrderID, OrderDate, CustomerCity) and CityCustomers(CustomerCity, CustomerID, CustomerName, ProductID, Qty). Is the split lossless?",
    source: { dataset: "febOrders" },
    task: {
      kind: "lossless",
      parts: [
        { name: "OrderCities", attrs: ["OrderID", "OrderDate", "CustomerCity"] },
        {
          name: "CityCustomers",
          attrs: ["CustomerCity", "CustomerID", "CustomerName", "ProductID", "Qty"],
        },
      ],
    },
  },
  {
    id: "lossless-customers-split",
    title: "Splitting off customers",
    level: "easy",
    module: 9,
    place: "store",
    prompt:
      "The February orders sheet is split into Customers(CustomerID, CustomerName, CustomerCity) and OrderLines(OrderID, OrderDate, CustomerID, ProductID, Qty). Is the split lossless?",
    source: { dataset: "febOrders" },
    task: {
      kind: "lossless",
      parts: [
        { name: "Customers", attrs: ["CustomerID", "CustomerName", "CustomerCity"] },
        { name: "OrderLines", attrs: ["OrderID", "OrderDate", "CustomerID", "ProductID", "Qty"] },
      ],
    },
  },
  {
    id: "lossless-three-way",
    title: "A three-way split of orders",
    level: "medium",
    module: 9,
    place: "store",
    prompt:
      "The 1NF orders sheet is split into Orders(OrderID, OrderDate, CustomerID, CustomerName, CustomerCity), Products(ProductID, ProductName, Category, UnitPrice) and Lines(OrderID, Qty). Is it lossless?",
    source: { dataset: "orders1NF" },
    task: {
      kind: "lossless",
      parts: [
        {
          name: "Orders",
          attrs: ["OrderID", "OrderDate", "CustomerID", "CustomerName", "CustomerCity"],
        },
        { name: "Products", attrs: ["ProductID", "ProductName", "Category", "UnitPrice"] },
        { name: "Lines", attrs: ["OrderID", "Qty"] },
      ],
    },
  },
  {
    id: "lossless-variants",
    title: "Colours and sizes, split",
    level: "medium",
    module: 10,
    place: "store",
    prompt:
      "ProductVariants is split into ProductColors(ProductID, Color) and ProductSizes(ProductID, Size). Is it lossless?",
    source: { dataset: "productVariants" },
    task: {
      kind: "lossless",
      parts: [
        { name: "ProductColors", attrs: ["ProductID", "Color"] },
        { name: "ProductSizes", attrs: ["ProductID", "Size"] },
      ],
    },
  },
  {
    id: "lossless-employees",
    title: "Employees and projects",
    level: "medium",
    module: 9,
    place: "elsewhere",
    prompt:
      "EmployeeProjects is split into WhoWorks(EmpID, EmpName, ProjName) and ProjectHours(ProjID, ProjName, Hours). Is it lossless?",
    source: { dataset: "employeeProject" },
    task: {
      kind: "lossless",
      parts: [
        { name: "WhoWorks", attrs: ["EmpID", "EmpName", "ProjName"] },
        { name: "ProjectHours", attrs: ["ProjID", "ProjName", "Hours"] },
      ],
    },
  },
  {
    id: "preserving-account-managers",
    title: "Does the BCNF split keep every rule?",
    level: "medium",
    module: 9,
    place: "store",
    prompt:
      "AccountManagers is split into ManagerCategory(AccountManager, Category) and CustomerManager(CustomerID, AccountManager). Does it preserve every rule?",
    source: { dataset: "accountManagers" },
    task: {
      kind: "preserving",
      parts: [
        { name: "ManagerCategory", attrs: ["AccountManager", "Category"] },
        { name: "CustomerManager", attrs: ["CustomerID", "AccountManager"] },
      ],
    },
  },
  {
    id: "preserving-shipments",
    title: "Does the shipments split keep every rule?",
    level: "easy",
    module: 9,
    place: "store",
    prompt:
      "Shipments is split into Shipments(ShipmentID, OrderID, CourierID, Pincode, ShippedDate), Couriers(CourierID, CourierName, CourierPhone) and Pincodes(Pincode, City, State). Does it preserve every rule?",
    source: { dataset: "shipments" },
    task: {
      kind: "preserving",
      parts: [
        {
          name: "Shipments",
          attrs: ["ShipmentID", "OrderID", "CourierID", "Pincode", "ShippedDate"],
        },
        { name: "Couriers", attrs: ["CourierID", "CourierName", "CourierPhone"] },
        { name: "Pincodes", attrs: ["Pincode", "City", "State"] },
      ],
    },
  },
  {
    id: "preserving-delivery-slots",
    title: "Delivery slots, split by driver",
    level: "hard",
    module: 9,
    place: "store",
    prompt:
      "DeliverySlots is split into Drivers(Driver, CourierID) and Slots(Pincode, SlotDate, Driver). Does it preserve every rule?",
    source: { relation: deliverySlots },
    task: {
      kind: "preserving",
      parts: [
        { name: "Drivers", attrs: ["Driver", "CourierID"] },
        { name: "Slots", attrs: ["Pincode", "SlotDate", "Driver"] },
      ],
    },
  },
  {
    id: "preserving-orders-lines",
    title: "Customers through orders",
    level: "hard",
    module: 9,
    place: "store",
    prompt:
      "Orders(OrderID, CustomerID, CustomerCity) with OrderID → CustomerID and CustomerID → CustomerCity is split into (OrderID, CustomerID) and (OrderID, CustomerCity). Does it preserve every rule?",
    source: {
      relation: {
        name: "Orders",
        attrs: ["OrderID", "CustomerID", "CustomerCity"],
        fds: "OrderID -> CustomerID; CustomerID -> CustomerCity",
      },
    },
    task: {
      kind: "preserving",
      parts: [
        { name: "OrderCustomer", attrs: ["OrderID", "CustomerID"] },
        { name: "OrderCity", attrs: ["OrderID", "CustomerCity"] },
      ],
    },
  },
];

export const challengeById = new Map(challenges.map((c) => [c.id, c]));
