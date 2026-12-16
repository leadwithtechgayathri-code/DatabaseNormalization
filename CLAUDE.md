@AGENTS.md

# Normalization Lab — Development Spec for Claude Code

> This file is the single source of truth for this project. Read it fully before writing any code, and re-read the relevant section before starting each phase.

---

## 0. Project summary

**Normalization Lab** is a standalone, free web app that teaches **Database Normalization from scratch** through animation, interaction and guided practice.

- **Audience:** complete beginners (no database knowledge), students, freshers, working developers revising concepts.
- **Promise:** a learner who finishes the course can look at any table, find its keys and dependencies, name its anomalies, identify its normal form, and normalize it to BCNF (and understand 4NF/5NF and denormalization), explaining every step.
- **Author:** Gayathridevi M — shown top-right on every page, linked to LinkedIn.
- **Hosting:** Vercel. Own GitHub repo and own Vercel project (standalone, not part of any other site).
- **No login, no backend, no database server.** Everything runs in the browser. Progress is saved in `localStorage`.

---

## 1. Non-negotiable quality standards

Every feature, lesson and component must satisfy all three. If something conflicts with these, these win.

### 1.1 From scratch

- Assume the learner knows **nothing** about databases. Module 0 starts with "What is a table?".
- Introduce a term **only when it is needed**, and the first time it appears: plain-English sentence first → then the formal definition → then a tiny example.
- Every lesson starts with a **"You'll need"** box linking to the earlier concepts it relies on.
- Never use a term before it is taught. Keep a glossary and link each term's first use in a lesson to it.

### 1.2 Detailed and well explained

Every concept is taught in **four layers**, in this order:

1. **Intuition** — a short story/analogy using the running e-commerce example.
2. **Visual** — an animation driven by the step player.
3. **Formal** — notation and the precise definition/rule.
4. **Practice** — an interactive playground + graded challenge.

Also:

- Every animation step shows a **one-line reason** ("B → C is a _partial_ dependency because B is only part of the key {A, B}.").
- Every lesson ends with: **Summary card**, **Common mistakes**, **In industry** note, **Check yourself** quiz (3–5 questions with explanations for every option).
- **One storyline: the whole course is driven by a single e-commerce store, "QuantixKart"** (see §8). Every concept — anomalies, keys, dependencies, every normal form, decomposition, denormalization and the capstone — is taught on the store's data, so learners watch one business's database grow from a messy sheet to a clean design.
- Worked examples go from easy → tricky within the store (orders → products → customers → suppliers → shipments → payments → reviews).
- Each **module** ends with one short **"Try it elsewhere"** exercise on a non-e-commerce schema (students, hospital, library…) to prove the learner can transfer the idea. These are practice only — never the main teaching example.

### 1.3 Good, clear UI

- **Guided flow:** one idea per screen, Next/Back, lesson progress bar, "You are here" on the normal-form ladder.
- **60-30-10 colour rule** (see §6), fixed semantic colours, generous whitespace, readable type.
- **Accessibility:** WCAG 2.1 AA contrast; colour is never the only signal (always icon + label); full keyboard support; visible focus rings; `prefers-reduced-motion` respected plus a manual "Reduce motion" toggle; ARIA live region announces each animation step.
- **Responsive:** works from 360px phones to wide desktops. Tables scroll horizontally on small screens; never break layout.
- Light and dark themes.

---

## 2. Tech stack

| Concern             | Choice                                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| Framework           | **Next.js (App Router) + TypeScript (strict)** — static export where possible                        |
| Styling             | **Tailwind CSS** with design tokens as CSS variables                                                 |
| Animation           | **Framer Motion** (layout animations for rows/columns splitting and moving)                          |
| Dependency diagrams | **React Flow** (`@xyflow/react`)                                                                     |
| Lesson content      | **MDX** with custom components                                                                       |
| State               | **Zustand** (+ `persist` to localStorage, wrapped in try/catch)                                      |
| In-browser SQL      | **sql.js** (SQLite WASM), lazy-loaded only on pages that need it                                     |
| Icons               | `lucide-react`                                                                                       |
| Testing             | **Vitest** (engine + components), **Playwright** (key flows, a11y smoke with `@axe-core/playwright`) |
| Lint/format         | ESLint + Prettier                                                                                    |
| Deploy              | Vercel                                                                                               |

No analytics, no trackers, no auth, no external APIs.

---

## 3. Repository structure

```
/app
  layout.tsx                 → <SiteHeader/>, theme provider, footer
  page.tsx                   → landing page
  learn/page.tsx             → course map (all modules)
  learn/[module]/[lesson]/page.tsx
  playground/page.tsx        → free sandbox (all tools)
  challenges/page.tsx        → challenge bank
  glossary/page.tsx
/config/site.ts              → site name, author, LinkedIn URL
/engine                      → PURE TypeScript, no React imports
  types.ts
  parse.ts                   → parse "A,B -> C" text into FDs
  closure.ts
  keys.ts
  minimalCover.ts
  normalForms.ts
  decompose.ts               → 2NF, 3NF synthesis, BCNF
  chase.ts                   → lossless-join test
  preservation.ts            → dependency preservation
  mvd.ts                     → 4NF helpers
  anomalies.ts               → anomaly detection on sample rows
  __tests__/*.test.ts
/components
  layout/SiteHeader.tsx, Footer.tsx, ThemeToggle.tsx, MotionToggle.tsx
  lesson/LessonShell.tsx, YouWillNeed.tsx, SummaryCard.tsx, CommonMistakes.tsx,
         InIndustry.tsx, Quiz.tsx, TermLink.tsx, NFLadder.tsx, TryItElsewhere.tsx,
         StoreMap.tsx
  viz/StepPlayer.tsx, AnimatedTable.tsx, FDGraph.tsx, FDArrowBuilder.tsx,
      ClosureStepper.tsx, KeyFinder.tsx, NFDetector.tsx, DecompositionView.tsx,
      ChaseTableau.tsx, AnomalySimulator.tsx, DependencyDetective.tsx, SQLConsole.tsx
/content/lessons/<module>/<lesson>.mdx
/content/glossary.json
/datasets/store/*.ts         → QuantixKart e-commerce datasets (main teaching data)
/datasets/elsewhere/*.ts     → students, hospital, library, etc. ("Try it elsewhere" only)
/store/progress.ts
/styles/tokens.css
```

---

## 4. Header (required on every page)

```ts
// config/site.ts
export const site = {
  name: "Normalization Lab",
  tagline: "Learn database normalization from scratch",
  author: "Gayathridevi M",
  linkedin: "https://www.linkedin.com/in/gayathridevi-manojkumar",
};
```

`<SiteHeader />` is rendered once in `app/layout.tsx`:

- **Left:** logo + site name (links to `/`), then nav: Learn · Playground · Challenges · Glossary.
- **Right (top-right corner):** **"Gayathridevi M"** with a LinkedIn icon, linking to `site.linkedin`, `target="_blank" rel="noopener noreferrer"`, `aria-label="Gayathridevi M on LinkedIn (opens in new tab)"`. Then theme toggle and reduce-motion toggle.
- **Mobile (<640px):** nav collapses into a menu button; the author link stays visible top-right as icon + "Gayathridevi M".
- Sticky, 64px high, subtle bottom border.

Never hard-code the name or URL anywhere else — always read from `config/site.ts`.

---

## 5. The normalization engine (build first, test thoroughly)

The engine is **pure TypeScript with no UI code**. Every algorithm returns both its **result** and a **step trace**. Animations only replay traces, so what learners see is always correct.

### 5.1 Core types

```ts
export type Attr = string;
export interface FD {
  lhs: Attr[];
  rhs: Attr[];
  id?: string;
}
export interface MVD {
  lhs: Attr[];
  rhs: Attr[];
  id?: string;
}
export interface Relation {
  name: string;
  attrs: Attr[];
  fds: FD[];
  mvds?: MVD[];
  rows?: Record<Attr, string | number | null>[];
}

export type StepKind =
  | "info"
  | "apply-fd"
  | "add-attr"
  | "no-change"
  | "found-key"
  | "violation"
  | "split"
  | "create-relation"
  | "merge"
  | "chase-equate"
  | "chase-done"
  | "anomaly";

export interface Step {
  id: string;
  kind: StepKind;
  title: string; // short, e.g. "Apply B → C"
  reason: string; // plain-English explanation shown to the learner
  highlight?: {
    attrs?: Attr[];
    fds?: string[]; // FD ids
    rows?: number[];
    relations?: string[];
    tone?: "key" | "fk" | "partial" | "transitive" | "violation" | "fixed" | "info";
  };
  snapshot?: unknown; // state after this step (e.g. current closure set, current relations)
}

export interface Traced<T> {
  result: T;
  steps: Step[];
}
```

### 5.2 Functions (each with full unit tests)

| Function                                     | Purpose                                                                                                                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parseFDs(text)`                             | Parse `"A,B -> C; C -> D"` (accept `->`, `→`, commas or spaces). Friendly error messages with position.                                                                |
| `closure(attrs, fds)`                        | X⁺ by repeated application; step per FD application or "no change" pass.                                                                                               |
| `isSuperkey`, `candidateKeys(rel)`           | All candidate keys. Optimise using attributes that never appear on any RHS (must be in every key) and those only on RHS (never in a key). Trace explains each pruning. |
| `primeAttributes(rel)`                       | Attributes in any candidate key.                                                                                                                                       |
| `implies(fds, fd)`, `equivalent(F, G)`       | Via closure.                                                                                                                                                           |
| `minimalCover(fds)`                          | 1) singleton RHS, 2) remove extraneous LHS attrs, 3) remove redundant FDs. Step for each removal with reason.                                                          |
| `projectFDs(fds, attrs)`                     | FDs that hold on a sub-schema (via closure of subsets; cap size, document it).                                                                                         |
| `classifyFD(fd, rel)`                        | trivial / full / partial / transitive / non-key-determinant.                                                                                                           |
| `checkNF(rel)`                               | Returns highest NF reached (1NF, 2NF, 3NF, BCNF, 4NF) and **every violation with the FD and a plain-English reason**.                                                  |
| `check1NF(rows)`                             | Detect non-atomic cells (lists like `"Pen, Notebook"`) and repeating groups (`Phone1, Phone2`).                                                                        |
| `to1NF(rel)`                                 | Flatten multi-valued cells into rows, with trace.                                                                                                                      |
| `decompose2NF(rel)`                          | Remove partial dependencies.                                                                                                                                           |
| `synthesize3NF(rel)`                         | Standard 3NF synthesis from minimal cover (+ add key relation if needed, remove subsumed schemas). Lossless and dependency preserving.                                 |
| `decomposeBCNF(rel)`                         | Repeated split on a violating FD X → Y into (X ∪ Y) and (R − Y + X). Trace explains each split and reports any dependencies lost.                                      |
| `chase(rel, decomposition)`                  | Lossless-join tableau test; step per symbol equated.                                                                                                                   |
| `isDependencyPreserving(rel, decomposition)` | Using the standard closure-based test; returns lost FDs.                                                                                                               |
| `check4NF(rel)` / `decompose4NF(rel)`        | Using declared MVDs.                                                                                                                                                   |
| `detectAnomalies(rel, rows)`                 | Returns insertion, update and deletion anomaly examples tied to specific rows/FDs, plus redundancy counts.                                                             |

### 5.3 Engine test requirements

- Every function has tests with textbook examples and edge cases (empty FD set, single attribute, all attributes as key, cyclic FDs, duplicate FDs, FDs with attributes not in the relation → validation error).
- Golden tests for every dataset in `/datasets`: expected keys, NF, and decomposition.
- `npm test` must pass before any UI that uses a function is built.

---

## 6. Visual design system

### 6.1 60-30-10 colour

| Share | Role                                 | Light                        | Dark                 |
| ----- | ------------------------------------ | ---------------------------- | -------------------- |
| 60%   | Background / neutral                 | `#F8FAFC`                    | `#0B1120`            |
| 30%   | Surfaces, cards, tables              | `#FFFFFF`, `#EEF2F7` borders | `#111827`, `#1F2937` |
| 10%   | Accent (buttons, active step, links) | Indigo `#4F46E5`             | `#818CF8`            |

### 6.2 Semantic colours (fixed meaning everywhere — always with icon + text label)

| Meaning               | Colour           | Icon                   | Label        |
| --------------------- | ---------------- | ---------------------- | ------------ |
| Primary key           | Amber `#D97706`  | key                    | "PK"         |
| Foreign key           | Blue `#2563EB`   | link                   | "FK"         |
| Partial dependency    | Orange `#EA580C` | split                  | "Partial"    |
| Transitive dependency | Purple `#7C3AED` | arrow-right-left chain | "Transitive" |
| Violation / anomaly   | Red `#DC2626`    | alert-triangle         | "Violation"  |
| Fixed / satisfied     | Green `#16A34A`  | check-circle           | "Fixed"      |
| Info / current step   | Accent indigo    | info                   | —            |

Verify contrast of each on both themes; adjust shades (not meaning) if needed.

### 6.3 Typography and layout

- Inter (UI) + JetBrains Mono (attributes, FDs, SQL). Body 16–18px, line-height 1.6, max text width ~70ch.
- Lesson layout: left = explanation (≈45%), right = visual/interactive (≈55%); stacks vertically on mobile (text first).
- Notation is always rendered consistently: attributes in mono, FDs as `A, B → C`, sets as `{A, B}`, closure as `{A}⁺`.

### 6.4 Motion

- Durations 250–450ms, ease-out. Rows/columns that split slide into their new table (Framer Motion `layoutId` per cell/column).
- Reduce-motion mode: no movement, only fades/highlights; step player still works.

---

## 7. Reusable interactive components

### 7.1 `StepPlayer` (used by every animation)

- Controls: ⏮ Restart · ◀ Back · ▶/⏸ Play/Pause · Next ▶ · speed (0.5×/1×/1.5×) · step counter "Step 3 of 9".
- Keyboard: ←/→ step, Space play/pause, R restart.
- Shows current step **title + reason** in a caption panel; announces it via `aria-live="polite"`.
- Takes `steps: Step[]` and a render function for the snapshot.

### 7.2 `AnimatedTable`

- Renders a relation with rows; header shows PK/FK badges; cells/columns can be highlighted by tone; supports animated split into multiple tables and animated row flattening (1NF).

### 7.3 `FDGraph` and `FDArrowBuilder`

- Dependency diagram: attributes as nodes, FDs as arrows (multi-attribute LHS grouped with a bracket node). Arrow colour = classification tone.
- Builder: learner drags from LHS attribute(s) to RHS to create FDs; also a text input `A,B -> C` kept in sync. Validates against the relation.

### 7.4 `ClosureStepper`

- Input X and FDs; animates X⁺ growing; each step highlights the FD whose LHS ⊆ current set and the newly added attributes.

### 7.5 `KeyFinder`

- Shows the "must be in key / never in key / maybe" attribute buckets, then tests candidate combinations with closure, marking superkeys vs candidate keys.

### 7.6 `NFDetector`

- Learner enters attributes + FDs (or picks a dataset). Output: NF ladder with the highest level reached, each violation listed with the FD, its type and the reason, and a "Fix it step by step" button that plays the decomposition.

### 7.7 `DecompositionView` and `ChaseTableau`

- Original table splits into new tables; FK lines drawn between them; badges show "Lossless ✓" and "Dependencies preserved ✓/✗ (lost: …)".
- Chase tableau animates equating symbols row by row, ending in "a row of all a's found → lossless".

### 7.8 `AnomalySimulator`

- Three tabs: **Insert**, **Update**, **Delete**, plus a **Redundancy** counter.
- Insert: learner tries to add a new product with no order → blocked with reason (part of PK would be NULL).
- Update: learner edits a price in one row → other copies flash red as inconsistent; message: "3 rows now disagree about the price of P2."
- Delete: learner deletes the only order of a customer → customer's details vanish; message explains the lost fact.
- Same simulator is re-run after each normalization step to show the anomaly is gone (green "Fixed").

### 7.9 `DependencyDetective`

- Learner sees sample rows and guesses FDs. The tool checks against the data and shows **counter-example rows** for wrong guesses. Then a lesson point: data can disprove an FD but never prove it; real FDs come from business rules.

### 7.10 `SQLConsole`

- sql.js, lazy-loaded. Preloaded with the before/after schemas. Buttons: "Show CREATE TABLE", "Run join to rebuild original", "Compare row counts". Shows that the natural join of the decomposed tables equals the original (lossless) — and, in the lossy-decomposition lesson, shows the **spurious rows** it creates.

### 7.11 `Quiz`

- Multiple choice and "select all that apply"; explanation shown for **every** option after answering; retry allowed; result saved to progress.

### 7.12 Lesson parts

`YouWillNeed`, `TermLink` (opens glossary popover), `SummaryCard`, `CommonMistakes`, `InIndustry`, `NFLadder` (1NF → 2NF → 3NF → BCNF → 4NF → 5NF with "You are here"), `TryItElsewhere` (end-of-module transfer exercise).

### 7.13 `StoreMap`

- A small, always-available panel ("QuantixKart database so far") showing the store's current tables and FK links at the learner's point in the course. It grows module by module (one sheet → 1NF sheet → 3 tables → 4 tables → … → full store schema), so learners always see where the current lesson fits in the business.

---

## 8. Datasets — one e-commerce store drives everything

The store is **QuantixKart**, a small online shop. All datasets live in `/datasets/store/`, use realistic Indian-context names, cities (Coimbatore, Chennai, Bengaluru…) and ₹ prices, and include deliberate repetition so anomalies are visible. Every dataset has golden tests (expected keys, FDs, NF, decomposition).

### 8.1 `orders` — running example (Modules 0–7, 9)

Start (un-normalized) columns:
`OrderID, OrderDate, CustomerID, CustomerName, CustomerCity, Products` where `Products` holds a list like `"P1 Pen ×2, P2 Notebook ×1"`.

After 1NF: `OrderID, OrderDate, CustomerID, CustomerName, CustomerCity, ProductID, ProductName, Category, UnitPrice, Qty`

- Key: `{OrderID, ProductID}`
- FDs:
  - `OrderID → OrderDate, CustomerID`
  - `CustomerID → CustomerName, CustomerCity`
  - `ProductID → ProductName, Category, UnitPrice`
  - `OrderID, ProductID → Qty`
- Partial: `OrderID → …`, `ProductID → …` (2NF fix → Orders, Products, OrderItems)
- Transitive: `OrderID → CustomerID → CustomerName, CustomerCity` (3NF fix → Customers)
- Final: `Customers(CustomerID, CustomerName, CustomerCity)`, `Orders(OrderID, OrderDate, CustomerID FK)`, `Products(ProductID, ProductName, Category, UnitPrice)`, `OrderItems(OrderID FK, ProductID FK, Qty)`

Include 10–12 rows: at least one customer with several orders, one product in several orders, one customer with a single order (for the deletion anomaly), and a new product with no orders yet (for the insertion anomaly).

### 8.2 `customerPhones` — 1NF extra (Module 5)

`CustomerID, CustomerName, Phone1, Phone2, Addresses` (repeating groups + list cell) → flattened to `CustomerPhones(CustomerID, Phone)` and `CustomerAddresses(CustomerID, AddressID, …)`.

### 8.3 `shipments` — 3NF synthesis practice (Module 7.3)

`ShipmentID, OrderID, CourierID, CourierName, CourierPhone, Pincode, City, State, ShippedDate`

- FDs: `ShipmentID → OrderID, CourierID, Pincode, ShippedDate`; `CourierID → CourierName, CourierPhone`; `Pincode → City, State`.

### 8.4 `accountManagers` — 3NF but not BCNF (Module 8)

Business rule: each B2B customer gets one account manager **per product category**; each account manager handles **only one category**.
`CustomerID, Category, AccountManager`

- FDs: `CustomerID, Category → AccountManager`; `AccountManager → Category`
- Candidate keys: `{CustomerID, Category}`, `{CustomerID, AccountManager}` → all attributes prime → **in 3NF**.
- `AccountManager → Category` with a non-superkey determinant → **violates BCNF**.
- BCNF decomposition: `ManagerCategory(AccountManager, Category)`, `CustomerManager(CustomerID, AccountManager)` — lossless, but **loses** `CustomerID, Category → AccountManager` (learners see a customer get two managers for one category after an insert, and discuss the trade-off).

### 8.5 `lossySplit` — lossy vs lossless (Module 9)

Bad split of the 1NF orders sheet on `CustomerCity`: `R1(OrderID, OrderDate, CustomerCity)`, `R2(CustomerCity, CustomerID, CustomerName, ProductID, Qty)`. Joining creates **fake orders** (spurious rows) for customers in the same city. Contrast with the correct 3NF split, which joins back exactly.

### 8.6 `productVariants` — multivalued dependencies / 4NF (Module 10)

Business rule: a product's available colours and sizes are independent of each other.
`ProductID, Color, Size`

- MVDs: `ProductID →→ Color`, `ProductID →→ Size`. Key = all three attributes → in BCNF, but **not 4NF**.
- Show the redundancy: adding one new colour means adding a row for every size.
- 4NF decomposition: `ProductColors(ProductID, Color)`, `ProductSizes(ProductID, Size)`.

### 8.7 `supplyChain` — join dependency / 5NF (Module 10)

Business rule: if a supplier supplies a product, the supplier serves a warehouse, and that warehouse stocks the product, then the supplier ships that product to that warehouse.
`Supplier, Product, Warehouse` → join dependency `*(SupplierProduct, ProductWarehouse, SupplierWarehouse)` → 5NF decomposition into those three tables. Show that any **two** of them joined give spurious rows, but all **three** give back the original exactly.

### 8.8 Denormalization examples (Module 11)

- `Orders.OrderTotal` stored instead of computed from OrderItems.
- `Products.AvgRating` and `ReviewCount` summary columns from `Reviews`.
- A `DailySales` reporting table (star schema: `FactSales` with `DimDate`, `DimProduct`, `DimCustomer`).
  For each: the speed gained, and which anomaly risk returns (and how it is managed — triggers, jobs, or application logic).

### 8.9 `storeCapstone` — full store (Module 12)

One messy export from the store's old spreadsheet system covering **customers, addresses, products, categories, product variants, suppliers, warehouses/inventory, orders, order items, payments, coupons, shipments, returns and reviews**. Learners find FDs/MVDs, keys, NF and anomalies, then normalize to BCNF/4NF, check lossless + preservation, and generate SQL DDL that is run and verified in the SQLConsole.

### 8.10 "Try it elsewhere" datasets (`/datasets/elsewhere/`) — practice only

- Module 0: `library` loans sheet — find the three anomalies.
- Module 1: `students` — identify keys.
- Module 2: `hospital` — list FDs from business rules.
- Module 3: abstract `R(A,B,C,D,E)` — closures.
- Module 4: `flightBookings` — find all candidate keys.
- Module 5: `employeeSkills` sheet — bring to 1NF.
- Module 6: `studentCourses` — 2NF.
- Module 7: `college` (Student → Dept → DeptHead) — 3NF.
- Module 8: `teaching` (Student, Course, Instructor) — classic BCNF.
- Module 9: `employeeProject` — lossless test.
- Module 10: `courseTeacherBook` — 4NF.
- Module 11: a `newsApp` read-heavy feed — should it denormalize?

## 9. Curriculum (modules and lessons)

Each lesson = MDX file using the four layers (§1.2) and ending with Summary, Common mistakes, In industry, Check yourself. Every lesson teaches on QuantixKart data; each module ends with its `TryItElsewhere` exercise (§8.10). The `StoreMap` updates as the store's schema grows.

### Module 0 — Why normalization?

0.1 What is data, a table, a row and a column (spreadsheet analogy).
0.2 One big table: the orders sheet. Spot the repetition (redundancy counter).
0.3 **Insertion anomaly** (simulator).
0.4 **Update / modification anomaly** (simulator).
0.5 **Deletion anomaly** (simulator).
0.6 What normalization is, the goal (each fact stored once), and the NF ladder roadmap.

### Module 1 — Foundations

1.1 Relation, tuple, attribute, domain, degree, cardinality.
1.2 Atomic values and what "one value per cell" means.
1.3 Keys: superkey → candidate key → primary key → alternate key (click-to-highlight).
1.4 Composite key; prime vs non-prime attributes.
1.5 Foreign key and referential integrity (FK lines).

### Module 2 — Functional dependencies

2.1 What an FD is: X → Y in plain English ("knowing X tells you exactly one Y"); determinant and dependent.
2.2 Reading FDs from business rules vs data — **Dependency Detective**.
2.3 Trivial vs non-trivial FDs.
2.4 Full functional dependency.
2.5 **Partial dependency** (orange).
2.6 **Transitive dependency** (purple).
2.7 Drawing dependency diagrams (FD builder).

### Module 3 — Reasoning with FDs

3.1 Armstrong's axioms: reflexivity, augmentation, transitivity (animated proofs).
3.2 Derived rules: union, decomposition, pseudo-transitivity.
3.3 Attribute closure X⁺ (**ClosureStepper**).
3.4 Using closure: is X a superkey? does F imply X → Y? are two FD sets equivalent?
3.5 Minimal (canonical) cover, step by step.

### Module 4 — Finding candidate keys

4.1 Using closure to find keys.
4.2 The shortcut: attributes that must / can never be in a key.
4.3 Relations with multiple candidate keys (**KeyFinder**).

### Module 5 — First Normal Form (1NF)

5.1 Rule: atomic values, no repeating groups, a key exists.
5.2 Fixing multi-valued cells and Phone1/Phone2 columns (animated flatten).
5.3 Orders sheet → 1NF; re-run anomaly simulator (anomalies still present — why).

### Module 6 — Second Normal Form (2NF)

6.1 Rule: 1NF + no partial dependency of a non-prime attribute on a candidate key.
6.2 Why 2NF only matters with composite keys.
6.3 Decompose orders → Orders, Products, OrderItems (animated split, FK lines); anomalies fixed vs remaining.

### Module 7 — Third Normal Form (3NF)

7.1 Rule: 2NF + no transitive dependency (formal: for every X → A, X is a superkey or A is prime).
7.2 Decompose → add Customers. Final schema; simulator shows all three anomalies gone.
7.3 3NF synthesis algorithm (from minimal cover) on the store's `shipments` data.

### Module 8 — Boyce–Codd Normal Form (BCNF)

8.1 Rule: every non-trivial FD X → Y has X as a superkey.
8.2 3NF vs BCNF: the store's `accountManagers` example (in 3NF, not BCNF).
8.3 BCNF decomposition algorithm (animated) and the trade-off: a lost dependency.

### Module 9 — Good decompositions

9.1 Lossy vs lossless decomposition: the `lossySplit` creates fake orders (SQLConsole shows the spurious rows).
9.2 Lossless-join test: the binary rule (R1 ∩ R2 → R1 or R2) and the **chase** (ChaseTableau).
9.3 Dependency preservation and why 3NF is always achievable with both properties but BCNF is not.

### Module 10 — Beyond BCNF (advanced)

10.1 Multivalued dependencies (X →→ Y) with the store's `productVariants` (colours × sizes).
10.2 4NF and decomposition.
10.3 Join dependencies and 5NF with the store's `supplyChain` (supplier–product–warehouse).
10.4 A brief note on 6NF/DKNF (awareness only).

### Module 11 — Normalization in industry

11.1 When to normalize (OLTP) and when to denormalize (reporting, read-heavy).
11.2 Denormalization techniques on the store: `OrderTotal`, `AvgRating`/`ReviewCount`, a `DailySales` table — and the anomaly risks they bring back.
11.3 OLTP vs OLAP; star schema basics with the store's `FactSales` and dimension tables.
11.4 Performance trade-offs: joins, indexes, writes vs reads.
11.5 Real-world checklist for designing a schema.

### Module 12 — Capstone

12.1 The full QuantixKart store (`storeCapstone`): find FDs/MVDs, keys, NF, anomalies; normalize to BCNF/4NF; check lossless + preservation; generate SQL DDL; run joins to verify.
12.2 Self-review checklist and a certificate-style completion screen (client-side only, name typed by the learner, nothing stored remotely).

---

## 10. Other pages

- **Landing (`/`):** introduces QuantixKart ("Help this online store fix its messy database"); hero with a short looping animation of the orders sheet splitting into four clean tables; "Start from zero" CTA; the NF ladder; what you'll learn; who it's for.
- **Learn (`/learn`):** module cards with lesson count, estimated time, completion %.
- **Playground:** all tools in one place — enter any relation + FDs and use closure, keys, NF detector, decompose, chase, SQL.
- **Challenges:** 40+ graded problems (easy/medium/hard), mostly QuantixKart scenarios plus some "elsewhere" schemas, tagged by module, each with a full worked solution playable in the StepPlayer.
- **Glossary:** every term, plain-English + formal definition + link to the lesson.

---

## 11. Progress (no login)

- Zustand store persisted to `localStorage` key `normlab:v1`: completed lessons, quiz scores, challenge results, theme, reduce-motion.
- Wrap all storage access in try/catch; app must work if storage is unavailable.
- "Continue where you left off" on landing and Learn pages. "Reset progress" in footer (with confirm).

---

## 12. Build order and release plan

Work in this order. Do not start a phase until the previous one passes its checks.

### Release 1 — Foundations

1. Project setup (Next.js, TS strict, Tailwind, tokens, ESLint, Prettier, Vitest, Playwright).
2. `config/site.ts`, `SiteHeader` (name + LinkedIn top-right), footer, theme + reduce-motion toggles.
3. Engine: types, parse, closure, keys, classifyFD, checkNF (1NF–BCNF), anomalies — with tests.
4. `StepPlayer`, `AnimatedTable`, `AnomalySimulator`, `FDGraph`, `FDArrowBuilder`, `ClosureStepper`, `KeyFinder`, `DependencyDetective`, `Quiz`, lesson parts.
5. Content: Modules 0–4. Landing, Learn, Glossary pages.
6. Deploy to Vercel.

### Release 2 — Normal forms

7. Engine: to1NF, decompose2NF, minimalCover, synthesize3NF, decomposeBCNF — with tests.
8. `NFDetector`, `DecompositionView`, `NFLadder`.
9. Content: Modules 5–8. Playground page.

### Release 3 — Advanced and capstone

10. Engine: chase, preservation, projectFDs, MVD/4NF — with tests.
11. `ChaseTableau`, `SQLConsole`.
12. Content: Modules 9–12. Challenges page (40+ problems).

---

## 13. Definition of done (every lesson / feature)

- [ ] Follows the four layers; every new term explained on first use and linked to glossary.
- [ ] Teaches on QuantixKart data; module ends with a Try-it-elsewhere exercise; StoreMap shows the current schema.
- [ ] Every animation step has a title and a plain-English reason.
- [ ] Ends with Summary, Common mistakes, In industry, Check yourself.
- [ ] Engine output used for all results (no hard-coded answers in components).
- [ ] Keyboard-operable; visible focus; screen-reader announcements; axe check passes.
- [ ] Works in light/dark, reduce-motion, and at 360px width.
- [ ] Header shows "Gayathridevi M" + LinkedIn link top-right.
- [ ] `npm run lint`, `npm test`, `npx playwright test` all pass; `npm run build` succeeds.
- [ ] Checked in the browser by actually clicking through the lesson.

---

## 14. Working rules for Claude Code

- Read this file before each phase. Keep it updated if a decision changes (add a "Decisions" log at the bottom).
- Build the engine and its tests **before** UI that depends on it.
- Small, focused commits with clear messages; merge to `main` for each release.
- Do not add login, a backend, analytics or external API calls.
- Do not hard-code author details outside `config/site.ts`.
- Prefer clarity over cleverness — this is a teaching product. Write explanations for a learner who is seeing the idea for the first time.
- When unsure about a teaching choice, ask rather than guess.

---

## Decisions log

- Standalone site (not part of any other site).
- The entire course is driven by one e-commerce store, QuantixKart; non-e-commerce schemas appear only as end-of-module "Try it elsewhere" practice.
- Author name + LinkedIn link in the top-right corner of every page.
- No login; progress in localStorage; hosted on Vercel.
- Content must be from scratch, detailed, well explained, with a good, clear UI.
- Dependencies (all types) and anomalies (insertion, update, deletion + redundancy) are covered in dedicated lessons and revisited in every normal-form lesson.
- 2026-12-15: GitHub repo is `leadwithtechgayathri-code/DatabaseNormalization`. Work is committed directly on `main` (the owner chose this over a `dev` branch).
- 2026-12-15: Scaffolded with Next.js 16.5 (create-next-app defaults: Turbopack, `cacheComponents`). `AGENTS.md` is generated by Next and imported above — read its notes on Next.js API changes.
- `checkNF` treats "transitive dependency" per the formal 3NF rule (X → A where X is not a superkey and A is non-prime), and "partial dependency" as a non-prime attribute depending on a proper subset of some candidate key.
- 2026-12-15: Semantic colours keep the spec's hues for fills/borders; text uses darker (light theme) / lighter (dark theme) shades of the same hue to meet WCAG AA (`--pk-text` etc. in `styles/tokens.css`).
- 2026-12-15: FD builder supports click-to-select (keyboard friendly), drag in the diagram (single-attribute LHS) and typed text, all in sync.
- 2026-12-15: `engine/detect.ts` (`checkFDOnRows`) added for the Dependency Detective — returns counter-example rows.
- 2026-12-15: `/dev/components` is a developer gallery for checking components; it returns 404 in production builds.
- 2026-12-15: Lessons use `<LessonShell>` with one `<Screen title visual>` per idea; the lesson is marked complete on reaching its last screen.
- 2026-12-15: Module 0 shows the original one-row-per-order export first, then explains that staff expanded it to one row per product; the anomaly demos use that expanded sheet (its product columns make the anomalies visible). Module 5 names the expansion as 1NF.
- 2026-12-15: Lesson URLs are `/learn/<module>/<lesson>`; lesson metadata (titles, minutes, "You'll need" links) lives in `content/course.ts`. Lesson pages export `instant = false` (they are all prerendered from `generateStaticParams`).
- 2026-12-15: Lesson visuals are small preset components (`components/lesson/presets/`) that take a dataset name, so MDX never carries data or answers. `content/lessonClaims.test.ts` pins every fact the lesson text states (keys, closures, classifications) to engine output.
- 2026-12-15: The theme/motion script runs through `next/script` with `strategy="beforeInteractive"` to avoid a flash of the wrong theme.
- 2026-12-15: Progress-dependent UI (Continue card, module %) waits for `useHydrated()` so server HTML matches the first client render.
- 2026-12-15: The landing hero loop is pausable (WCAG 2.2.2); with reduce motion it does not loop and offers a "Show after" button instead.
- 2026-12-15: Deployed on Vercel (Hobby, project `database-normalization`) at https://database-normalization-seven.vercel.app. Vercel builds from the GitHub repo; every push to `main` redeploys.
- 2026-12-15: Release 2 engine. `projectFDs` and `isDependencyPreserving` were built now (not Release 3) because 2NF/3NF/BCNF need them to give each new table its FDs and to report lost dependencies. `projectFDs` is capped at 16 attributes (`MAX_PROJECT_ATTRS`).
- 2026-12-15: Decomposition functions take naming options (`names` by determinant, `remainderName`); without them tables are named after their determinant (CustomerID → Customers). Each table lists its key columns first. Foreign keys are inferred: a table references another when it contains that table's primary key.
- 2026-12-15: BCNF splits on X → (everything X decides inside the table), which gives fewer, larger splits; the first violating FD in minimal-cover order is used, so traces are deterministic.
- 2026-12-15: `to1NF` has two modes: "flatten" (one row per item — how the orders sheet became one row per product) and "separate" (each list or repeating group gets its own table with the key — the fix for Phone1/Phone2 and address lists). `expand` turns one list item into several columns.
- 2026-12-15: `e2e/a11y.spec.ts` runs axe on key pages in light and dark themes at desktop and 360px. Wide tables scroll in a focusable, named region (`ScrollX`); links inside text are underlined.
- 2026-12-15: `chase` (lossless-join test) was built in Release 2 so DecompositionView's "Lossless" badge comes from the engine; the animated ChaseTableau component stays in Release 3.
- 2026-12-15: DecompositionView lists foreign keys as "Links between tables" (FK badges in headers + a text list) instead of drawing lines between cards, which stays readable when the cards stack on phones. Columns that live in exactly one table slide into their new table; shared key columns fade in.
- 2026-12-15: NFDetector offers "Fix it step by step" for each level not reached (1NF fix first when the table isn't in 1NF); a 1NF fix can be loaded back into the detector. Presets (with their 1NF readers and table names) live in `datasets/detectorPresets.ts`. 4NF/5NF show as "not checked" until MVD support (Release 3).
- 2026-12-15: Light-theme `--fixed-text` darkened to #166534 (was #15803d, under 4.5:1 on the green tint).
- 2026-12-16: Modules 5–8 lesson visuals are presets in `components/lesson/presets/normalForms.tsx` (`NFCheck`, `NormalizePlayer`, `OneNFCompare`, `SchemaNF`, `SchemaAnomalies`, `LostRuleDemo`). `NFDetector` was split so its report (`NFReport`) and fix player (`FixPlayer`) can be reused by lessons and the Playground. `content/lessonClaims5to8.test.ts` pins every fact the Module 5–8 text states.
- 2026-12-16: Tables produced by a decomposition list their rules grouped by left side (CustomerID → CustomerName, CustomerCity), matching how the lessons write them. 3NF synthesis keeps the original table name when one group already holds every column; default table names pluralise a consonant + y as -ies.
- 2026-12-16: The store map can grow mid-module (`lesson` on a stage): 7.3 adds Shipments/Couriers/Pincodes, 8.3 adds the B2B ManagerCategory/CustomerManager tables.
- 2026-12-16: "Try it elsewhere" datasets for Modules 5–8: `employeeSkills`, `studentCourses`, `college`, `teaching`. `naturalJoin` (engine/integrity) backs the BCNF lost-rule demo.
- 2026-12-16: Playground: start from any course table or type your own. Sample rows and table names are kept only while the columns and rules still match the course table; each tool runs inside an error boundary so an engine limit shows a message instead of breaking the page. Chase and SQL arrive in Release 3.
- 2026-12-16: `e2e/lessons.spec.ts` opens every live lesson and clicks through every screen (desktop only), failing on any page or console error.
- 2026-12-16: Release 3 engine (`engine/mvd.ts`). MVDs are written `X ->> Y` (also `→→`, `↠`) and parsed by `parseMVDs`. Relations can declare join dependencies (`jds`, type `JoinDependency`). 4NF checks declared MVDs plus FDs (a BCNF violation is a 4NF violation); `decompose4NF` splits FD violations first, then MVDs, restricting each MVD to the sub-table (X →→ Y∩S). 5NF uses Fagin's test (merge parts whose shared columns hold a key). `highestNormalForm` climbs to 5NF with respect to the declared dependencies — a BCNF table with none declared is reported as 5NF.
- 2026-12-16: Store datasets for Modules 9–10: `productVariants` (§8.6, P4 Backpack and P3 Water Bottle colours × sizes), `supplyChain` (§8.7, two made-up suppliers, two products, Chennai/Coimbatore warehouses) and `febOrders` with `lossyParts`/`losslessParts` (§8.5). The lossy split needs two customers in one city, which the main orders sheet doesn't have, so it uses its own small February sheet (adds customer C5 Karthik Raja, Coimbatore) instead of changing the orders data every earlier lesson relies on.
- 2026-12-16: SQL text comes from the engine (`engine/sql.ts`: CREATE TABLE with PK/FK in dependency order, INSERTs, the NATURAL JOIN rebuild, row counts, EXCEPT for spurious rows), so the SQLConsole only runs it. sql.js loads on first use of a console; its WebAssembly file is copied from `node_modules` into `public/sql/` by `scripts/copy-sql-wasm.mjs` (run before `dev` and `build`, git-ignored), so the site serves it itself and no CDN is contacted. Foreign keys are enforced (`PRAGMA foreign_keys = ON`) so learners see referential integrity refuse bad rows; SQLite's key errors get a plain-English hint.
- 2026-12-16: ChaseTableau replays the `chase` trace (a = known, b = unknown; changed cells outlined; final row of all a's marked with an icon and label). The Playground gained "Lossless test" (engine split or the learner's own tables, one per line) and "SQL" (needs a course table's sample rows) tabs.
- 2026-12-16: Module 9–10 lessons. Named splits for lessons live in `datasets/splits.ts`; `binaryLosslessTest` (engine/chase) is the two-table rule. The chase also applies declared MVDs and join dependencies (they add the rows the dependency requires; X →→ Y is treated as *(X ∪ Y, X ∪ rest)), so 4NF and 5NF splits are correctly reported lossless. NFReport shows 4NF/5NF met/not met, their violations and "to 4NF"/"to 5NF" fixes when a table declares MVDs or join dependencies; otherwise they stay "not checked". The Playground keeps a course table's MVDs/JDs while its columns and rules are unchanged (there is no text box for them).
- 2026-12-16: Module 11 lessons. `engine/denormalize.ts` computes stored totals (`orderTotals`), stale copies (`findStale`), rating summaries, rows touched per change and a small star schema (`buildStarSchema`, `revenueByCategory`), so every number in the lessons comes from the engine. New store dataset `reviews` (§8.8) backs `AvgRating`/`ReviewCount`. The SQLConsole has a free mode: `original` is optional, and lessons can pass `setupSQL` (e.g. triggers, a star schema) and ready-made `queries` buttons; the 11.2 triggers and 11.4 `EXPLAIN QUERY PLAN` (SCAN vs SEARCH USING INDEX) run in sql.js. The store map gains a "denormalized" stage at 11.2.
- 2026-12-16: Module 12 capstone. The user chose "one export, 3NF first": `storeCapstone` (§8.9) is one 36-column, 17-row export (generated from small source sheets so every rule holds) that also joined the product options sheet, so its key is {OrderID, ProductID, Color, Size} and it carries ProductID →→ Color and →→ Size. `engine/pipeline.ts` `normalizeSchema` runs 3NF synthesis (`synthesisTables`, extracted from `synthesize3NF`), then BCNF/4NF per table (`split4NF`, extracted from `decompose4NF`), then drops tables contained in others — so no rules are ever projected onto the wide original (the 16-column `projectFDs` cap). Result: 17 tables, lossless, nothing lost. The chase now allows 256 rows and adds the rows with the most "a"s first, so wide MVD cases finish. The store map's last stage ("capstone") is that engine output. Returns are modelled as `ReturnedQty` on the order line and ratings as `CustomerID, ProductID → Rating`.
- 2026-12-16: 12.2 has a self-review checklist, a progress summary and a certificate. The certificate's name lives only in component state (never saved); it states how many lessons are complete, and printing shows only the certificate (`.print-certificate` in globals.css). MDX code blocks render inside a focusable scroll region (mdx-components.tsx), so they never widen the page on phones.
- 2026-12-16: Challenges page. 57 challenges in `content/challenges/data.ts` (questions only, 10 task kinds: closure, keys, superkey, implies, classify, nf, cover, decompose, lossless, preserving; easy/medium/hard; tagged by module; 49 QuantixKart, 8 elsewhere). `content/challenges/grade.ts` computes every expected answer with the engine and grades with specific feedback. Cover answers are accepted if equivalent and minimal (any order). Decompose answers are graded by properties, not by matching the engine's tables: every column covered, lossless (chase), each table in the target NF, and for 3NF every rule preserved — so any valid split passes. Worked solutions replay engine traces in the existing players (ClosureStepper, KeyFinder, NFReport, MinimalCoverSteps, DecompositionView, ChaseTableau, a preservation StepPlayer). Each challenge has its own prerendered page `/challenges/<id>`; results go to `challengeResults`, and a later wrong attempt never un-solves a solved one. `components/ui/ComingSoon.tsx` was removed (no longer used).
- 2026-12-16: The page-level axe test waits for running animations to finish before measuring, because reduce-motion still fades screens in and a half-faded screen fails contrast under load.
