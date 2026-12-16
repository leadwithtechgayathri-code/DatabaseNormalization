"use client";

import { AnomalySimulator } from "@/components/viz/AnomalySimulator";
import { ClosureStepper } from "@/components/viz/ClosureStepper";
import { DependencyDetective } from "@/components/viz/DependencyDetective";
import { FDArrowBuilder } from "@/components/viz/FDArrowBuilder";
import { FDGraph } from "@/components/viz/FDGraph";
import { KeyFinder } from "@/components/viz/KeyFinder";
import { NFDetector } from "@/components/viz/NFDetector";
import { DecompositionView } from "@/components/viz/DecompositionView";
import { ChaseTableau } from "@/components/viz/ChaseTableau";
import { SQLConsole } from "@/components/viz/SQLConsole";
import { febOrders, losslessParts, lossyParts } from "@/datasets/store/lossySplit";
import { projectRows } from "@/engine/integrity";
import { decomposeBCNF, decompose2NF } from "@/engine/decompose";
import { orderTableNames } from "@/datasets/store/orders";
import { accountManagers as amData } from "@/datasets/store/accountManagers";
import { Quiz } from "@/components/lesson/Quiz";
import { TermLink } from "@/components/lesson/TermLink";
import {
  CommonMistakes,
  InIndustry,
  SummaryCard,
  TryItElsewhere,
  YouWillNeed,
} from "@/components/lesson/parts";
import { NFLadder } from "@/components/lesson/NFLadder";
import { StoreMap } from "@/components/lesson/StoreMap";
import { newProduct, orders1NF } from "@/datasets/store/orders";
import { parseFDs } from "@/engine/parse";
import type { Relation } from "@/engine/types";

const am = parseFDs("CustomerID, Category -> AccountManager\nAccountManager -> Category");
const accountManagers: Relation = {
  name: "AccountManagers",
  attrs: ["CustomerID", "Category", "AccountManager"],
  fds: am.ok ? am.fds : [],
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function Gallery() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold">Component gallery</h1>
        <p className="text-muted">Developer page for checking components on QuantixKart data.</p>
      </div>
      <Section title="ChaseTableau (February orders, lossy split on CustomerCity)">
        <ChaseTableau
          relation={febOrders}
          parts={lossyParts}
          label="Lossless-join test for FebOrders, split on CustomerCity"
        />
      </Section>
      <Section title="ChaseTableau (February orders, 3NF split)">
        <ChaseTableau
          relation={febOrders}
          parts={losslessParts}
          label="Lossless-join test for FebOrders, 3NF split"
        />
      </Section>
      <Section title="SQLConsole (lossy split: invented orders)">
        <SQLConsole
          original={{
            name: febOrders.name,
            attrs: febOrders.attrs,
            pk: ["OrderID", "ProductID"],
            rows: febOrders.rows,
          }}
          tables={lossyParts.map((attrs, i) => ({
            name: `R${i + 1}`,
            attrs,
            rows: projectRows(febOrders.rows!, attrs),
          }))}
        />
      </Section>
      <Section title="NFDetector">
        <NFDetector />
      </Section>
      <Section title="DecompositionView (orders → 2NF)">
        <DecompositionView
          source={orders1NF}
          trace={decompose2NF(orders1NF, orderTableNames)}
          label="Orders sheet to 2NF"
        />
      </Section>
      <Section title="DecompositionView (account managers → BCNF, loses a rule)">
        <DecompositionView
          source={amData}
          trace={decomposeBCNF(amData, {
            names: { AccountManager: "ManagerCategory" },
            remainderName: "CustomerManager",
          })}
          label="Account managers to BCNF"
        />
      </Section>
      <Section title="NFLadder with status">
        <NFLadder
          label="Normal form ladder with status"
          status={{
            "1NF": "met",
            "2NF": "met",
            "3NF": "not-met",
            BCNF: "not-met",
            "4NF": "unchecked",
            "5NF": "unchecked",
          }}
        />
      </Section>
      <Section title="AnomalySimulator">
        <AnomalySimulator
          relation={orders1NF}
          insertExample={{ ...newProduct }}
          updateAttr="UnitPrice"
          deleteLhs={["CustomerID"]}
        />
      </Section>
      <Section title="FDGraph (1NF orders)">
        <FDGraph relation={orders1NF} />
      </Section>
      <Section title="FDArrowBuilder">
        <FDArrowBuilder
          name="Orders1NF"
          attrs={orders1NF.attrs}
          initialFDs={orders1NF.fds.slice(0, 2)}
        />
      </Section>
      <Section title="ClosureStepper">
        <ClosureStepper attrs={orders1NF.attrs} fds={orders1NF.fds} initial={["OrderID"]} />
      </Section>
      <Section title="KeyFinder (account managers: two keys)">
        <KeyFinder relation={accountManagers} />
      </Section>
      <Section title="DependencyDetective">
        <DependencyDetective
          name="Orders1NF"
          attrs={orders1NF.attrs}
          rows={orders1NF.rows!}
          suggestions={[
            { lhs: ["ProductID"], rhs: ["UnitPrice"] },
            { lhs: ["CustomerID"], rhs: ["OrderID"] },
            { lhs: ["CustomerCity"], rhs: ["CustomerID"] },
          ]}
        />
      </Section>
      <Section title="Lesson parts">
        <p>
          A <TermLink id="candidate-key" /> is a minimal <TermLink id="superkey">superkey</TermLink>
          .
        </p>
        <NFLadder current="2NF" reached="1NF" />
        <YouWillNeed items={[{ href: "/learn/1/3", label: "Keys" }]} />
        <SummaryCard
          points={[
            "Each fact should be stored once.",
            "Anomalies come from facts stored many times.",
          ]}
        />
        <CommonMistakes
          items={[
            {
              mistake: "Thinking 2NF matters with a single-column key.",
              fix: "Partial dependencies need a composite key.",
            },
          ]}
        />
        <InIndustry>
          Production schemas are usually normalized to 3NF, then selectively denormalized for
          reporting.
        </InIndustry>
        <TryItElsewhere
          title="Library loans"
          solution={<p>BookID → Title is repeated per loan…</p>}
        >
          <p>Find the three anomalies in a library&apos;s loans sheet.</p>
        </TryItElsewhere>
        <StoreMap module={7} />
      </Section>
      <Section title="Quiz">
        <Quiz
          id="dev-demo"
          questions={[
            {
              id: "q1",
              prompt: "What is the key of the 1NF orders sheet?",
              options: [
                {
                  text: "{OrderID}",
                  correct: false,
                  explanation: "One order can have several products, so OrderID repeats.",
                },
                {
                  text: "{OrderID, ProductID}",
                  correct: true,
                  explanation: "Each product appears once per order.",
                },
                {
                  text: "{ProductID}",
                  correct: false,
                  explanation: "A product appears in many orders.",
                },
              ],
            },
            {
              id: "q2",
              multi: true,
              prompt: "Which are anomalies?",
              options: [
                {
                  text: "Insertion",
                  correct: true,
                  explanation: "Can't add a product without an order.",
                },
                { text: "Update", correct: true, explanation: "Price copied in many rows." },
                { text: "Compilation", correct: false, explanation: "Not a database anomaly." },
              ],
            },
          ]}
        />
      </Section>
    </div>
  );
}
